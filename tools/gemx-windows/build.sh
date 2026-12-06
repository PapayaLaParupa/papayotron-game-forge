#!/usr/bin/env bash
# Compila gem-x.cpp + sam3d.cpp + servidor da demo e escreve gemx.json.
# Roda dentro do MSYS2 UCRT64 (Windows) — chamado pelo install.ps1 — ou num Linux.
#
# uso: build.sh DIR_INSTALACAO BACKEND(Vulkan|CPU) THREADS [--skip-models]
set -euo pipefail

DEST="$1"; BACKEND="$2"; THREADS="${3:-8}"; SKIP_MODELS="${4:-}"
PKG="$(cd "$(dirname "$0")" && pwd)"
REPO_URL="https://github.com/localai-org/gem-x.cpp"
GEMX_COMMIT="756f6b30d1e39a0e2ddb3eb13262ba0316fee8df"   # versao testada em 2026-11-16
SRC="$DEST/gem-x.cpp"
# Papayotron: compila com poucos nucleos (GEMX_JOBS) para o PC continuar usavel.
JOBS="${GEMX_JOBS:-$(nproc 2>/dev/null || echo 4)}"

case "$(uname -s)" in
  MINGW*|MSYS*) WIN=1; EXE=.exe; SO=dll; LIBPFX="" ;;
  *)            WIN=0; EXE="";   SO=so;  LIBPFX=lib ;;
esac
winpath() { if [ "$WIN" = 1 ]; then cygpath -m "$1"; else echo "$1"; fi; }
step() { echo; echo "==> $*"; }
PY="$(command -v python3 || command -v python)"

step "Codigo-fonte ($GEMX_COMMIT)"
mkdir -p "$DEST"
if [ ! -d "$SRC/.git" ]; then
  git clone "$REPO_URL" "$SRC"
fi
git -C "$SRC" fetch --quiet origin "$GEMX_COMMIT" 2>/dev/null || true
git -C "$SRC" checkout --quiet "$GEMX_COMMIT"
git -C "$SRC" submodule update --init --recursive --depth 1

step "Patches de compatibilidade com Windows"
apply_patch() {  # repo patch
  if git -C "$1" apply --reverse --check "$2" 2>/dev/null; then echo "  ja aplicado: $(basename "$2")"
  else git -C "$1" apply "$2" && echo "  aplicado: $(basename "$2")"; fi
}
apply_patch "$SRC" "$PKG/patches/gemx-windows.patch"
apply_patch "$SRC/sam3d.cpp" "$PKG/patches/sam3d-windows.patch"

VK=OFF; [ "$BACKEND" = Vulkan ] && VK=ON
BUILD="$SRC/build/gemx-$BACKEND"
SBUILD="$SRC/sam3d.cpp/build/sam3d-$BACKEND"

step "Compilando GEM-X ($BACKEND) — demora; o Vulkan compila centenas de shaders"
cmake -S "$SRC" -B "$BUILD" -G Ninja -DCMAKE_BUILD_TYPE=Release -DGEMX_SANITIZERS=OFF \
      -DBUILD_TESTING=ON -DGEMX_VULKAN=$VK
cmake --build "$BUILD" -j "$JOBS" --target gemx-pipeline gemx-vitpose-benchmark

step "Compilando SAM3D Body ($BACKEND)"
cmake -S "$SRC/sam3d.cpp" -B "$SBUILD" -G Ninja -DCMAKE_BUILD_TYPE=Release -DSAM3D_SANITIZERS=OFF \
      -DBUILD_TESTING=OFF -DSAM3D_VULKAN=$VK
cmake --build "$SBUILD" -j "$JOBS" --target sam3d-body-infer
if [ "$VK" = ON ]; then  # o backend e carregado dinamicamente; garante que foi gerado
  cmake --build "$SBUILD" -j "$JOBS" --target ggml-vulkan
else
  cmake --build "$SBUILD" -j "$JOBS" --target ggml-cpu
fi

step "Servidor (demo em Go)"
( cd "$SRC/demo" && CGO_ENABLED=0 go build -o "gemx-demo$EXE" . )

if [ "$SKIP_MODELS" != "--skip-models" ]; then
  step "Modelos (~8,7 GB, com retomada e SHA-256)"
  "$PY" "$PKG/fetch_models.py" "$SRC"
fi

step "Configuracao"
if [ "$VK" = ON ]; then
  MODULE="$BUILD/bin/${LIBPFX}ggml-vulkan.$SO"
  BODY_MODULE="$SBUILD/bin/${LIBPFX}ggml-vulkan.$SO"
else
  MODULE="$BUILD/bin"                                  # pasta: escolhe a variante de CPU certa
  BODY_MODULE="$SBUILD/bin/${LIBPFX}ggml-cpu.$SO"
fi
for f in "$BUILD/gemx-pipeline$EXE" "$SBUILD/bin/sam3d-body-infer$EXE" "$SRC/demo/gemx-demo$EXE" "$BODY_MODULE"; do
  [ -e "$f" ] || { echo "FALTOU: $f"; exit 1; }
done
[ -e "$MODULE" ] || { echo "FALTOU: $MODULE"; exit 1; }

cp "$PKG/gemx_mocap.py" "$DEST/"
PREPEND=("$(winpath "$BUILD")" "$(winpath "$BUILD/bin")")
if [ "$WIN" = 1 ]; then PREPEND+=("$(cygpath -m /ucrt64/bin)"); fi
FFMPEG=ffmpeg; FFPROBE=ffprobe
if [ "$WIN" = 1 ]; then FFMPEG="$(cygpath -m /ucrt64/bin/ffmpeg.exe)"; FFPROBE="$(cygpath -m /ucrt64/bin/ffprobe.exe)"; fi

"$PY" - "$DEST/gemx.json" <<EOF
import json, sys
cfg = {
  "server": "http://127.0.0.1:8098",
  "backend": "$BACKEND",
  "ffmpeg": "$FFMPEG", "ffprobe": "$FFPROBE",
  "server_cwd": "$(winpath "$SRC")",
  "server_log": "$(winpath "$DEST")/gemx-server.log",
  "path_prepend": $(printf '%s\n' "${PREPEND[@]}" | "$PY" -c 'import sys,json;print(json.dumps([l.strip() for l in sys.stdin if l.strip()]))'),
  "server_command": [
    "$(winpath "$SRC/demo/gemx-demo$EXE")",
    "--listen", "127.0.0.1:8098",
    "--data", "$(winpath "$DEST/jobs")",
    "--max-jobs", "100000",
    "--threads", "$THREADS",
    "--backend", "$BACKEND",
    "--pipeline", "$(winpath "$BUILD/gemx-pipeline$EXE")",
    "--module", "$(winpath "$MODULE")",
    "--body-runner", "$(winpath "$SBUILD/bin/sam3d-body-infer$EXE")",
    "--body-module", "$(winpath "$BODY_MODULE")",
    "--denoiser", "$(winpath "$SRC/generated/reference/gem-x-contact-f32.gguf")",
    "--vitpose", "$(winpath "$SRC/generated/reference/vitpose-f32.gguf")",
    "--yolox", "$(winpath "$SRC/generated/reference/yolox-f32.gguf")",
    "--backbone", "$(winpath "$SRC/sam3d.cpp/generated/models/sam-3d-body-dinov3/body-dinov3-f32.gguf")",
    "--branch", "$(winpath "$SRC/sam3d.cpp/generated/models/sam-3d-body-dinov3/body-pose-branch-f32.gguf")",
    "--mhr", "$(winpath "$SRC/sam3d.cpp/generated/models/mhr-public/mhr-lod1-f32.gguf")"
  ],
  "benchmark": ["$(winpath "$BUILD/gemx-vitpose-benchmark$EXE")",
                "$(winpath "$SRC/generated/reference/vitpose-f32.gguf")",
                "$(winpath "$MODULE")", "$BACKEND", "$THREADS", "1", "3"]
}
json.dump(cfg, open(sys.argv[1], "w"), indent=2)
print("  escrito:", sys.argv[1])
EOF
echo; echo "Pronto: $DEST"
