//! Painel no celular: servidor HTTP só de leitura. Escuta em 127.0.0.1 e no endereço do Tailscale
//! (100.64.0.0/10), nunca na rede de casa nem na internet. Toda rota exige a chave que vai no link.
use serde_json::{json, Value};
use std::collections::hash_map::DefaultHasher;
use std::collections::HashMap;
use std::fs;
use std::hash::{Hash, Hasher};
use std::io::{Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream, UdpSocket};
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

const PORTA: u16 = 8787;
const PAGINA: &str = include_str!("painel.html");

#[derive(Default)]
struct Painel {
    /// Última foto mandada pela interface (JSON pronto para servir).
    dados: String,
    /// Só estes arquivos podem ser baixados pelo painel: id -> caminho.
    imagens: HashMap<String, PathBuf>,
    escutando: Vec<SocketAddr>,
    erro: String,
}

fn painel() -> &'static Mutex<Painel> {
    static P: OnceLock<Mutex<Painel>> = OnceLock::new();
    P.get_or_init(Default::default)
}

fn e_tailscale(ip: Ipv4Addr) -> bool {
    let [a, b, ..] = ip.octets();
    a == 100 && (64..128).contains(&b)
}

/// Pergunta ao Windows por qual endereço sairia um pacote para a rede do Tailscale (nada é enviado).
fn ip_tailscale() -> Option<Ipv4Addr> {
    let s = UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("100.100.100.100:53").ok()?;
    match s.local_addr().ok()?.ip() {
        std::net::IpAddr::V4(ip) if e_tailscale(ip) => Some(ip),
        _ => None,
    }
}

fn tipo_imagem(p: &std::path::Path) -> Option<&'static str> {
    match p.extension()?.to_str()?.to_ascii_lowercase().as_str() {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "webp" => Some("image/webp"),
        "gif" => Some("image/gif"),
        _ => None,
    }
}

/// Recebe a foto da interface e troca os caminhos dos prints por ids.
#[tauri::command]
pub fn painel_publicar(mut dados: Value) {
    let mut imagens = HashMap::new();
    if let Some(projetos) = dados.get_mut("projetos").and_then(Value::as_array_mut) {
        for p in projetos {
            let Some(prints) = p.get_mut("prints").and_then(Value::as_array_mut) else { continue };
            let ids: Vec<Value> = prints
                .iter()
                .filter_map(|v| {
                    let caminho = PathBuf::from(v.as_str()?);
                    tipo_imagem(&caminho)?;
                    let meta = fs::metadata(&caminho).ok()?;
                    let mut h = DefaultHasher::new();
                    (&caminho, meta.len(), meta.modified().ok()).hash(&mut h);
                    let id = format!("{:016x}", h.finish());
                    imagens.insert(id.clone(), caminho);
                    Some(Value::String(id))
                })
                .collect();
            *prints = ids;
        }
    }
    let mut g = painel().lock().unwrap();
    g.dados = dados.to_string();
    g.imagens = imagens;
}

#[tauri::command]
pub fn painel_info(chave: String) -> Value {
    let g = painel().lock().unwrap();
    let link = |a: &SocketAddr| format!("http://{a}/{chave}/");
    json!({
        "local": g.escutando.iter().find(|a| a.ip().is_loopback()).map(link),
        "tailscale": g.escutando.iter().find(|a| !a.ip().is_loopback()).map(link),
        "erro": g.erro,
    })
}

/// Devolve (status, tipo, corpo) de um GET. `chave` vazia = painel desligado.
fn responder(alvo: &str, chave: &str) -> (u16, &'static str, Vec<u8>) {
    let nao = (404, "text/plain; charset=utf-8", b"nada aqui".to_vec());
    let alvo = alvo.split('?').next().unwrap_or("");
    let Some((c, resto)) = alvo.strip_prefix('/').and_then(|a| a.split_once('/')) else { return nao };
    if chave.len() < 16 || c != chave {
        return nao;
    }
    match resto {
        "" => (200, "text/html; charset=utf-8", PAGINA.as_bytes().to_vec()),
        "dados" => {
            let d = painel().lock().unwrap().dados.clone();
            let d = if d.is_empty() { "{}".into() } else { d };
            (200, "application/json; charset=utf-8", d.into_bytes())
        }
        r => {
            let caminho = r.strip_prefix("img/").and_then(|id| painel().lock().unwrap().imagens.get(id).cloned());
            match caminho.and_then(|p| Some((tipo_imagem(&p)?, fs::read(&p).ok()?))) {
                Some((tipo, bytes)) => (200, tipo, bytes),
                None => nao,
            }
        }
    }
}

fn atender(mut s: TcpStream, chave: String) {
    let _ = s.set_nonblocking(false);
    let _ = s.set_read_timeout(Some(Duration::from_secs(5)));
    let _ = s.set_write_timeout(Some(Duration::from_secs(20)));
    let mut pedido = Vec::new();
    let mut bloco = [0u8; 1024];
    while pedido.len() < 8192 && !pedido.windows(4).any(|w| w == b"\r\n\r\n") {
        match s.read(&mut bloco) {
            Ok(0) | Err(_) => break,
            Ok(n) => pedido.extend_from_slice(&bloco[..n]),
        }
    }
    let texto = String::from_utf8_lossy(&pedido);
    let mut partes = texto.split_whitespace();
    let (metodo, alvo) = (partes.next().unwrap_or(""), partes.next().unwrap_or(""));
    let (status, tipo, corpo) = if metodo == "GET" {
        responder(alvo, &chave)
    } else {
        (405, "text/plain; charset=utf-8", b"so leitura".to_vec())
    };
    let nome = match status { 200 => "OK", 404 => "Not Found", _ => "Method Not Allowed" };
    let cabeca = format!(
        "HTTP/1.1 {status} {nome}\r\nContent-Type: {tipo}\r\nContent-Length: {}\r\nConnection: close\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'\r\n\r\n",
        corpo.len()
    );
    let _ = s.write_all(cabeca.as_bytes()).and_then(|_| s.write_all(&corpo));
}

/// Liga e desliga o servidor conforme os Ajustes; reabre quando o Tailscale entra ou sai.
pub fn vigiar(config: fn() -> (bool, String)) {
    std::thread::spawn(move || {
        let mut abertos: Vec<(SocketAddr, TcpListener)> = Vec::new();
        let mut chave = String::new();
        let mut proxima = Instant::now();
        loop {
            if Instant::now() >= proxima {
                proxima = Instant::now() + Duration::from_secs(3);
                let (ligado, c) = config();
                chave = c;
                let mut quero: Vec<SocketAddr> = vec![];
                if ligado && chave.len() >= 16 {
                    quero.push((Ipv4Addr::LOCALHOST, PORTA).into());
                    if let Some(ip) = ip_tailscale() {
                        quero.push((ip, PORTA).into());
                    }
                }
                abertos.retain(|(a, _)| quero.contains(a));
                let mut erro = String::new();
                for a in quero {
                    if abertos.iter().any(|(b, _)| *b == a) {
                        continue;
                    }
                    match TcpListener::bind(a).and_then(|l| l.set_nonblocking(true).map(|_| l)) {
                        Ok(l) => abertos.push((a, l)),
                        Err(e) => erro = format!("Não consegui abrir a porta {PORTA} ({e}). Outro programa está usando?"),
                    }
                }
                let mut g = painel().lock().unwrap();
                g.escutando = abertos.iter().map(|(a, _)| *a).collect();
                g.erro = erro;
            }
            for (_, l) in &abertos {
                while let Ok((s, _)) = l.accept() {
                    let c = chave.clone();
                    std::thread::spawn(move || atender(s, c));
                }
            }
            std::thread::sleep(Duration::from_millis(if abertos.is_empty() { 1000 } else { 120 }));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn so_o_tailscale_entra() {
        assert!(e_tailscale(Ipv4Addr::new(100, 101, 2, 3)));
        for ip in [[192, 168, 0, 10], [100, 63, 0, 1], [100, 128, 0, 1], [8, 8, 8, 8]] {
            assert!(!e_tailscale(ip.into()), "{ip:?}");
        }
    }

    #[test]
    fn exige_chave_e_so_entrega_print_publicado() {
        let k = "abcdef0123456789";
        let img = std::env::temp_dir().join(format!("papayo-painel-{}.png", std::process::id()));
        fs::write(&img, b"png").unwrap();
        painel_publicar(json!({ "projetos": [{ "nome": "x", "prints": [img.to_string_lossy(), "C:\\Windows\\win.ini"] }] }));
        let (s, _, corpo) = responder(&format!("/{k}/dados"), k);
        let v: Value = serde_json::from_slice(&corpo).unwrap();
        let ids = v["projetos"][0]["prints"].as_array().unwrap();
        assert_eq!((s, ids.len()), (200, 1), "arquivo que não é imagem fica de fora");
        assert_eq!(responder(&format!("/{k}/img/{}", ids[0].as_str().unwrap()), k).2, b"png");
        for alvo in ["/", "/dados", "/errada/dados", &format!("/{k}/img/../dados"), &format!("/{k}/img/0000")] {
            assert_eq!(responder(alvo, k).0, 404, "{alvo}");
        }
        assert_eq!(responder("//dados", "").0, 404);
        let _ = fs::remove_file(&img);
    }
}
