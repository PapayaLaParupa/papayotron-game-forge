//! Trava do orquestrador: o estado das etapas, a foto/guarda dos arquivos e os validadores ficam no app,
//! fora da pasta do projeto. A IA não aprova nada e o que ela escrever fora da etapa é desfeito.
use serde_json::{json, Value};
use std::fs;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::process::Command;

const CRIATIVO: &str = include_str!("gates/creative_gate.py");
const NIVEL: &str = include_str!("gates/level_gate.py");
/// Nunca entram na foto (cache, builds, dependências, a própria quarentena).
const FORA: &str = ".godot/\nnode_modules/\n.git/\n__pycache__/\n/build/\n/builds/\n/export/\n/target/\n.papayotron/quarentena/\n";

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

fn git(project: &str, args: &[&str]) -> Result<String, String> {
    let dir = pasta(project).join("git");
    let mut c = Command::new("git");
    c.args(["-c", "safe.directory=*", "-c", "core.autocrlf=false", "-c", "core.longpaths=true", "-c", "core.quotepath=false",
        "-c", "gc.auto=0", "--literal-pathspecs"])
        .args(args)
        .env("GIT_DIR", &dir)
        .env("GIT_WORK_TREE", project)
        .current_dir(project);
    super::hide(&mut c);
    let out = c.output().map_err(|e| format!("git não encontrado: {e}"))?;
    if !out.status.success() {
        return Err(format!("git {}: {}", args[0], String::from_utf8_lossy(&out.stderr).trim()));
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

fn foto(project: &str) -> Result<String, String> {
    let dir = pasta(project).join("git");
    if !dir.join("HEAD").exists() {
        git(project, &["init", "-q"])?;
    }
    let _ = fs::create_dir_all(dir.join("info"));
    fs::write(dir.join("info").join("exclude"), FORA).map_err(|e| e.to_string())?;
    git(project, &["add", "-A"])?;
    Ok(git(project, &["write-tree"])?.trim().to_string())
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

/// Foto dos arquivos antes do turno da IA.
#[tauri::command]
pub async fn trava_foto(project: String) -> Result<String, String> {
    foto(&project)
}

fn liberado(rel: &str, livres: &[String]) -> bool {
    let r = rel.to_lowercase();
    livres.iter().any(|l| {
        let l = l.to_lowercase();
        if l.ends_with('/') { r.starts_with(&l) } else { r == l }
    })
}

fn guarda(project: &str, arvore: &str, livres: &[String], carimbo: u64) -> Result<Vec<String>, String> {
    foto(project)?;
    let diff = git(project, &["diff", "--cached", "--name-status", "--no-renames", "-z", arvore])?;
    let mut partes = diff.split('\0');
    let mut desfeitos = vec![];
    let quarentena = Path::new(project).join(".papayotron").join("quarentena").join(carimbo.to_string());
    while let (Some(st), Some(rel)) = (partes.next(), partes.next()) {
        if liberado(rel, livres) {
            continue;
        }
        let atual = Path::new(project).join(rel);
        if atual.is_file() {
            // Nada é apagado: a versão da IA vai para a quarentena.
            let dest = quarentena.join(rel);
            fs::create_dir_all(dest.parent().unwrap()).map_err(|e| e.to_string())?;
            fs::copy(&atual, &dest).map_err(|e| format!("{rel}: {e}"))?;
        }
        if st.starts_with('A') {
            fs::remove_file(&atual).map_err(|e| format!("{rel}: {e}"))?;
        } else {
            git(project, &["checkout", arvore, "--", rel])?;
        }
        desfeitos.push(rel.to_string());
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
    fn desfaz_so_o_que_esta_fora_da_etapa() {
        let d = std::env::temp_dir().join(format!("papayo-trava-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("design")).unwrap();
        fs::write(d.join("jogo.gd"), "original").unwrap();
        fs::write(d.join("some.gd"), "fica").unwrap();
        let p = d.to_string_lossy().to_string();
        let arvore = foto(&p).unwrap();
        fs::write(d.join("jogo.gd"), "mexido").unwrap();
        fs::write(d.join("novo [1].gd"), "x").unwrap();
        fs::remove_file(d.join("some.gd")).unwrap();
        fs::write(d.join("design").join("plano.md"), "ok").unwrap();
        let mut r = guarda(&p, &arvore, &["design/".into()], 7).unwrap();
        r.sort();
        assert_eq!(r, ["jogo.gd", "novo [1].gd", "some.gd"]);
        assert_eq!(fs::read_to_string(d.join("jogo.gd")).unwrap(), "original");
        assert_eq!(fs::read_to_string(d.join("some.gd")).unwrap(), "fica");
        assert!(!d.join("novo [1].gd").exists());
        assert!(d.join("design").join("plano.md").exists());
        assert_eq!(fs::read_to_string(d.join(".papayotron/quarentena/7/jogo.gd")).unwrap(), "mexido");
        let _ = fs::remove_dir_all(pasta(&p));
        let _ = fs::remove_dir_all(&d);
    }
}
