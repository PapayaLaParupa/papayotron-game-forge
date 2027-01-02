//! Trava do orquestrador: o estado das etapas, a foto/guarda dos arquivos e os validadores ficam no app,
//! fora da pasta do projeto. A IA não aprova nada e o que ela escrever fora da etapa é desfeito.
use serde_json::{json, Value};
use std::fs;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::process::Command;

const CRIATIVO: &str = include_str!("gates/creative_gate.py");
const NIVEL: &str = include_str!("gates/level_gate.py");
/// Nunca entram na foto: cache, dependências e versionamento (em qualquer nível) e builds (na raiz).
const FORA: [&str; 4] = [".godot", "node_modules", ".git", "__pycache__"];
const FORA_RAIZ: [&str; 5] = ["build", "builds", "export", "target", ".papayotron/quarentena"];
/// Só guarda cópia do que é código, cena e configuração: o resto é grande e a foto precisa ser rápida.
const TEXTO: [&str; 30] = ["gd", "tscn", "tres", "godot", "cfg", "import", "uid", "gdshader", "shader", "json", "md", "txt", "csv", "py", "js", "mjs", "cjs", "ts", "cs", "lua", "html", "css", "yaml", "yml", "toml", "xml", "svg", "ps1", "cmd", "bat"];
const MAX_COPIA: u64 = 2 * 1024 * 1024;
static VEZ: std::sync::Mutex<()> = std::sync::Mutex::new(());

fn pasta(project: &str) -> PathBuf {
    let mut h = std::collections::hash_map::DefaultHasher::new();
    project.to_lowercase().replace('/', "\\").trim_end_matches('\\').hash(&mut h);
    let p = super::app_dir().join("travas").join(format!("{:016x}", h.finish()));
    let _ = fs::create_dir_all(&p);
    p
}

#[tauri::command]
pub fn trava_ler(project: String) -> Value {
    fs::read_to_string(pasta(&project).join("estado.json")).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(Value::Null)
}

#[tauri::command]
pub fn trava_gravar(project: String, estado: Value) -> Result<(), String> {
    let p = pasta(&project);
    fs::write(p.join("estado.json"), serde_json::to_string_pretty(&estado).unwrap()).map_err(|e| e.to_string())?;
    // A ponte de agentes lê daqui (pelo caminho do projeto) para recusar execução fora de etapa.
    let idx = super::app_dir().join("travas").join("indice.json");
    let mut m: serde_json::Map<String, Value> = fs::read_to_string(&idx).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
    m.insert(project.to_lowercase().replace('\\', "/"), json!(p.join("estado.json").to_string_lossy()));
    fs::write(idx, serde_json::to_string(&m).unwrap()).map_err(|e| e.to_string())
}

/// relativo -> (tamanho, data em ns)
type Foto = std::collections::BTreeMap<String, (u64, u128)>;

fn varrer(raiz: &Path, dir: &Path, livres: &[String], f: &mut Foto) {
    let Ok(itens) = fs::read_dir(dir) else { return };
    for e in itens.flatten() {
        let caminho = e.path();
        let Ok(rel) = caminho.strip_prefix(raiz) else { continue };
        let rel = rel.to_string_lossy().replace('\\', "/");
        let Ok(m) = e.metadata() else { continue };
        if m.is_dir() {
            let nome = e.file_name().to_string_lossy().to_lowercase();
            let fora = FORA.contains(&nome.as_str()) || FORA_RAIZ.contains(&rel.to_lowercase().as_str());
            if !fora && !liberado(&format!("{rel}/"), livres) {
                varrer(raiz, &caminho, livres, f);
            }
        } else if m.is_file() && !liberado(&rel, livres) {
            let data = m.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_nanos()).unwrap_or(0);
            f.insert(rel, (m.len(), data));
        }
    }
}

fn copia(project: &str, rel: &str, v: (u64, u128)) -> PathBuf {
    let mut h = std::collections::hash_map::DefaultHasher::new();
    (rel, v.0, v.1).hash(&mut h);
    pasta(project).join("copias").join(format!("{:016x}", h.finish()))
}

fn copiavel(rel: &str, tamanho: u64) -> bool {
    let ext = Path::new(rel).extension().map(|x| x.to_string_lossy().to_lowercase()).unwrap_or_default();
    tamanho <= MAX_COPIA && TEXTO.contains(&ext.as_str())
}

fn apagar_tudo(p: &Path) {
    // Os objetos do git são só leitura no Windows.
    if let Ok(itens) = fs::read_dir(p) {
        for e in itens.flatten() {
            let c = e.path();
            if c.is_dir() {
                apagar_tudo(&c);
            } else {
                if let Ok(m) = fs::metadata(&c) {
                    let mut perm = m.permissions();
                    perm.set_readonly(false);
                    let _ = fs::set_permissions(&c, perm);
                }
                let _ = fs::remove_file(&c);
            }
        }
    }
    let _ = fs::remove_dir(p);
}

fn foto(project: &str, livres: &[String]) -> Result<String, String> {
    let _vez = VEZ.lock().unwrap_or_else(|e| e.into_inner());
    // Versões até a 0.2.3 copiavam o projeto inteiro com git: em projeto grande, gigabytes. Fora.
    apagar_tudo(&pasta(project).join("git"));
    let raiz = Path::new(project);
    if !raiz.is_dir() {
        return Err("pasta do projeto não encontrada".into());
    }
    let mut f = Foto::new();
    varrer(raiz, raiz, livres, &mut f);
    fs::create_dir_all(pasta(project).join("copias")).map_err(|e| e.to_string())?;
    // As cópias que já existem de fotos anteriores não são refeitas.
    let guardadas: std::collections::HashSet<std::ffi::OsString> = fs::read_dir(pasta(project).join("copias")).map_err(|e| e.to_string())?.flatten().map(|e| e.file_name()).collect();
    for (rel, v) in f.iter().filter(|(rel, v)| copiavel(rel, v.0)) {
        let dest = copia(project, rel, *v);
        if !dest.file_name().is_some_and(|n| guardadas.contains(n)) {
            fs::copy(raiz.join(rel), &dest).map_err(|e| format!("{rel}: {e}"))?;
        }
    }
    let id = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0).to_string();
    fs::write(pasta(project).join("foto.json"), serde_json::to_string(&json!({ "id": id, "arquivos": f })).unwrap()).map_err(|e| e.to_string())?;
    Ok(id)
}

/// SKILL.md das pastas pessoais (Codex, Claude). Vazio = não é uma skill pessoal.
#[tauri::command]
pub fn trava_skill(nome: String) -> String {
    // PAPAYOTRON_HOME troca a pasta do usuário nos testes, como na instalação das skills.
    let casa = std::env::var("PAPAYOTRON_HOME").ok().filter(|v| !v.trim().is_empty()).unwrap_or_else(|| std::env::var("USERPROFILE").unwrap_or_default());
    if nome.contains(['/', '\\', '.']) {
        return String::new();
    }
    [".codex", ".claude", ".agents"]
        .iter()
        .map(|b| Path::new(&casa).join(b).join("skills").join(&nome).join("SKILL.md"))
        .chain([super::skills_home().join(&nome).join("SKILL.md")])
        .find(|p| p.is_file())
        .map(|p| p.to_string_lossy().replace('\\', "/"))
        .unwrap_or_default()
}

/// A trava cobra estas duas skills (e o formato de registro delas): sem elas não há como cumprir as etapas.
#[tauri::command]
pub fn trava_disponivel() -> bool {
    [["astra-creative-direction", "direcao-criativa-jogos"], ["astra-level-design", "level-design-jogos"]]
        .iter()
        .all(|par| par.iter().any(|s| !trava_skill(s.to_string()).is_empty()))
}

/// Foto dos arquivos antes do turno da IA (`livres` = o que a etapa pode escrever e não precisa de foto).
#[tauri::command]
pub async fn trava_foto(project: String, livres: Vec<String>) -> Result<String, String> {
    foto(&project, &livres)
}

fn liberado(rel: &str, livres: &[String]) -> bool {
    let r = rel.to_lowercase();
    livres.iter().any(|l| {
        let l = l.to_lowercase();
        if l.ends_with('/') { r.starts_with(&l) } else { r == l }
    })
}

fn guarda(project: &str, arvore: &str, livres: &[String], carimbo: u64) -> Result<Vec<String>, String> {
    let _vez = VEZ.lock().unwrap_or_else(|e| e.into_inner());
    let salvo: Value = fs::read_to_string(pasta(project).join("foto.json")).ok().and_then(|t| serde_json::from_str(&t).ok()).ok_or("a foto deste turno sumiu")?;
    if salvo["id"].as_str() != Some(arvore) {
        return Err("a foto deste turno foi substituída".into());
    }
    let antes: Foto = serde_json::from_value(salvo["arquivos"].clone()).map_err(|e| e.to_string())?;
    let raiz = Path::new(project);
    let mut agora = Foto::new();
    varrer(raiz, raiz, livres, &mut agora);
    let quarentena = raiz.join(".papayotron").join("quarentena").join(carimbo.to_string());
    let mut desfeitos = vec![];
    for (rel, v) in &agora {
        if antes.get(rel) == Some(v) {
            continue;
        }
        let atual = raiz.join(rel);
        let guardada = antes.get(rel).map(|a| copia(project, rel, *a));
        if guardada.as_ref().is_some_and(|g| !g.exists()) {
            desfeitos.push(format!("{rel} (mudou, mas não tenho cópia: confira)"));
            continue;
        }
        // Nada é apagado: a versão da IA vai para a quarentena.
        let dest = quarentena.join(rel);
        fs::create_dir_all(dest.parent().unwrap()).map_err(|e| e.to_string())?;
        match guardada {
            Some(g) => {
                fs::copy(&atual, &dest).map_err(|e| format!("{rel}: {e}"))?;
                fs::copy(g, &atual).map_err(|e| format!("{rel}: {e}"))?;
            }
            None => fs::rename(&atual, &dest).map_err(|e| format!("{rel}: {e}"))?,
        }
        desfeitos.push(rel.clone());
    }
    for (rel, v) in &antes {
        // Quem está liberado na etapa não aparece em `agora`.
        if agora.contains_key(rel) || liberado(rel, livres) {
            continue;
        }
        let g = copia(project, rel, *v);
        if g.exists() {
            let atual = raiz.join(rel);
            fs::create_dir_all(atual.parent().unwrap()).map_err(|e| e.to_string())?;
            fs::copy(g, &atual).map_err(|e| format!("{rel}: {e}"))?;
            desfeitos.push(rel.clone());
        } else {
            desfeitos.push(format!("{rel} (apagado, e não tenho cópia: confira)"));
        }
    }
    Ok(desfeitos)
}

/// Desfaz o que mudou desde a foto fora dos caminhos liberados da etapa.
#[tauri::command]
pub async fn trava_guarda(project: String, arvore: String, livres: Vec<String>) -> Result<Vec<String>, String> {
    let carimbo = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    guarda(&project, &arvore, &livres, carimbo)
}

/// Roda um validador com a cópia embutida no app (a IA não consegue afrouxar o critério).
#[tauri::command]
pub async fn trava_gate(project: String, qual: String, fase: String, registro: String) -> Result<Value, String> {
    let (nome, texto) = match qual.as_str() {
        "criativo" => ("creative_gate.py", CRIATIVO),
        "nivel" => ("level_gate.py", NIVEL),
        _ => return Err("validador desconhecido".into()),
    };
    let script = pasta(&project).join(nome);
    fs::write(&script, texto).map_err(|e| e.to_string())?;
    let mut c = Command::new("python");
    c.arg("-I").arg(&script).arg(&fase).arg(Path::new(&project).join(&registro)).arg("--root").arg(&project).env("PYTHONIOENCODING", "utf-8");
    super::hide(&mut c);
    let out = c.output().map_err(|e| format!("Python não encontrado: {e}"))?;
    let saida = format!("{}{}", String::from_utf8_lossy(&out.stdout), String::from_utf8_lossy(&out.stderr));
    Ok(json!({ "ok": out.status.success(), "saida": saida.chars().take(3000).collect::<String>() }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore]
    fn mede_projeto_real() {
        let p = std::env::var("MEDIR").unwrap();
        for vez in 1..=2 {
            let t = std::time::Instant::now();
            foto(&p, &["design/".into(), "intel/".into(), "kanban/".into(), "lore/".into(), "concepts/".into(), ".papayotron/".into()]).unwrap();
            let copias: u64 = fs::read_dir(pasta(&p).join("copias")).unwrap().flatten().map(|e| e.metadata().unwrap().len()).sum();
            println!("foto {vez}: {:.1} s, cópias {} MB", t.elapsed().as_secs_f32(), copias / 1_000_000);
        }
    }

    #[test]
    fn desfaz_so_o_que_esta_fora_da_etapa() {
        let d = std::env::temp_dir().join(format!("papayo-trava-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("design")).unwrap();
        fs::write(d.join("jogo.gd"), "original").unwrap();
        fs::write(d.join("some.gd"), "fica").unwrap();
        let p = d.to_string_lossy().to_string();
        fs::write(d.join("modelo.glb"), vec![1u8; 10]).unwrap();
        fs::create_dir_all(pasta(&p).join("git")).unwrap();
        let arvore = foto(&p, &["design/".into()]).unwrap();
        assert!(!pasta(&p).join("git").exists(), "cópia antiga por git some");
        fs::write(d.join("modelo.glb"), vec![2u8; 20]).unwrap();
        fs::write(d.join("jogo.gd"), "mexido").unwrap();
        fs::write(d.join("novo [1].gd"), "x").unwrap();
        fs::remove_file(d.join("some.gd")).unwrap();
        fs::write(d.join("design").join("plano.md"), "ok").unwrap();
        let mut r = guarda(&p, &arvore, &["design/".into()], 7).unwrap();
        r.sort();
        assert_eq!(r, ["jogo.gd", "modelo.glb (mudou, mas não tenho cópia: confira)", "novo [1].gd", "some.gd"]);
        assert_eq!(fs::read_to_string(d.join("jogo.gd")).unwrap(), "original");
        assert_eq!(fs::read_to_string(d.join("some.gd")).unwrap(), "fica");
        assert!(!d.join("novo [1].gd").exists());
        assert!(d.join("design").join("plano.md").exists());
        assert_eq!(fs::read_to_string(d.join(".papayotron/quarentena/7/jogo.gd")).unwrap(), "mexido");
        let _ = fs::remove_dir_all(pasta(&p));
        let _ = fs::remove_dir_all(&d);
    }
}
