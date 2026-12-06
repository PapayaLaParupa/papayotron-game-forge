#!/usr/bin/env python3
"""gemx-mocap: envia um video ao servidor local do gem-x.cpp e baixa a animacao GLB.

Feito para ser chamado pelo Claude CLI (ou qualquer script):

    gemx-mocap VIDEO [-o saida.glb] [--start S] [--duration D] [--fps N]

- Sobe o servidor sozinho se ele nao estiver rodando (config em gemx.json).
- Extrai os quadros com ffmpeg, envia, espera terminar e baixa o GLB.
- Videos longos sao divididos em partes de ate 120 quadros (limite do GEM-X):
  saida_part01.glb, saida_part02.glb, ...
- Progresso vai para stderr; o resultado final sai em JSON no stdout.
- Codigo de saida: 0 ok, 1 erro de uso/entrada, 2 falha na inferencia, 3 servidor indisponivel.

So usa a biblioteca padrao do Python + ffmpeg/ffprobe.
"""
import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
MAX_FRAMES = 120          # limite do servidor (contexto validado do GEM-X)
MAX_LONG_EDGE = 960       # o navegador da demo tambem reduz para 960 px
MAX_PIXELS = 1_000_000    # o servidor recusa acima de 1 megapixel


def log(msg):
    print(f"[gemx] {msg}", file=sys.stderr, flush=True)


def load_config(path):
    cfg = {"server": "http://127.0.0.1:8098", "ffmpeg": "ffmpeg", "ffprobe": "ffprobe"}
    if path and Path(path).is_file():
        cfg.update(json.loads(Path(path).read_text(encoding="utf-8")))
    return cfg


# ---------------------------------------------------------------- HTTP

def http(method, url, body=None, ctype=None, timeout=120):
    req = urllib.request.Request(url, data=body, method=method)
    if ctype:
        req.add_header("Content-Type", ctype)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def http_json(method, url, payload=None, **kw):
    body = json.dumps(payload).encode() if payload is not None else None
    status, data = http(method, url, body, "application/json" if body else None, **kw)
    try:
        parsed = json.loads(data.decode() or "{}")
    except ValueError:
        parsed = {"error": data.decode(errors="replace")[:500]}
    return status, parsed


def server_alive(server):
    try:
        status, _ = http("GET", server + "/", timeout=3)
        return status == 200
    except OSError:
        return False


def ensure_server(cfg, no_start):
    server = cfg["server"].rstrip("/")
    if server_alive(server):
        return server
    if no_start or not cfg.get("server_command"):
        raise SystemExit(f"servidor indisponivel em {server}")
    log("servidor parado; iniciando...")
    env = server_env(cfg)
    logfile = open(cfg.get("server_log", str(HERE / "gemx-server.log")), "ab")
    kwargs = dict(cwd=cfg.get("server_cwd"), env=env, stdout=logfile, stderr=subprocess.STDOUT,
                  stdin=subprocess.DEVNULL)
    if os.name == "nt":
        kwargs["creationflags"] = 0x00000008 | 0x00000200  # DETACHED_PROCESS | NEW_PROCESS_GROUP
    else:
        kwargs["start_new_session"] = True
    subprocess.Popen(cfg["server_command"], **kwargs)
    for _ in range(60):
        time.sleep(1)
        if server_alive(server):
            log("servidor no ar")
            return server
    raise SystemExit(f"o servidor nao subiu; veja {logfile.name}")


# ---------------------------------------------------------------- video

def probe(cfg, video):
    out = subprocess.run([cfg["ffprobe"], "-v", "error", "-select_streams", "v:0", "-show_entries",
                          "stream=width,height,r_frame_rate,avg_frame_rate:format=duration",
                          "-of", "json", str(video)], capture_output=True, text=True)
    if out.returncode:
        raise SystemExit(f"ffprobe falhou: {out.stderr.strip()}")
    info = json.loads(out.stdout)
    s = info["streams"][0]

    def rate(text):
        try:
            n, d = text.split("/")
            return float(n) / float(d) if float(d) else 0.0
        except (ValueError, ZeroDivisionError):
            return 0.0
    fps = rate(s.get("avg_frame_rate", "0/0")) or rate(s.get("r_frame_rate", "0/0")) or 30.0
    return int(s["width"]), int(s["height"]), fps, float(info.get("format", {}).get("duration") or 0)


def fit_size(w, h):
    scale = min(1.0, MAX_LONG_EDGE / max(w, h), math.sqrt(MAX_PIXELS / (w * h)))
    nw, nh = max(8, int(w * scale) // 2 * 2), max(8, int(h * scale) // 2 * 2)
    return nw, nh


def extract(cfg, video, outdir, start, duration, fps, size):
    cmd = [cfg["ffmpeg"], "-v", "error", "-y"]
    if start:
        cmd += ["-ss", f"{start}"]
    cmd += ["-i", str(video)]
    if duration:
        cmd += ["-t", f"{duration}"]
    cmd += ["-vf", f"fps={fps},scale={size[0]}:{size[1]}:flags=lanczos", "-q:v", "2",
            str(Path(outdir) / "%06d.jpg")]
    out = subprocess.run(cmd, capture_output=True, text=True)
    if out.returncode:
        raise SystemExit(f"ffmpeg falhou: {out.stderr.strip()}")
    return sorted(Path(outdir).glob("*.jpg"))


# ---------------------------------------------------------------- job

def run_job(server, name, frames, size, fps, out_glb, poll, timeout):
    status, job = http_json("POST", f"{server}/api/jobs",
                            {"name": name, "width": size[0], "height": size[1],
                             "frames": len(frames), "fps": round(fps, 3)})
    if status == 507:
        raise RuntimeError("historico de jobs cheio: apague pastas antigas em generated/demo "
                           "e reinicie o servidor (ou aumente --max-jobs)")
    if status != 201:
        raise RuntimeError(f"criar job: HTTP {status}: {job.get('error')}")
    jid = job["id"]
    for i, f in enumerate(frames):
        st, resp = http("PUT", f"{server}/api/jobs/{jid}/frames/{i}", f.read_bytes(), "image/jpeg")
        if st != 200:
            raise RuntimeError(f"enviar quadro {i}: HTTP {st}: {resp[:300]!r}")
    status, job = http_json("POST", f"{server}/api/jobs/{jid}/process")
    if status == 429:  # fila cheia: espera e tenta de novo
        for _ in range(int(timeout // 10)):
            time.sleep(10)
            status, job = http_json("POST", f"{server}/api/jobs/{jid}/process")
            if status != 429:
                break
    if status != 202:
        raise RuntimeError(f"iniciar job: HTTP {status}: {job.get('error')}")
    t0, last = time.time(), None
    while True:
        status, job = http_json("GET", f"{server}/api/jobs/{jid}")
        stage = f"{job.get('state')}: {job.get('stage')}"
        if stage != last:
            log(f"  {stage}")
            last = stage
        if job.get("state") == "complete":
            break
        if job.get("state") == "failed":
            raise RuntimeError(f"inferencia falhou (job {jid}): {job.get('error')}")
        if time.time() - t0 > timeout:
            raise RuntimeError(f"tempo esgotado esperando o job {jid}")
        time.sleep(poll)
    status, data = http("GET", f"{server}/api/jobs/{jid}/motion.glb", timeout=300)
    if status != 200:
        raise RuntimeError(f"baixar GLB: HTTP {status}")
    Path(out_glb).write_bytes(data)
    return jid, time.time() - t0


def server_env(cfg):
    env = os.environ.copy()
    extra = os.pathsep.join(cfg.get("path_prepend", []))
    if extra:
        env["PATH"] = extra + os.pathsep + env.get("PATH", "")
    env.update(cfg.get("env", {}))
    return env


def benchmark(cfg):
    if not cfg.get("benchmark"):
        print("config sem comando de benchmark", file=sys.stderr)
        return 1
    out = subprocess.run(cfg["benchmark"], env=server_env(cfg), capture_output=True, text=True)
    text = (out.stdout + out.stderr).strip()
    print(text)
    if out.returncode or "infer_ms" not in text:
        return 2
    backend = cfg.get("backend", "")
    if backend == "Vulkan" and "device=CPU" in text:
        print("AVISO: pediu Vulkan mas rodou na CPU", file=sys.stderr)
        return 2
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video", nargs="?", help="arquivo de video (mp4, mov, webm, gif...)")
    ap.add_argument("-o", "--output", help="GLB de saida (padrao: <video>.glb ao lado do video)")
    ap.add_argument("--start", type=float, default=0.0, help="inicio do trecho, em segundos")
    ap.add_argument("--duration", type=float, default=0.0, help="duracao do trecho, em segundos (0 = ate o fim)")
    ap.add_argument("--fps", type=float, default=0.0,
                    help="quadros por segundo amostrados (padrao: o do video, no maximo 30)")
    ap.add_argument("--max-parts", type=int, default=8, help="limite de partes de 120 quadros (padrao 8)")
    ap.add_argument("--config", default=os.environ.get("GEMX_CONFIG", str(HERE / "gemx.json")))
    ap.add_argument("--server", help="URL do servidor (sobrepoe a config)")
    ap.add_argument("--no-start", action="store_true", help="nao iniciar o servidor sozinho")
    ap.add_argument("--timeout", type=float, default=1800, help="tempo maximo por parte, em segundos")
    ap.add_argument("--keep-frames", action="store_true", help="manter os JPGs extraidos (debug)")
    ap.add_argument("--server-only", action="store_true", help="so garantir que o servidor esta no ar")
    ap.add_argument("--benchmark", action="store_true", help="teste rapido do ViTPose no backend configurado")
    args = ap.parse_args()

    cfg = load_config(args.config)
    if args.server:
        cfg["server"] = args.server
    if args.benchmark:
        return benchmark(cfg)
    if args.server_only:
        try:
            print(json.dumps({"ok": True, "server": ensure_server(cfg, False)}))
            return 0
        except SystemExit as e:
            print(json.dumps({"ok": False, "error": str(e)}))
            return 3
    if not args.video:
        ap.error("informe o video")
    video = Path(args.video).resolve()
    if not video.is_file():
        print(json.dumps({"ok": False, "error": f"video nao encontrado: {video}"}))
        return 1
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(cfg[tool]) and not Path(cfg[tool]).is_file():
            print(json.dumps({"ok": False, "error": f"{tool} nao encontrado ({cfg[tool]})"}))
            return 1

    w, h, src_fps, total = probe(cfg, video)
    duration = args.duration or max(0.0, total - args.start)
    fps = args.fps or min(src_fps, 30.0)
    size = fit_size(w, h)
    out = Path(args.output).resolve() if args.output else video.with_suffix(".glb")
    out.parent.mkdir(parents=True, exist_ok=True)
    log(f"video {w}x{h} @ {src_fps:.2f} fps, {duration:.2f}s -> quadros {size[0]}x{size[1]} @ {fps:g} fps")

    try:
        server = ensure_server(cfg, args.no_start)
    except SystemExit as e:
        print(json.dumps({"ok": False, "error": str(e)}))
        return 3

    tmp = Path(tempfile.mkdtemp(prefix="gemx_"))
    results = []
    try:
        frames = extract(cfg, video, tmp, args.start, args.duration, fps, size)
        if not frames:
            raise RuntimeError("nenhum quadro extraido")
        parts = [frames[i:i + MAX_FRAMES] for i in range(0, len(frames), MAX_FRAMES)]
        if len(parts) > 1 and len(parts[-1]) < 8:  # sobra muito curta: junta na anterior? nao cabe; descarta
            log(f"descartando os ultimos {len(parts[-1])} quadros (curtos demais para uma parte)")
            parts.pop()
        if len(parts) > args.max_parts:
            raise RuntimeError(f"{len(frames)} quadros = {len(parts)} partes; acima de --max-parts "
                               f"{args.max_parts}. Use --start/--duration ou --fps menor.")
        for n, part in enumerate(parts, 1):
            target = out if len(parts) == 1 else out.with_name(f"{out.stem}_part{n:02d}{out.suffix}")
            log(f"parte {n}/{len(parts)}: {len(part)} quadros")
            jid, secs = run_job(server, f"{video.name} #{n}", part, size, fps, target, 2.0, args.timeout)
            results.append({"glb": str(target), "job": jid, "frames": len(part),
                            "start_s": round(args.start + (n - 1) * MAX_FRAMES / fps, 3),
                            "duration_s": round(len(part) / fps, 3), "inference_s": round(secs, 1)})
            log(f"  -> {target}")
    except RuntimeError as e:
        print(json.dumps({"ok": False, "error": str(e), "parts_done": results}, ensure_ascii=False))
        return 2
    except SystemExit as e:
        print(json.dumps({"ok": False, "error": str(e)}, ensure_ascii=False))
        return 1
    finally:
        if args.keep_frames:
            log(f"quadros mantidos em {tmp}")
        else:
            shutil.rmtree(tmp, ignore_errors=True)
    print(json.dumps({"ok": True, "fps": fps, "size": list(size), "parts": results}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
