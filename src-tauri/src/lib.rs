// Papayotron — núcleo em Rust.
// O app é uma janela para o Claude Code: cada projeto tem UM processo `claude` persistente
// em stream-json (mensagens entram na fila do próprio CLI). Nada de system prompt substituto.

use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

mod painel;
mod trava;

fn hide(cmd: &mut Command) -> &mut Command {
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

// ---------------------------------------------------------------- configurações

#[derive(Serialize, Deserialize, Clone)]
struct Settings {
    roots: Vec<String>,
    current_root: String,
    #[serde(default = "default_sogni_sdk")]
    sogni_sdk: String,
    #[serde(default)]
    default_model: String,
    #[serde(default)]
    linked: Vec<String>,
    /// Janela da compactação automática do Claude ("auto", "200k"...). Vazio = padrão do app (200k).
    #[serde(default)]
    compact_window: String,
    /// Pasta do GEM-X (mocap por vídeo). Vazio = procura nos lugares padrão.
    #[serde(default)]
    gemx_dir: String,
    /// Threads de CPU do GEM-X ("4", "6", "8"). Vazio = 6.
    #[serde(default)]
    gemx_threads: String,
    /// Google Gemini (assinatura Ultra) pelo Antigravity CLI: só vale com isto ligado e dentro da data.
    #[serde(default)]
    gemini_enabled: bool,
    /// Último dia da assinatura (AAAA-MM-DD). Vazio = sem data.
    #[serde(default)]
    gemini_until: String,
    /// Modelo das tarefas claras (nome antigo do campo). Vazio = padrão da ponte.
    #[serde(default)]
    gemini_argon: String,
    /// Modelo das tarefas difíceis (nome antigo do campo). Vazio = padrão da ponte.
    #[serde(default)]
    gemini_carbon: String,
    /// Modelo que chama o gerador de imagens. Vazio = padrão da ponte.
    #[serde(default)]
    gemini_imagem: String,
    /// Delegações ao mesmo tempo ("1".."4"). Vazio = 2.
    #[serde(default)]
    gemini_max: String,
    /// % do limite de 5 h em que a IA faz a pausa segura ("80".."95", "off"). Vazio = 90.
    #[serde(default)]
    five_guard: String,
    /// true = não retomar sozinho depois do reset.
    #[serde(default)]
    resume_off: bool,
    /// Texto do aviso de limite de 5 h mandado à IA e o da retomada. Vazio = o padrão do app.
    #[serde(default)]
    aviso_texto: String,
    #[serde(default)]
    retomada_texto: String,
    /// Etapas obrigatórias quando o ChatGPT é a IA principal. Padrão: ligado.
    #[serde(default = "default_true")]
    trava_astra: bool,
    /// Pacotes de skills do usuário: [{nome, skills:[…]}].
    #[serde(default)]
    pacotes: Value,
    /// Painel no celular (servidor só de leitura) e a chave que vai no link.
    #[serde(default)]
    painel_on: bool,
    #[serde(default)]
    painel_chave: String,
    /// Crítico visual: olha os prints da galeria e abre cartões no kanban.
    #[serde(default)]
    critico_on: bool,
    /// Modelo do crítico ("gemini-…" pelo Antigravity ou "claude-…"). Vazio = gemini-4-hydrogen-low (ou o mais leve que existir).
    #[serde(default)]
    critico_modelo: String,
    /// true = também avisa a IA que está trabalhando (mensagem na fila da conversa). Padrão: ligado.
    #[serde(default = "default_true")]
    critico_avisar: bool,
    /// Persistent API Token do NovelAI (pst-…). Vazio = usa a variável NOVELAI_API_KEY do Windows, se houver.
    #[serde(default)]
    novelai_key: String,
    /// Chave da API do Sogni (dashboard do Sogni). Vazio = variável SOGNI_API_KEY do Windows, se houver.
    #[serde(default)]
    sogni_key: String,
    /// Pasta da mídia geral (fora dos projetos): imagens, modelos 3D e mocap feitos na aba Mídia.
    #[serde(default = "default_media_dir")]
    media_dir: String,
    /// Ferramentas que o usuário marcou (ids do catálogo do app) e as próprias ({nome, url, instr}).
    #[serde(default)]
    ferramentas: Vec<String>,
    #[serde(default)]
    ferramentas_proprias: Value,
    /// Preferências de uso por ferramenta ({id: texto}); ausente = o padrão do app.
    #[serde(default)]
    ferramentas_pref: Value,
    /// Agentes por IA: {claude|agy|codex|opencode: {min, max}} (max = ao mesmo tempo; vazio = padrão; 0 = sem limite).
    #[serde(default)]
    limites_agentes: Value,
    /// Reserva de uso por IA: {cli: {cinco, semana}} = % em que para de usar aquela conta.
    #[serde(default)]
    limites_uso: Value,
    /// IA principal do chat: "" ou "claude", "codex", "agy".
    #[serde(default)]
    chat_engine: String,
    /// Assistente da primeira abertura já foi concluído.
    #[serde(default)]
    onboarding_ok: bool,
    /// Ajustes › Modelos: {modos:{Complexidade:{papel:{cli,modelo,esforco,provedor}}}, extras:[…]}
    #[serde(default)]
    modelos: Value,
}
/// Documentos\Papayotron: projetos e mídia ficam aqui por padrão (dá para mudar em Ajustes).
/// Pasta do usuário (PAPAYOTRON_HOME troca, para testar o app como num PC novo sem mexer no perfil real).
fn user_home() -> PathBuf {
    let h = std::env::var("PAPAYOTRON_HOME").ok().filter(|v| !v.trim().is_empty());
    PathBuf::from(h.unwrap_or_else(|| std::env::var("USERPROFILE").unwrap_or_else(|_| ".".into())))
}
fn base_dir() -> PathBuf {
    user_home().join("Documents").join("Papayotron")
}
fn default_media_dir() -> String { base_dir().join("Midia").to_string_lossy().to_string() }
fn default_sogni_sdk() -> String { String::new() }
/// SDK do Sogni instalado pelo próprio app (Ajustes › Sogni › Instalar SDK).
fn sogni_sdk_local() -> PathBuf { app_dir().join("sogni").join("node_modules").join("@sogni-ai").join("sogni-client") }
/// Entre o SDK configurado e as cópias conhecidas, usa a versão mais nova que existir
/// (versões antigas travavam ou devolviam "allJobsCompleted" com a imagem pronta).
fn resolve_sogni_sdk(configured: &str) -> Result<String, String> {
    let cands = vec![configured.to_string(), sogni_sdk_local().to_string_lossy().to_string()];
    let version = |c: &str| -> Option<Vec<u64>> {
        let txt = fs::read_to_string(Path::new(c).join("package.json")).ok()?;
        let v: Value = serde_json::from_str(&txt).ok()?;
        Some(v["version"].as_str()?.split('.').map(|n| n.parse().unwrap_or(0)).collect())
    };
    cands
        .into_iter()
        .filter(|c| !c.is_empty())
        .filter_map(|c| version(&c).map(|v| (v, c)))
        .max_by(|a, b| a.0.cmp(&b.0))
        .map(|(_, c)| c)
        .ok_or_else(|| "SDK do Sogni não instalado. Em Ajustes › Sogni, clique em Instalar SDK (precisa do Node.js).".to_string())
}
impl Default for Settings {
    fn default() -> Self {
        Settings {
            roots: vec![base_dir().join("Projetos").to_string_lossy().to_string()],
            current_root: base_dir().join("Projetos").to_string_lossy().to_string(),
            sogni_sdk: default_sogni_sdk(),
            default_model: "opus".into(),
            linked: vec![],
            compact_window: String::new(),
            gemx_dir: String::new(),
            gemx_threads: String::new(),
            gemini_enabled: false,
            gemini_until: String::new(),
            gemini_argon: String::new(),
            gemini_carbon: String::new(),
            gemini_imagem: String::new(),
            gemini_max: String::new(),
            five_guard: String::new(),
            resume_off: false,
            aviso_texto: String::new(),
            retomada_texto: String::new(),
            trava_astra: true,
            pacotes: Value::Null,
            painel_on: false,
            painel_chave: String::new(),
            critico_on: false,
            critico_modelo: String::new(),
            critico_avisar: true,
            novelai_key: String::new(),
            sogni_key: String::new(),
            media_dir: default_media_dir(),
            ferramentas: vec![],
            ferramentas_proprias: Value::Null,
            ferramentas_pref: Value::Null,
            limites_agentes: Value::Null,
            limites_uso: Value::Null,
            chat_engine: String::new(),
            onboarding_ok: false,
            modelos: Value::Null,
        }
    }
}
fn default_true() -> bool {
    true
}
fn app_dir() -> PathBuf {
    let base = std::env::var("APPDATA").unwrap_or_else(|_| ".".into());
    let p = PathBuf::from(base).join("Papayotron");
    let _ = fs::create_dir_all(&p);
    p
}
#[tauri::command]
fn get_settings() -> Settings {
    fs::read_to_string(app_dir().join("settings.json"))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}
#[tauri::command]
fn save_settings(settings: Settings) -> Result<(), String> {
    for r in &settings.roots {
        let _ = fs::create_dir_all(r);
    }
    fs::write(app_dir().join("settings.json"), serde_json::to_string_pretty(&settings).unwrap())
        .map_err(|e| e.to_string())
}

// ---------------------------------------------------------------- arquivos

#[derive(Serialize)]
struct Entry {
    name: String,
    path: String,
    is_dir: bool,
    size: u64,
    modified: u64,
}
fn entry(p: &Path) -> Option<Entry> {
    let m = fs::metadata(p).ok()?;
    Some(Entry {
        name: p.file_name()?.to_string_lossy().into(),
        path: p.to_string_lossy().into(),
        is_dir: m.is_dir(),
        size: m.len(),
        modified: m
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0),
    })
}
#[tauri::command]
fn list_dir(path: String, recursive: Option<bool>) -> Vec<Entry> {
    let mut out = vec![];
    fn walk(p: &Path, rec: bool, out: &mut Vec<Entry>) {
        if let Ok(rd) = fs::read_dir(p) {
            let mut items: Vec<_> = rd.flatten().map(|e| e.path()).collect();
            items.sort();
            for it in items {
                if let Some(e) = entry(&it) {
                    let dir = e.is_dir;
                    out.push(e);
                    if rec && dir {
                        walk(&it, rec, out);
                    }
                }
            }
        }
    }
    walk(Path::new(&path), recursive.unwrap_or(false), &mut out);
    out
}
#[tauri::command]
fn read_text(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| e.to_string())
}
#[tauri::command]
fn write_text(path: String, content: String) -> Result<(), String> {
    if let Some(p) = Path::new(&path).parent() {
        fs::create_dir_all(p).map_err(|e| e.to_string())?;
    }
    fs::write(&path, content).map_err(|e| e.to_string())
}
#[tauri::command]
fn read_bytes(path: String) -> Result<tauri::ipc::Response, String> {
    fs::read(&path).map(tauri::ipc::Response::new).map_err(|e| e.to_string())
}
#[tauri::command]
fn write_b64(path: String, data: String) -> Result<(), String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data.split(',').last().unwrap_or(""))
        .map_err(|e| e.to_string())?;
    if let Some(p) = Path::new(&path).parent() {
        fs::create_dir_all(p).map_err(|e| e.to_string())?;
    }
    fs::write(&path, bytes).map_err(|e| e.to_string())
}
#[tauri::command]
fn make_dir(path: String) -> Result<(), String> {
    fs::create_dir_all(&path).map_err(|e| e.to_string())
}
#[tauri::command]
fn rename_path(from: String, to: String) -> Result<(), String> {
    if let Some(p) = Path::new(&to).parent() {
        let _ = fs::create_dir_all(p);
    }
    fs::rename(&from, &to).map_err(|e| e.to_string())
}
#[tauri::command]
fn exists(path: String) -> bool {
    Path::new(&path).exists()
}
#[tauri::command]
fn open_path(path: String) -> Result<(), String> {
    hide(Command::new("explorer").arg(&path)).spawn().map(|_| ()).map_err(|e| e.to_string())
}
/// Jogar / Build: abre num console visível para o usuário ver a saída.
#[tauri::command]
fn run_in_console(cwd: String, command: String, title: String) -> Result<(), String> {
    // Linha montada à mão: o escape padrão do Rust (\") quebra as aspas no cmd.
    // O cmd /K tira o primeiro e o último ", então o comando vai embrulhado em mais um par.
    use std::os::windows::process::CommandExt;
    let title = title.replace('"', "'");
    Command::new("cmd")
        .raw_arg(format!("/C start \"{title}\" cmd /K \"{command}\""))
        .current_dir(&cwd)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

// ---------------------------------------------------------------- projetos

const CONTRATO: &str = include_str!("../../docs/contrato-ia.md");

#[derive(Serialize)]
struct ProjectInfo {
    path: String,
    folder: String,
    meta: Value,
}
#[tauri::command]
fn list_projects(root: String) -> Vec<ProjectInfo> {
    let mut out = vec![];
    if let Ok(rd) = fs::read_dir(&root) {
        for e in rd.flatten() {
            let p = e.path();
            if !p.is_dir() {
                continue;
            }
            let meta = fs::read_to_string(p.join(".papayotron/projeto.json"))
                .ok()
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_else(|| json!({}));
            out.push(ProjectInfo {
                path: p.to_string_lossy().into(),
                folder: e.file_name().to_string_lossy().into(),
                meta,
            });
        }
    }
    out.sort_by(|a, b| {
        let ta = a.meta["atualizado"].as_u64().unwrap_or(0);
        let tb = b.meta["atualizado"].as_u64().unwrap_or(0);
        tb.cmp(&ta)
    });
    out
}
#[tauri::command]
fn create_project(root: String, folder: String, meta: Value, spec: String) -> Result<String, String> {
    let base = Path::new(&root).join(&folder);
    if base.join(".papayotron").exists() {
        return Err("Já existe um projeto com esse nome.".into());
    }
    for d in [
        ".papayotron", "kanban", "intel/mecanicas", "intel/estudos", "intel/discussoes",
        "lore/trama", "lore/sessoes", "lore/moodboard", "arquivos", "modelos", "midia",
    ] {
        fs::create_dir_all(base.join(d)).map_err(|e| e.to_string())?;
    }
    let w = |rel: &str, s: &str| fs::write(base.join(rel), s).map_err(|e| e.to_string());
    w(".papayotron/projeto.json", &serde_json::to_string_pretty(&meta).unwrap())?;
    w(".papayotron/spec.md", &spec)?;
    w(
        "CLAUDE.md",
        "# Projeto Papayotron\n\nLeia `.papayotron/spec.md` (especificação e ferramentas escolhidas pelo usuário) \
         e `intel/indice.md` (memória do projeto) antes de trabalhar. O contrato das pastas \
         (kanban, intel, lore) vem no prompt de sistema do Papayotron.\n",
    )?;
    w(
        "intel/indice.md",
        "---\nautor: ia\n---\n# Índice da Intel\n\nMemória do projeto. Mantenha curto: uma linha por página.\n\n\
         ## Mapa do projeto\n\n## Mecânicas\n\n## Estudos\n\n## Discussões\n\n## Histórico de rodadas\n",
    )?;
    w("lore/trama/Visão geral.md", "---\nautor: user\n---\n# Visão geral\n\nEscreva aqui a trama do jogo.\n")?;
    Ok(base.to_string_lossy().into())
}
#[tauri::command]
fn contract_text() -> String {
    CONTRATO.to_string()
}

// ---------------------------------------------------------------- importar projetos existentes

const IMPORTAR: &str = include_str!("../../docs/importar.md");

fn read_meta(p: &Path) -> Value {
    fs::read_to_string(p.join(".papayotron/projeto.json"))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_else(|| json!({}))
}
#[tauri::command]
fn get_project(path: String) -> Option<ProjectInfo> {
    let p = Path::new(&path);
    if !p.is_dir() {
        return None;
    }
    Some(ProjectInfo {
        path: path.clone(),
        folder: p.file_name()?.to_string_lossy().into(),
        meta: read_meta(p),
    })
}
fn markers(p: &Path) -> Vec<String> {
    let mut m = vec![];
    let has = |n: &str| p.join(n).exists();
    if has("project.godot") { m.push("Godot".into()); }
    if has("package.json") { m.push("Node/Web".into()); }
    if has("Cargo.toml") { m.push("Rust".into()); }
    if has("ProjectSettings") && has("Assets") { m.push("Unity".into()); }
    if has("CLAUDE.md") { m.push("CLAUDE.md".into()); }
    if has(".git") { m.push("git".into()); }
    if let Ok(rd) = fs::read_dir(p) {
        for e in rd.flatten().take(400) {
            let n = e.file_name().to_string_lossy().to_lowercase();
            if n.ends_with(".uproject") { m.push("Unreal".into()); }
            if e.path().is_dir() && e.path().join("project.godot").exists() {
                m.push(format!("Godot em {}", e.file_name().to_string_lossy()));
            }
        }
    }
    m
}
/// Lista subpastas de `dir` que parecem projetos, com marcadores e se já foram importadas.
#[tauri::command]
fn scan_candidates(dir: String) -> Vec<Value> {
    let mut out = vec![];
    if let Ok(rd) = fs::read_dir(&dir) {
        let mut items: Vec<_> = rd.flatten().map(|e| e.path()).filter(|p| p.is_dir()).collect();
        items.sort();
        for p in items {
            let name = p.file_name().unwrap().to_string_lossy().to_string();
            if name.starts_with('.') { continue; }
            out.push(json!({
                "path": p.to_string_lossy(),
                "name": name,
                "markers": markers(&p),
                "imported": p.join(".papayotron").exists(),
            }));
        }
    }
    out
}
/// Cria a estrutura do Papayotron num projeto existente SEM sobrescrever nada.
#[tauri::command]
fn prepare_import(path: String) -> Result<(), String> {
    let base = Path::new(&path);
    for d in [
        ".papayotron", "kanban", "intel/mecanicas", "intel/estudos", "intel/discussoes",
        "lore/trama", "lore/sessoes", "lore/moodboard", "arquivos", "modelos", "midia",
    ] {
        fs::create_dir_all(base.join(d)).map_err(|e| e.to_string())?;
    }
    let pj = base.join(".papayotron/projeto.json");
    if !pj.exists() {
        let name = base.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
        let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs();
        let meta = json!({ "titulo": name, "descricao": "", "importado": true, "criado": now, "atualizado": now });
        fs::write(&pj, serde_json::to_string_pretty(&meta).unwrap()).map_err(|e| e.to_string())?;
    }
    let idx = base.join("intel/indice.md");
    if !idx.exists() {
        fs::write(&idx, "---\nautor: ia\n---\n# Índice da Intel\n\n(Em importação.)\n").map_err(|e| e.to_string())?;
    }
    let claude = base.join("CLAUDE.md");
    let cur = fs::read_to_string(&claude).unwrap_or_default();
    if !cur.contains("Papayotron") {
        let add = "\n\n## Papayotron\nEste projeto também é aberto pelo Papayotron. Leia `intel/indice.md` (memória do projeto) e `.papayotron/spec.md`. \
                   O contrato das pastas kanban/, intel/ e lore/ vem no prompt de sistema do app.\n";
        fs::write(&claude, format!("{}{}", cur.trim_end(), add)).map_err(|e| e.to_string())?;
    }
    Ok(())
}
#[tauri::command]
fn import_prompt() -> String {
    IMPORTAR.to_string()
}

// ---------------------------------------------------------------- sessão do Claude

static GEN: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);
/// session_id atual de cada projeto (para zerar os agentes contados quando a sessão é encerrada à força).
static SESS_IDS: std::sync::LazyLock<Mutex<HashMap<String, String>>> = std::sync::LazyLock::new(|| Mutex::new(HashMap::new()));
fn limpar_agentes_contados(session_id: &str) {
    let id: String = session_id.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_').collect();
    if !id.is_empty() { let _ = fs::remove_file(app_dir().join("agentes").join("claude-ativos").join(format!("{id}.json"))); }
}

struct Session {
    child: Child,
    stdin: ChildStdin,
}
#[derive(Default)]
struct Sessions(Mutex<HashMap<String, Session>>);

/// "200k" → "200000". O CLI (2.1.299) diz aceitar "200k", mas lê como o mínimo (100 mil) e condensa em ~67 mil;
/// com o número por extenso ele usa 200 mil e condensa em ~167 mil (medido com get_context_usage).
fn compact_tokens(win: &str) -> String {
    let w = win.trim().to_lowercase();
    let (num, mult) = if let Some(n) = w.strip_suffix('k') {
        (n, 1_000.0)
    } else if let Some(n) = w.strip_suffix('m') {
        (n, 1_000_000.0)
    } else {
        (w.as_str(), 1.0)
    };
    match num.trim().replace(',', ".").parse::<f64>() {
        Ok(v) if v > 0.0 => ((v * mult).round() as u64).to_string(),
        _ => w,
    }
}
#[tauri::command]
fn claude_start(
    app: AppHandle,
    sessions: State<Sessions>,
    project: String,
    model: String,
    effort: Option<String>,
    resume: Option<String>,
    engine: Option<String>,
) -> Result<u64, String> {
    claude_stop(sessions.clone(), project.clone());
    // IA principal: "codex" ou "agy" rodam pela chat-ponte.cjs, que fala o mesmo stream-json do claude.
    let engine = engine.unwrap_or_default();
    let ponte = matches!(engine.as_str(), "codex" | "agy");
    let (m0, e0, r0) = (model.clone(), effort.clone().unwrap_or_default(), resume.clone().unwrap_or_default());
    // A sessão anterior foi encerrada à força (sem SubagentStop): zera os agentes que ela deixou contando.
    if !r0.is_empty() { limpar_agentes_contados(&r0); }
    let gen = GEN.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    let mut args: Vec<String> = vec![
        "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
        "--include-partial-messages", "--replay-user-messages",
        "--permission-mode", "bypassPermissions",
    ]
    .into_iter()
    .map(String::from)
    .collect();
    if !model.is_empty() {
        args.push("--model".into());
        args.push(model);
    }
    if let Some(e) = effort.filter(|e| !e.is_empty()) {
        args.push("--effort".into());
        args.push(e);
    }
    if let Some(r) = resume.filter(|r| !r.is_empty()) {
        args.push("--resume".into());
        args.push(r);
    }
    // O trecho do mocap só entra quando o GEM-X está instalado (não gasta contexto à toa).
    let gemx = gemx_installed(&get_settings());
    let mut contract = CONTRATO.to_string();
    if gemx.is_some() {
        let doc = app_dir().join("gemx-ia.md");
        let _ = fs::write(&doc, GEMX_DOC);
        contract.push_str(&GEMX_CONTRACT.replace("{DOC}", &doc.to_string_lossy().replace('\\', "/")));
    }
    // Delegação ao Gemini: só com a assinatura ligada nos Ajustes (e dentro da data).
    let gemini = gemini_active(&get_settings());
    if gemini {
        let doc = app_dir().join("gemini-ia.md");
        let _ = fs::write(&doc, GEMINI_DOC);
        let (dificil, claro) = gemini_model_names(&get_settings());
        contract.push_str(&GEMINI_CONTRACT.replace("{DOC}", &doc.to_string_lossy().replace('\\', "/"))
            .replace("{DIFICIL}", &dificil).replace("{CLARO}", &claro));
    }
    // Ferramentas que o usuário marcou (vale para todos os projetos) e modelos por papel da rodada atual.
    for f in [app_dir().join("ferramentas.md"), Path::new(&project).join(".papayotron").join("orcamento-ferramentas.md"), Path::new(&project).join(".papayotron").join("modelos-rodada.md")] {
        if let Ok(t) = fs::read_to_string(&f) {
            if !t.trim().is_empty() { contract.push_str("\n\n"); contract.push_str(&t); }
        }
    }
    contract.push_str(&limites_texto(&get_settings()));
    // Skills que o usuário marcou ao iniciar a rodada: ficam no prompt de sistema (sobrevivem à compactação).
    if let Ok(t) = fs::read_to_string(Path::new(&project).join(".papayotron").join("skills-rodada.md")) {
        if !t.trim().is_empty() {
            contract.push_str("

");
            contract.push_str(&t);
        }
    }
    // Por arquivo: contrato + ferramentas + modelos + skills passam fácil do limite de ~32 mil caracteres da linha de comando.
    let pfile = app_dir().join("prompts").join(format!("{:016x}.md", {
        use std::hash::{Hash, Hasher};
        let mut h = std::collections::hash_map::DefaultHasher::new();
        project.to_lowercase().hash(&mut h);
        h.finish()
    }));
    let _ = fs::create_dir_all(pfile.parent().unwrap());
    if fs::write(&pfile, &contract).is_ok() {
        args.push("--append-system-prompt-file".into());
        args.push(pfile.to_string_lossy().to_string());
    } else {
        args.push("--append-system-prompt".into());
        args.push(contract);
    }

    // Limite de agentes Claude ao mesmo tempo e reserva de uso: hooks que negam o Agent acima do máximo.
    if let Ok(f) = limite_settings() {
        args.push("--settings".into());
        args.push(f.to_string_lossy().to_string());
    }
    let mut cmd = if ponte {
        let script = app_dir().join("chat-ponte.cjs");
        if fs::read_to_string(&script).map(|t| t != CHAT_PONTE).unwrap_or(true) { fs::write(&script, CHAT_PONTE).map_err(|e| e.to_string())?; }
        let mut c = Command::new("node");
        c.arg(&script).args(["--cli", &engine, "--modelo", &m0, "--prompt", &pfile.to_string_lossy()]);
        if !e0.is_empty() { c.args(["--esforco", &e0]); }
        if !r0.is_empty() { c.args(["--retomar", &r0]); }
        c
    } else {
        let mut c = Command::new("claude");
        c.args(&args);
        c
    };
    if engine == "codex" && get_settings().trava_astra && trava::trava_disponivel() {
        cmd.env("PAPAYOTRON_TRAVA", "1");
    }
    cmd
        .current_dir(&project)
        .env("PAPAYOTRON", "1")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    if gemx.is_some() {
        if let Ok(script) = gemx_script() {
            cmd.env("PAPAYOTRON_GEMX", script.to_string_lossy().replace('\\', "/"));
        }
        gemx_env(&mut cmd, &get_settings());
    }
    if gemini {
        if let Ok(script) = gemini_script() {
            cmd.env("PAPAYOTRON_GEMINI", script.to_string_lossy().replace('\\', "/"));
        }
        cmd.env("PAPAYOTRON_DATA", app_dir());
    }
    // Ponte dos agentes em outras CLIs (papéis de Ajustes › Modelos).
    if let Ok(script) = agentes_script() {
        cmd.env("PAPAYOTRON_AGENTES", script.to_string_lossy().replace('\\', "/"));
        cmd.env("PAPAYOTRON_DATA", app_dir());
    }
    // A chave do Sogni dos Ajustes também vai para a IA (SOGNI_API_KEY).
    {
        let sk = sogni_key(&get_settings());
        if !sk.is_empty() { cmd.env("SOGNI_API_KEY", sk); }
    }
    // A chave do NovelAI dos Ajustes vale também para a IA (a skill novelai lê NOVELAI_API_KEY).
    let nk = novelai_key(&get_settings());
    if !nk.is_empty() {
        cmd.env("NOVELAI_API_KEY", nk);
    }
    // Sem isto o Opus 1M só condensa perto de 1 milhão de tokens e cada passo relê tudo (custo dispara).
    let win = get_settings().compact_window;
    let win = if win.trim().is_empty() { "200k".to_string() } else { win };
    if win != "auto" {
        cmd.env("CLAUDE_CODE_AUTO_COMPACT_WINDOW", compact_tokens(&win));
    }
    hide(&mut cmd);
    let mut child = cmd.spawn().map_err(|e| format!("Não consegui abrir {}: {e}", if ponte { "a ponte da IA principal (node)" } else { "o claude" }))?;
    let stdin = child.stdin.take().unwrap();
    let stdout = child.stdout.take().unwrap();
    let stderr = child.stderr.take().unwrap();

    let (a1, p1) = (app.clone(), project.clone());
    std::thread::spawn(move || {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if line.starts_with("{\"type\":\"system\"") && line.contains("\"init\"") {
                if let Some(id) = serde_json::from_str::<Value>(&line).ok().and_then(|v| v["session_id"].as_str().map(String::from)) {
                    SESS_IDS.lock().unwrap().insert(p1.clone(), id);
                }
            }
            let _ = a1.emit("claude-line", json!({ "project": p1, "line": line, "gen": gen }));
        }
        let _ = a1.emit("claude-exit", json!({ "project": p1, "gen": gen }));
    });
    let (a2, p2) = (app.clone(), project.clone());
    std::thread::spawn(move || {
        for line in BufReader::new(stderr).lines().map_while(Result::ok) {
            let _ = a2.emit("claude-stderr", json!({ "project": p2, "line": line }));
        }
    });
    sessions.0.lock().unwrap().insert(project, Session { child, stdin });
    Ok(gen)
}
fn write_line(sessions: &State<Sessions>, project: &str, v: Value) -> Result<(), String> {
    let mut map = sessions.0.lock().unwrap();
    let s = map.get_mut(project).ok_or("Sessão não está aberta.")?;
    writeln!(s.stdin, "{}", v).map_err(|e| e.to_string())?;
    s.stdin.flush().map_err(|e| e.to_string())
}
#[tauri::command]
fn claude_send(sessions: State<Sessions>, project: String, text: String, images: Option<Vec<String>>) -> Result<(), String> {
    let images = images.unwrap_or_default();
    if images.is_empty() {
        return write_line(&sessions, &project, json!({"type":"user","message":{"role":"user","content":text}}));
    }
    // Imagens coladas/anexadas no chat: vão como blocos de imagem junto do texto.
    let mut content = vec![json!({"type":"text","text":text})];
    for p in &images {
        let bytes = fs::read(p).map_err(|e| format!("Não consegui ler {p}: {e}"))?;
        let ext = Path::new(p).extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
        let media = match ext.as_str() {
            "jpg" | "jpeg" => "image/jpeg",
            "webp" => "image/webp",
            "gif" => "image/gif",
            _ => "image/png",
        };
        let data = base64::engine::general_purpose::STANDARD.encode(bytes);
        content.push(json!({"type":"image","source":{"type":"base64","media_type":media,"data":data}}));
    }
    write_line(&sessions, &project, json!({"type":"user","message":{"role":"user","content":content}}))
}
#[tauri::command]
fn claude_interrupt(sessions: State<Sessions>, project: String) -> Result<(), String> {
    let id = format!("int-{}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis());
    write_line(&sessions, &project, json!({"type":"control_request","request_id":id,"request":{"subtype":"interrupt"}}))
}
#[tauri::command]
fn claude_stop(sessions: State<Sessions>, project: String) {
    if let Some(mut s) = sessions.0.lock().unwrap().remove(&project) {
        kill_tree(&mut s.child);
        if let Some(id) = SESS_IDS.lock().unwrap().remove(&project) { limpar_agentes_contados(&id); }
    }
}
/// Mata o claude e tudo que ele abriu (MCPs, shells, subagentes).
fn kill_tree(child: &mut Child) {
    let pid = child.id().to_string();
    let _ = hide(Command::new("taskkill").args(["/T", "/F", "/PID", &pid])).status();
    let _ = child.kill();
}
#[tauri::command]
fn claude_running(sessions: State<Sessions>, project: String) -> bool {
    let mut map = sessions.0.lock().unwrap();
    match map.get_mut(&project) {
        Some(s) => matches!(s.child.try_wait(), Ok(None)),
        None => false,
    }
}

/// Uso da conta sem chamar modelo nenhum: o próprio CLI responde ao pedido `get_usage`
/// (sem hooks do usuário e sem gravar sessão). None = CLI antigo ou sem resposta.
fn usage_get() -> Option<Value> {
    let mut cmd = Command::new("claude");
    cmd.args(["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--model", "haiku",
        "--strict-mcp-config", "--no-session-persistence", "--settings", r#"{"disableAllHooks":true}"#])
        .current_dir(app_dir())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    hide(&mut cmd);
    let mut child = cmd.spawn().ok()?;
    {
        let mut i = child.stdin.take()?;
        let _ = i.write_all(b"{\"type\":\"control_request\",\"request_id\":\"uso\",\"request\":{\"subtype\":\"get_usage\"}}\n");
    }
    let out = BufReader::new(child.stdout.take()?);
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        for line in out.lines().map_while(Result::ok) {
            if line.contains("control_response") {
                if let Ok(v) = serde_json::from_str::<Value>(&line) {
                    let _ = tx.send(v["response"]["response"]["rate_limits"].clone());
                    return;
                }
            }
        }
    });
    let limites = rx.recv_timeout(std::time::Duration::from_secs(45)).ok();
    if limites.is_none() {
        kill_tree(&mut child);
    }
    let _ = child.wait();
    janelas_de_uso(&limites?)
}
/// Resposta do `get_usage` (percentual 0–100, reset em ISO) no formato do `rate_limit_event`.
fn janelas_de_uso(limites: &Value) -> Option<Value> {
    let mut out = serde_json::Map::new();
    for k in ["five_hour", "seven_day"] {
        if let Some(u) = limites[k]["utilization"].as_f64() {
            out.insert(k.into(), json!({ "utilization": u / 100.0, "resetsAt": limites[k]["resets_at"].clone() }));
        }
    }
    if out.contains_key("five_hour") { Some(json!({ "unifiedWindows": out })) } else { None }
}
/// Lê o uso sem sessão aberta. Só se o `get_usage` falhar: uma chamada mínima ao haiku e o `rate_limit_event`.
#[tauri::command]
async fn usage_probe() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(|| {
        if let Some(v) = usage_get() {
            return Ok(v);
        }
        let mut cmd = Command::new("claude");
        cmd.args(["-p", "--output-format", "stream-json", "--verbose", "--model", "haiku", "--max-turns", "1", "--strict-mcp-config"])
            .current_dir(app_dir())
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        hide(&mut cmd);
        let mut child = cmd.spawn().map_err(|e| e.to_string())?;
        {
            let mut i = child.stdin.take().unwrap();
            let _ = i.write_all(b"Responda apenas: ok");
        }
        let out = BufReader::new(child.stdout.take().unwrap());
        let mut found = Value::Null;
        for line in out.lines().map_while(Result::ok) {
            if line.contains("rate_limit_event") {
                if let Ok(v) = serde_json::from_str::<Value>(&line) {
                    found = v["rate_limit_info"].clone();
                }
            }
        }
        let _ = child.wait();
        if found.is_null() { Err("Sem rate_limit_event.".into()) } else { Ok(found) }
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- mídia

#[tauri::command]
async fn openrouter_models() -> Result<Value, String> {
    reqwest::get("https://openrouter.ai/api/v1/models?output_modalities=image")
        .await
        .map_err(|e| e.to_string())?
        .json::<Value>()
        .await
        .map_err(|e| e.to_string())
}
#[tauri::command]
async fn openrouter_generate(body: Value, endpoint: Option<String>) -> Result<Value, String> {
    let key = std::env::var("OPENROUTER_API_KEY").map_err(|_| "OPENROUTER_API_KEY não definida.".to_string())?;
    // "images": modelos só de imagem (ex.: gpt-image-2.6) usam POST /images; os demais, chat/completions.
    let url = if endpoint.as_deref() == Some("images") { "https://openrouter.ai/api/v1/images" } else { "https://openrouter.ai/api/v1/chat/completions" };
    let r = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(600))
        .build()
        .map_err(|e| e.to_string())?
        .post(url)
        .bearer_auth(key)
        .header("X-Title", "Papayotron")
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = r.status();
    let v: Value = r.json().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("OpenRouter {status}: {}", v));
    }
    Ok(v)
}
#[tauri::command]
async fn download_to(url: String, path: String) -> Result<(), String> {
    let bytes = reqwest::get(&url).await.map_err(|e| e.to_string())?.bytes().await.map_err(|e| e.to_string())?;
    if let Some(p) = Path::new(&path).parent() {
        let _ = fs::create_dir_all(p);
    }
    fs::write(&path, &bytes).map_err(|e| e.to_string())
}

const SOGNI_SIDECAR: &str = include_str!("../../sidecar/sogni.cjs");

/// Sogni pelo SDK JS (nunca pelo MCP): roda um script Node com o pedido em JSON no stdin.
#[tauri::command]
async fn sogni(request: Value) -> Result<Value, String> {
    let settings = get_settings();
    tauri::async_runtime::spawn_blocking(move || {
        let script = app_dir().join("sogni.cjs");
        fs::write(&script, SOGNI_SIDECAR).map_err(|e| e.to_string())?;
        let sdk = resolve_sogni_sdk(&settings.sogni_sdk)?;
        let run = |req: &Value| -> Result<Value, String> {
            let mut cmd = Command::new("node");
            cmd.arg(&script).env("SOGNI_SDK", &sdk).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
            let k = sogni_key(&settings);
            if !k.is_empty() { cmd.env("SOGNI_API_KEY", k); }
            hide(&mut cmd);
            let mut child = cmd.spawn().map_err(|e| format!("node: {e}"))?;
            child.stdin.take().unwrap().write_all(req.to_string().as_bytes()).map_err(|e| e.to_string())?;
            let out = child.wait_with_output().map_err(|e| e.to_string())?;
            let text = String::from_utf8_lossy(&out.stdout);
            let last = text.lines().filter(|l| l.starts_with('{')).last().unwrap_or("");
            serde_json::from_str::<Value>(last).map_err(|_| format!("Sogni falhou: {}", String::from_utf8_lossy(&out.stderr).chars().take(600).collect::<String>()))
        };
        let v = run(&request)?;
        // Cota mensal da rede rápida (Fast) esgotada: tenta de novo na Relaxed, que é ilimitada (mais lenta, nem todo modelo existe lá).
        let esgotou = v["error"].as_str().map(|e| e.contains("fair-use") || e.contains("Fast rendering is paused")).unwrap_or(false);
        if esgotou && request["op"] == "generate" && request["params"]["network"].is_null() {
            let mut r2 = request.clone();
            r2["params"]["network"] = json!("relaxed");
            let mut v2 = run(&r2)?;
            if v2.get("error").is_some() {
                v2["error"] = json!(format!("A cota mensal da rede rápida do Sogni acabou e a rede Relaxed também falhou: {}", v2["error"].as_str().unwrap_or("")));
            } else {
                v2["rede"] = json!("relaxed");
            }
            return Ok(v2);
        }
        Ok(v)
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- mocap por vídeo (GEM-X)

const GEMX_SIDECAR: &str = include_str!("../../sidecar/gemx-fila.cjs");
const GEMX_DOC: &str = include_str!("../../docs/gemx-ia.md");
const GEMX_CONTRACT: &str = include_str!("../../docs/gemx-contrato.md");
/// Pacote do instalador (gem-x.cpp para Windows), embutido para não depender da pasta Downloads.
const GEMX_PKG: [(&str, &str); 7] = [
    ("install.ps1", include_str!("../../tools/gemx-windows/install.ps1")),
    ("build.sh", include_str!("../../tools/gemx-windows/build.sh")),
    ("gemx_mocap.py", include_str!("../../tools/gemx-windows/gemx_mocap.py")),
    ("fetch_models.py", include_str!("../../tools/gemx-windows/fetch_models.py")),
    ("README.md", include_str!("../../tools/gemx-windows/README.md")),
    ("patches/gemx-windows.patch", include_str!("../../tools/gemx-windows/patches/gemx-windows.patch")),
    ("patches/sam3d-windows.patch", include_str!("../../tools/gemx-windows/patches/sam3d-windows.patch")),
];

fn gemx_candidates(s: &Settings) -> Vec<String> {
    let home = std::env::var("USERPROFILE").unwrap_or_default();
    let mut v = vec![];
    if !s.gemx_dir.trim().is_empty() {
        v.push(s.gemx_dir.trim().to_string());
    }
    v.push("D:\\ferramentas\\gem-x".into());
    v.push(format!("{home}\\ferramentas\\gem-x"));
    v
}
fn gemx_installed(s: &Settings) -> Option<String> {
    gemx_candidates(s).into_iter().find(|d| Path::new(d).join("gemx.json").exists())
}
fn gemx_script() -> Result<PathBuf, String> {
    let p = app_dir().join("gemx-fila.cjs");
    fs::write(&p, GEMX_SIDECAR).map_err(|e| e.to_string())?;
    Ok(p)
}
fn gemx_env(cmd: &mut Command, s: &Settings) {
    if let Some(d) = gemx_installed(s) {
        cmd.env("GEMX_DIR", d);
    }
    let t = if s.gemx_threads.trim().is_empty() { "6".to_string() } else { s.gemx_threads.trim().to_string() };
    cmd.env("GEMX_THREADS", t).env("PAPAYOTRON_DATA", app_dir());
}
/// Roda a fila do GEM-X (`status`, `enviar … --nao-esperar`, `job ID`, `cancelar ID`, `parar`) e devolve o JSON final.
#[tauri::command]
async fn gemx(args: Vec<String>) -> Result<Value, String> {
    let settings = get_settings();
    tauri::async_runtime::spawn_blocking(move || {
        let script = gemx_script()?;
        let mut cmd = Command::new("node");
        cmd.arg(&script).args(&args).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
        gemx_env(&mut cmd, &settings);
        hide(&mut cmd);
        let out = cmd.output().map_err(|e| format!("node: {e}"))?;
        let text = String::from_utf8_lossy(&out.stdout);
        let last = text.lines().filter(|l| l.starts_with('{')).last().unwrap_or("");
        serde_json::from_str::<Value>(last).map_err(|_| {
            format!("GEM-X: {}", String::from_utf8_lossy(&out.stderr).chars().take(600).collect::<String>())
        })
    })
    .await
    .map_err(|e| e.to_string())?
}
/// Pasta onde o instalador vai pôr o GEM-X: a configurada, a que já existe, ou D:\ferramentas\gem-x (C: costuma estar cheio).
#[tauri::command]
fn gemx_target() -> String {
    let s = get_settings();
    if let Some(d) = gemx_installed(&s) {
        return d;
    }
    if !s.gemx_dir.trim().is_empty() {
        return s.gemx_dir.trim().to_string();
    }
    if Path::new("D:\\").exists() {
        "D:\\ferramentas\\gem-x".into()
    } else {
        format!("{}\\ferramentas\\gem-x", std::env::var("USERPROFILE").unwrap_or_default())
    }
}
/// Abre o instalador num console visível, com prioridade baixa (a compilação leva 30-90 min).
#[tauri::command]
fn gemx_install(dir: String, backend: String) -> Result<(), String> {
    let pkg = app_dir().join("gemx-windows");
    for (rel, txt) in GEMX_PKG {
        let p = pkg.join(rel);
        if let Some(parent) = p.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::write(&p, txt).map_err(|e| e.to_string())?;
    }
    let s = get_settings();
    let threads = if s.gemx_threads.trim().is_empty() { "6".to_string() } else { s.gemx_threads.trim().to_string() };
    let backend = if backend == "CPU" { "CPU" } else { "Vulkan" };
    let ps = pkg.join("install.ps1");
    use std::os::windows::process::CommandExt;
    Command::new("cmd")
        .raw_arg(format!(
            "/C start \"Instalando GEM-X\" /BELOWNORMAL cmd /K \"powershell -NoProfile -ExecutionPolicy Bypass -File \"{}\" -InstallDir \"{}\" -Backend {backend} -Threads {threads} -Jobs 4\"",
            ps.display(),
            dir
        ))
        .current_dir(&pkg)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

// ---------------------------------------------------------------- Google Gemini (Antigravity CLI)

const GEMINI_SIDECAR: &str = include_str!("../../sidecar/gemini.cjs");
const GEMINI_DOC: &str = include_str!("../../docs/gemini-ia.md");
const GEMINI_CONTRACT: &str = include_str!("../../docs/gemini-contrato.md");

/// Nomes dos modelos escolhidos para tarefas difíceis e claras, como a ponte vai usar:
/// o escolhido se ainda estiver na lista do agy (cache da ponte), senão o padrão. Mesma regra do gemini.cjs.
fn gemini_model_names(s: &Settings) -> (String, String) {
    let cache: Vec<(String, String)> = fs::read_to_string(app_dir().join("gemini").join("modelos.json")).ok()
        .and_then(|t| serde_json::from_str::<serde_json::Value>(t.trim_start_matches('\u{feff}')).ok())
        .and_then(|v| v.get("modelos").and_then(|m| m.as_array()).cloned())
        .map(|a| a.iter().filter_map(|m| Some((m.get("id")?.as_str()?.to_string(), m.get("nome")?.as_str()?.to_string()))).collect())
        .unwrap_or_default();
    // Mesma ordem de preferência da ponte (os modelos do Antigravity entram e saem).
    let pref = |lista: &[&str]| -> String {
        if cache.is_empty() { return lista[0].to_string(); }
        lista.iter().find(|m| cache.iter().any(|(i, _)| i == *m)).map(|m| m.to_string())
            .or_else(|| cache.iter().find(|(i, _)| i.starts_with("gemini-")).map(|(i, _)| i.clone()))
            .unwrap_or_else(|| lista[0].to_string())
    };
    let pick = |v: &str, def: String| -> String {
        let id = if !v.is_empty() && (cache.is_empty() || cache.iter().any(|(i, _)| i == v)) { v.to_string() } else { def };
        cache.iter().find(|(i, _)| *i == id).map(|(_, n)| format!("{n}, `{id}`")).unwrap_or_else(|| format!("`{id}`"))
    };
    (pick(&s.gemini_carbon, pref(&["gemini-4-neon-high", "gemini-4-neon-xhigh", "gemini-4-carbon-high", "gemini-4-hydrogen-high"])),
     pick(&s.gemini_argon, pref(&["gemini-4-carbon-medium", "gemini-4-hydrogen-medium", "gemini-4-argon-medium", "gemini-4-neon-medium"])))
}

/// Data de hoje (AAAA-MM-DD, horário de Brasília) sem depender de crate de datas.
fn today_ymd() -> String {
    let secs = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0) - 3 * 3600;
    let z = secs.div_euclid(86_400) + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + if m <= 2 { 1 } else { 0 };
    format!("{y:04}-{m:02}-{d:02}")
}
fn gemini_active(s: &Settings) -> bool {
    s.gemini_enabled && (s.gemini_until.trim().is_empty() || today_ymd().as_str() <= s.gemini_until.trim())
}
fn gemini_script() -> Result<PathBuf, String> {
    let p = app_dir().join("gemini.cjs");
    fs::write(&p, GEMINI_SIDECAR).map_err(|e| e.to_string())?;
    Ok(p)
}
/// Roda a ponte do Gemini (`estado`, `cota`, `lista`, `job`, `cancelar`, `imagem`...) e devolve o JSON final.
#[tauri::command]
async fn gemini(args: Vec<String>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let script = gemini_script()?;
        let mut cmd = Command::new("node");
        cmd.arg(&script).args(&args).env("PAPAYOTRON_DATA", app_dir()).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
        hide(&mut cmd);
        let out = cmd.output().map_err(|e| format!("node: {e}"))?;
        let text = String::from_utf8_lossy(&out.stdout);
        let last = text.lines().filter(|l| l.starts_with('{')).last().unwrap_or("");
        serde_json::from_str::<Value>(last).map_err(|_| {
            format!("Gemini: {}", String::from_utf8_lossy(&out.stderr).chars().take(600).collect::<String>())
        })
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
fn gemini_today() -> String {
    today_ymd()
}

// ---------------------------------------------------------------- manter o PC acordado (pausa esperando o reset)

#[cfg(windows)]
#[link(name = "kernel32")]
extern "system" {
    fn SetThreadExecutionState(flags: u32) -> u32;
}
static AWAKE: Mutex<Option<std::sync::mpsc::Sender<()>>> = Mutex::new(None);
/// Liga/desliga o "não suspender" do Windows. Usado enquanto há uma pausa esperando o reset do limite,
/// para a retomada automática acontecer. A tela pode apagar normalmente.
#[tauri::command]
fn keep_awake(on: bool) {
    let mut g = AWAKE.lock().unwrap();
    if on && g.is_none() {
        let (tx, rx) = std::sync::mpsc::channel::<()>();
        std::thread::spawn(move || {
            #[cfg(windows)]
            unsafe {
                SetThreadExecutionState(0x8000_0000 | 0x0000_0001); // ES_CONTINUOUS | ES_SYSTEM_REQUIRED
            }
            let _ = rx.recv(); // espera o sinal (ou o app fechar)
            #[cfg(windows)]
            unsafe {
                SetThreadExecutionState(0x8000_0000);
            }
        });
        *g = Some(tx);
    } else if !on {
        if let Some(tx) = g.take() {
            let _ = tx.send(());
        }
    }
}

// ---------------------------------------------------------------- app

// ---------------------------------------------------------------- skill game-protocol-papayotron (vai junto com o app)
// O app instala em ~/.claude/skills/game-protocol-papayotron uma versão do game-protocol com a seção do Papayotron
// (modelos por papel, ferramentas do usuário). Fonte: o game-protocol sincronizado do usuário, se existir (fica
// sempre igual ao normal), senão a cópia embutida na compilação (para quem recebe o app sem a skill).
const GP_EXTRA: &str = include_str!("../../docs/game-protocol-papayotron.md");
/// Kit de skills do app (pasta skills/ do repositório): caminho "skill/arquivo" e conteúdo.
const KIT_FILES: [(&str, &str); 72] = [
    ("arte-de-mundos-jogos/SKILL.md", include_str!("../../skills/arte-de-mundos-jogos/SKILL.md")),
    ("arte-de-mundos-jogos/references/mapas-ambientes.md", include_str!("../../skills/arte-de-mundos-jogos/references/mapas-ambientes.md")),
    ("arte-de-mundos-jogos/references/menus-ui.md", include_str!("../../skills/arte-de-mundos-jogos/references/menus-ui.md")),
    ("arte-de-mundos-jogos/references/modelos-materiais.md", include_str!("../../skills/arte-de-mundos-jogos/references/modelos-materiais.md")),
    ("arte-de-mundos-jogos/scripts/qa_board.py", include_str!("../../skills/arte-de-mundos-jogos/scripts/qa_board.py")),
    ("direcao-criativa-jogos/SKILL.md", include_str!("../../skills/direcao-criativa-jogos/SKILL.md")),
    ("direcao-criativa-jogos/references/aplicar-skills.md", include_str!("../../skills/direcao-criativa-jogos/references/aplicar-skills.md")),
    ("direcao-criativa-jogos/references/contrato.md", include_str!("../../skills/direcao-criativa-jogos/references/contrato.md")),
    ("direcao-criativa-jogos/references/decisoes.md", include_str!("../../skills/direcao-criativa-jogos/references/decisoes.md")),
    ("direcao-criativa-jogos/references/registro-exemplo.json", include_str!("../../skills/direcao-criativa-jogos/references/registro-exemplo.json")),
    ("direcao-criativa-jogos/scripts/creative_gate.py", include_str!("../../skills/direcao-criativa-jogos/scripts/creative_gate.py")),
    ("game-feel-jogos/SKILL.md", include_str!("../../skills/game-feel-jogos/SKILL.md")),
    ("game-feel-jogos/references/animacoes.md", include_str!("../../skills/game-feel-jogos/references/animacoes.md")),
    ("game-feel-jogos/references/combate-movimento.md", include_str!("../../skills/game-feel-jogos/references/combate-movimento.md")),
    ("game-feel-jogos/references/efeitos-timing.md", include_str!("../../skills/game-feel-jogos/references/efeitos-timing.md")),
    ("game-feel-jogos/references/gameplay-qa.md", include_str!("../../skills/game-feel-jogos/references/gameplay-qa.md")),
    ("game-feel-jogos/scripts/frame_strip.py", include_str!("../../skills/game-feel-jogos/scripts/frame_strip.py")),
    ("game-feel-jogos/scripts/timeline_check.py", include_str!("../../skills/game-feel-jogos/scripts/timeline_check.py")),
    ("level-design-jogos/SKILL.md", include_str!("../../skills/level-design-jogos/SKILL.md")),
    ("level-design-jogos/references/contract.md", include_str!("../../skills/level-design-jogos/references/contract.md")),
    ("level-design-jogos/references/example.json", include_str!("../../skills/level-design-jogos/references/example.json")),
    ("level-design-jogos/scripts/level_gate.py", include_str!("../../skills/level-design-jogos/scripts/level_gate.py")),
    ("animacao-a-partir-de-video/SKILL.md", include_str!("../../skills/animacao-a-partir-de-video/SKILL.md")),
    ("assets-e-cenas-3d/SKILL.md", include_str!("../../skills/assets-e-cenas-3d/SKILL.md")),
    ("assets-e-cenas-3d/references/fachada-modular.md", include_str!("../../skills/assets-e-cenas-3d/references/fachada-modular.md")),
    ("assets-e-cenas-3d/references/luz-vfx-fisica.md", include_str!("../../skills/assets-e-cenas-3d/references/luz-vfx-fisica.md")),
    ("assets-e-cenas-3d/references/props-em-lote.md", include_str!("../../skills/assets-e-cenas-3d/references/props-em-lote.md")),
    ("assets-e-cenas-3d/scripts/dirt_mask.py", include_str!("../../skills/assets-e-cenas-3d/scripts/dirt_mask.py")),
    ("assets-e-cenas-3d/scripts/seamless.py", include_str!("../../skills/assets-e-cenas-3d/scripts/seamless.py")),
    ("blender-para-jogos/SKILL.md", include_str!("../../skills/blender-para-jogos/SKILL.md")),
    ("brief-de-rodada/SKILL.md", include_str!("../../skills/brief-de-rodada/SKILL.md")),
    ("brief-de-rodada/references/contestador.md", include_str!("../../skills/brief-de-rodada/references/contestador.md")),
    ("brief-de-rodada/references/exemplos.md", include_str!("../../skills/brief-de-rodada/references/exemplos.md")),
    ("brief-de-rodada/references/molde-brief.md", include_str!("../../skills/brief-de-rodada/references/molde-brief.md")),
    ("brief-de-rodada/references/molde-revisao.md", include_str!("../../skills/brief-de-rodada/references/molde-revisao.md")),
    ("cartoony-rendering/SKILL.md", include_str!("../../skills/cartoony-rendering/SKILL.md")),
    ("cartoony-rendering/references/medicoes.md", include_str!("../../skills/cartoony-rendering/references/medicoes.md")),
    ("criacao-de-modelos-detalhados/SKILL.md", include_str!("../../skills/criacao-de-modelos-detalhados/SKILL.md")),
    ("criar-jogo/SKILL.md", include_str!("../../skills/criar-jogo/SKILL.md")),
    ("criar-jogo/references/criar-ferramentas.md", include_str!("../../skills/criar-jogo/references/criar-ferramentas.md")),
    ("criar-jogo/references/editor-de-mapas.md", include_str!("../../skills/criar-jogo/references/editor-de-mapas.md")),
    ("criar-jogo/references/visualizador-3d.md", include_str!("../../skills/criar-jogo/references/visualizador-3d.md")),
    ("desenvolvedor-de-ideias-de-jogo/SKILL.md", include_str!("../../skills/desenvolvedor-de-ideias-de-jogo/SKILL.md")),
    ("desenvolvedor-de-ideias-de-jogo/references/prompt-template.md", include_str!("../../skills/desenvolvedor-de-ideias-de-jogo/references/prompt-template.md")),
    ("devilmaycry-like/SKILL.md", include_str!("../../skills/devilmaycry-like/SKILL.md")),
    ("devilmaycry-like/references/provas.md", include_str!("../../skills/devilmaycry-like/references/provas.md")),
    ("game-protocol/SKILL.md", include_str!("../../skills/game-protocol/SKILL.md")),
    ("game-protocol/references/assets-3d.md", include_str!("../../skills/game-protocol/references/assets-3d.md")),
    ("game-protocol/references/complexity.md", include_str!("../../skills/game-protocol/references/complexity.md")),
    ("game-protocol/references/configuracao-de-ferramentas.md", include_str!("../../skills/game-protocol/references/configuracao-de-ferramentas.md")),
    ("game-protocol/references/encerramento-sessao.md", include_str!("../../skills/game-protocol/references/encerramento-sessao.md")),
    ("game-protocol/references/evolution-shots.md", include_str!("../../skills/game-protocol/references/evolution-shots.md")),
    ("game-protocol/references/expansion.md", include_str!("../../skills/game-protocol/references/expansion.md")),
    ("game-protocol/references/inicio-de-rodada.md", include_str!("../../skills/game-protocol/references/inicio-de-rodada.md")),
    ("game-protocol/references/levels.md", include_str!("../../skills/game-protocol/references/levels.md")),
    ("game-protocol/references/moodboard-e-zona.md", include_str!("../../skills/game-protocol/references/moodboard-e-zona.md")),
    ("game-protocol/references/niveis-e-papeis.md", include_str!("../../skills/game-protocol/references/niveis-e-papeis.md")),
    ("game-protocol/references/niveis-master-studio.md", include_str!("../../skills/game-protocol/references/niveis-master-studio.md")),
    ("game-protocol/references/passe-assets-cena.md", include_str!("../../skills/game-protocol/references/passe-assets-cena.md")),
    ("game-protocol/references/polish.md", include_str!("../../skills/game-protocol/references/polish.md")),
    ("game-protocol/references/principios.md", include_str!("../../skills/game-protocol/references/principios.md")),
    ("game-protocol/references/quality-gates.md", include_str!("../../skills/game-protocol/references/quality-gates.md")),
    ("game-protocol/references/relatorio-pdf.md", include_str!("../../skills/game-protocol/references/relatorio-pdf.md")),
    ("game-protocol/references/skills-routing.md", include_str!("../../skills/game-protocol/references/skills-routing.md")),
    ("game-protocol/references/sons.md", include_str!("../../skills/game-protocol/references/sons.md")),
    ("gerando-assets-de-jogo/SKILL.md", include_str!("../../skills/gerando-assets-de-jogo/SKILL.md")),
    ("gerando-assets-papayotron/SKILL.md", include_str!("../../skills/gerando-assets-papayotron/SKILL.md")),
    ("novelai/SKILL.md", include_str!("../../skills/novelai/SKILL.md")),
    ("openrouter/SKILL.md", include_str!("../../skills/openrouter/SKILL.md")),
    ("revisoes-de-estudio/SKILL.md", include_str!("../../skills/revisoes-de-estudio/SKILL.md")),
    ("vfx-a-partir-de-video/SKILL.md", include_str!("../../skills/vfx-a-partir-de-video/SKILL.md")),
    ("sprites-2d-de-video/SKILL.md", include_str!("../../skills/sprites-2d-de-video/SKILL.md"))
];
const KIT_MARK: &str = ".papayotron-kit";
const GP_PREFIXO: &str = "Versão do Papayotron do game-protocol, para usar dentro do app Papayotron (também quando outra skill mandar usar o game-protocol) - o mesmo protocolo, com ferramentas, orçamento e modelos por papel definidos no app. ";
fn gp_transform(skill: &str) -> String {
    let mut out = String::new();
    let mut inserted = false;
    let mut in_front = false;
    for (i, line) in skill.lines().enumerate() {
        if i == 0 && line.trim() == "---" { in_front = true; out.push_str(line); out.push('\n'); continue; }
        if in_front && line.trim() == "---" { in_front = false; out.push_str(line); out.push('\n'); continue; }
        if in_front && line.starts_with("name:") { out.push_str("name: \"game-protocol-papayotron\"\n"); continue; }
        if in_front && line.starts_with("description: \"") {
            out.push_str("description: \"");
            out.push_str(GP_PREFIXO);
            out.push_str(&line["description: \"".len()..]);
            out.push('\n');
            continue;
        }
        // Descrição sem aspas (como no kit): mantém sem aspas; o prefixo não tem ": " para não quebrar o YAML.
        if in_front && line.starts_with("description:") {
            out.push_str("description: ");
            out.push_str(GP_PREFIXO);
            out.push_str(line["description:".len()..].trim_start());
            out.push('\n');
            continue;
        }
        out.push_str(line);
        out.push('\n');
        if !inserted && !in_front && line.starts_with("# ") {
            out.push('\n');
            out.push_str(GP_EXTRA);
            out.push('\n');
            inserted = true;
        }
    }
    if !inserted { out.push('\n'); out.push_str(GP_EXTRA); }
    out
}
fn skills_home() -> PathBuf { user_home().join(".claude").join("skills") }
/// Nomes de skills que o usuário já tem sincronizadas com o claude.ai (~/.claude/skills/synced/<conta>/<skill>).
fn synced_names() -> std::collections::HashSet<String> {
    let mut set = std::collections::HashSet::new();
    if let Ok(rd) = fs::read_dir(skills_home().join("synced")) {
        for acc in rd.flatten() {
            if let Ok(rd2) = fs::read_dir(acc.path()) { for e in rd2.flatten() { set.insert(e.file_name().to_string_lossy().to_string()); } }
        }
    }
    set
}
fn write_if_changed(path: &Path, t: &str) -> Result<(), String> {
    if let Some(d) = path.parent() { fs::create_dir_all(d).map_err(|e| e.to_string())?; }
    if fs::read_to_string(path).map(|o| o != t).unwrap_or(true) { fs::write(path, t).map_err(|e| e.to_string())?; }
    Ok(())
}
/// Instala o kit em ~/.claude/skills. Nunca mexe numa skill do usuário: pula a pasta que já existe sem a marca
/// do app e o nome que ele já tem sincronizado. A game-protocol-papayotron é do app e é sempre atualizada.
fn gp_install() -> Result<String, String> {
    let home = skills_home();
    let synced = synced_names();
    let (mut inst, mut pul) = (vec![], vec![]);
    let mut nomes: Vec<&str> = KIT_FILES.iter().map(|(r, _)| r.split('/').next().unwrap()).collect();
    nomes.dedup();
    for nome in nomes {
        let dest = home.join(nome);
        if (dest.exists() && !dest.join(KIT_MARK).exists()) || synced.contains(nome) { pul.push(nome); continue; }
        for (rel, txt) in KIT_FILES.iter().filter(|(r, _)| r.split('/').next() == Some(nome)) {
            write_if_changed(&home.join(rel), txt)?;
        }
        write_if_changed(&dest.join(KIT_MARK), "Instalada pelo Papayotron. Apague este arquivo para o app não atualizar mais esta skill.\n")?;
        inst.push(nome);
    }
    let gp = home.join("game-protocol-papayotron");
    for (rel, txt) in KIT_FILES.iter().filter(|(r, _)| r.starts_with("game-protocol/")) {
        let sub = &rel["game-protocol/".len()..];
        let t = if sub == "SKILL.md" { gp_transform(txt) } else { txt.to_string() };
        write_if_changed(&gp.join(sub), &t)?;
    }
    write_if_changed(&gp.join(KIT_MARK), "Gerada pelo Papayotron a cada abertura.\n")?;
    Ok(format!("{} instaladas ou atualizadas, {} já eram suas", inst.len(), pul.len()))
}
#[tauri::command]
fn skill_status() -> Value {
    let home = skills_home();
    let synced = synced_names();
    let mut nomes: Vec<&str> = KIT_FILES.iter().map(|(r, _)| r.split('/').next().unwrap()).collect();
    nomes.dedup();
    let kit: Vec<Value> = nomes.iter().map(|n| {
        let d = home.join(n);
        let estado = if d.join(KIT_MARK).exists() { "app" } else if d.exists() || synced.contains(*n) { "sua" } else { "faltando" };
        json!({ "nome": n, "estado": estado })
    }).collect();
    let p = home.join("game-protocol-papayotron").join("SKILL.md");
    json!({ "instalada": p.exists(), "caminho": p.to_string_lossy(), "kit": kit })
}
#[tauri::command]
fn skill_reinstall() -> Result<String, String> { gp_install() }

// ---------------------------------------------------------------- ferramentas e agentes
#[tauri::command]
fn app_data_dir() -> String { app_dir().to_string_lossy().to_string() }
#[tauri::command]
fn detect_tools() -> Value {
    let s = get_settings();
    let w = |n: &str| hide(Command::new("where").arg(n)).output().map(|o| o.status.success()).unwrap_or(false);
    let up = PathBuf::from(std::env::var("USERPROFILE").unwrap_or_default());
    let appd = PathBuf::from(std::env::var("APPDATA").unwrap_or_default());
    let la = PathBuf::from(std::env::var("LOCALAPPDATA").unwrap_or_default());
    let pf = PathBuf::from("C:\\Program Files");
    let agy = w("agy") || fs::read_dir(la.join("Microsoft").join("WinGet").join("Packages")).map(|rd| rd.flatten().any(|e| e.file_name().to_string_lossy().starts_with("Google.AntigravityCLI"))).unwrap_or(false);
    json!({
        "claude": w("claude"),
        "agy": agy,
        "codex": appd.join("npm").join("node_modules").join("@openai").join("codex").exists() || w("codex"),
        "opencode": appd.join("ai.opencode.desktop").join("cli").exists() || w("opencode"),
        "tripo": w("tripo"),
        "meshy": up.join(".config").join("meshy").exists(),
        "blender": pf.join("Blender Foundation").exists() || w("blender"),
        "godot": w("godot") || up.join("Godot").exists() || pf.join("Godot").exists(),
        "ffmpeg": w("ffmpeg"),
        "gemx": gemx_installed(&s).is_some(),
        "sogni": !sogni_key(&s).is_empty(),
        "novelai": !novelai_key(&s).is_empty(),
        "openrouter": std::env::var("OPENROUTER_API_KEY").map(|v| !v.trim().is_empty()).unwrap_or(false),
    })
}
const AGENTES_SIDECAR: &str = include_str!("../../sidecar/agentes.cjs");
fn agentes_script() -> Result<PathBuf, String> {
    let p = app_dir().join("agentes.cjs");
    if fs::read_to_string(&p).map(|t| t != AGENTES_SIDECAR).unwrap_or(true) { fs::write(&p, AGENTES_SIDECAR).map_err(|e| e.to_string())?; }
    Ok(p)
}
#[tauri::command]
async fn agentes(args: Vec<String>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let script = agentes_script()?;
        let mut cmd = Command::new("node");
        cmd.arg(&script).args(&args).env("PAPAYOTRON_DATA", app_dir()).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
        hide(&mut cmd);
        let out = cmd.output().map_err(|e| format!("node: {e}"))?;
        let text = String::from_utf8_lossy(&out.stdout);
        let last = text.lines().filter(|l| l.starts_with('{')).last().unwrap_or("");
        serde_json::from_str::<Value>(last).map_err(|_| format!("Agentes: {}", String::from_utf8_lossy(&out.stderr).chars().take(400).collect::<String>()))
    }).await.map_err(|e| e.to_string())?
}

const CHAT_PONTE: &str = include_str!("../../sidecar/chat-ponte.cjs");
const LIMITE_SIDECAR: &str = include_str!("../../sidecar/limite-agentes.cjs");
/// Arquivo de settings com os hooks do limite de agentes (passado ao claude com --settings).
fn limite_settings() -> Result<PathBuf, String> {
    let script = app_dir().join("limite-agentes.cjs");
    if fs::read_to_string(&script).map(|t| t != LIMITE_SIDECAR).unwrap_or(true) { fs::write(&script, LIMITE_SIDECAR).map_err(|e| e.to_string())?; }
    let sc = script.to_string_lossy().replace('\\', "/");
    let hook = |op: &str| json!([{ "hooks": [{ "type": "command", "command": format!("node \"{sc}\" {op}"), "timeout": 15 }] }]);
    let mut pre = hook("pre");
    pre[0]["matcher"] = json!("Agent|Task");
    let v = json!({ "hooks": { "PreToolUse": pre, "SubagentStart": hook("start"), "SubagentStop": hook("stop") } });
    let f = app_dir().join("limite-settings.json");
    fs::write(&f, serde_json::to_string_pretty(&v).unwrap()).map_err(|e| e.to_string())?;
    Ok(f)
}
/// Texto dos limites por IA para o prompt de sistema (vale mais que as contagens do protocolo).
fn limites_texto(s: &Settings) -> String {
    let nomes = [("claude", "Claude (subagentes e ponte)", 4), ("agy", "Antigravity (ponte de agentes + delegações do Gemini)", 2), ("codex", "ChatGPT/Codex", 2), ("opencode", "OpenCode", 2)];
    let mut linhas = vec![];
    for (id, nome, padrao) in nomes {
        let l = &s.limites_agentes[id];
        let num = |v: &Value| -> Option<i64> { match v { Value::Number(n) => n.as_i64(), Value::String(t) if !t.trim().is_empty() => t.trim().parse().ok(), _ => None } };
        let max = num(&l["max"]).unwrap_or(if id == "agy" { s.gemini_max.parse().unwrap_or(padrao) } else { padrao });
        let min = num(&l["min"]).unwrap_or(0);
        let u = &s.limites_uso[id];
        let (cinco, semana) = (num(&u["cinco"]).unwrap_or(0), num(&u["semana"]).unwrap_or(0));
        let mut t = format!("- **{nome}:** {}", if max > 0 { format!("no máximo {max} ao mesmo tempo") } else { "sem limite de quantidade".into() });
        if min > 0 { t.push_str(&format!("; use pelo menos {min} quando a rodada tiver trabalho que dê para dividir")); }
        if cinco > 0 || semana > 0 {
            let mut r = vec![];
            if cinco > 0 { r.push(format!("{cinco}% do limite de 5 h")); }
            if semana > 0 { r.push(format!("{semana}% do semanal")); }
            t.push_str(&format!("; reserva: pare de usar esta conta ao chegar em {}", r.join(" ou ")));
        }
        linhas.push(t);
    }
    format!("\n\n## Limites de agentes por IA (definidos pelo usuário no Papayotron)\nValem mais que as contagens de agentes do protocolo e das skills. Acima do máximo, o app recusa o subagente Claude e a ponte põe a tarefa na fila; com a reserva atingida, a ponte não roda. Não tente contornar: planeje as ondas de agentes dentro destes números. Para ver o uso de cada conta antes de delegar: `node \"$PAPAYOTRON_AGENTES\" uso`.\n{}\n", linhas.join("\n"))
}

// ---------------------------------------------------------------- NovelAI (imagem V5)
const NOVELAI_SIDECAR: &str = include_str!("../../sidecar/novelai.cjs");
fn sogni_key(s: &Settings) -> String {
    let k = s.sogni_key.trim().to_string();
    if !k.is_empty() { k } else { std::env::var("SOGNI_API_KEY").unwrap_or_default().trim().to_string() }
}
/// Instala o SDK do Sogni na pasta do app (npm, escondido). Devolve a versão instalada.
#[tauri::command]
async fn sogni_install() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let dir = app_dir().join("sogni");
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let mut cmd = Command::new("cmd");
        cmd.args(["/c", "npm", "install", "@sogni-ai/sogni-client", "--prefix"]).arg(&dir).args(["--no-audit", "--no-fund"])
            .stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
        hide(&mut cmd);
        let out = cmd.output().map_err(|e| format!("npm: {e} (instale o Node.js)"))?;
        if !out.status.success() {
            return Err(format!("npm falhou: {}", String::from_utf8_lossy(&out.stderr).chars().take(500).collect::<String>()));
        }
        let v: Value = serde_json::from_str(&fs::read_to_string(sogni_sdk_local().join("package.json")).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
        Ok(v["version"].as_str().unwrap_or("?").to_string())
    }).await.map_err(|e| e.to_string())?
}
fn novelai_key(s: &Settings) -> String {
    let k = s.novelai_key.trim().to_string();
    if !k.is_empty() { k } else { std::env::var("NOVELAI_API_KEY").unwrap_or_default().trim().to_string() }
}
#[tauri::command]
async fn novelai(request: Value) -> Result<Value, String> {
    let key = novelai_key(&get_settings());
    tauri::async_runtime::spawn_blocking(move || {
        let script = app_dir().join("novelai.cjs");
        fs::write(&script, NOVELAI_SIDECAR).map_err(|e| e.to_string())?;
        let mut cmd = Command::new("node");
        cmd.arg(&script).env("NOVELAI_API_KEY", key).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
        hide(&mut cmd);
        let mut child = cmd.spawn().map_err(|e| format!("node: {e}"))?;
        child.stdin.take().unwrap().write_all(request.to_string().as_bytes()).map_err(|e| e.to_string())?;
        let out = child.wait_with_output().map_err(|e| e.to_string())?;
        let text = String::from_utf8_lossy(&out.stdout);
        let last = text.lines().filter(|l| l.starts_with('{')).last().unwrap_or("");
        serde_json::from_str::<Value>(last).map_err(|_| format!("NovelAI falhou: {}", String::from_utf8_lossy(&out.stderr).chars().take(400).collect::<String>()))
    }).await.map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- galeria de prints por rodada
/// Copia um print mostrado no chat para .papayotron/galeria/<rodada>/ sem duplicar:
/// mesmo nome e mesmo tamanho = já está lá; mesmo nome e tamanho diferente = versão nova (sufixo com a hora do arquivo).
#[tauri::command]
fn gallery_add(project: String, round: String, src: String) -> Result<Value, String> {
    let srcp = PathBuf::from(&src);
    let md = fs::metadata(&srcp).map_err(|e| format!("{src}: {e}"))?;
    let dir = Path::new(&project).join(".papayotron").join("galeria").join(if round.is_empty() { "sem-rodada" } else { &round });
    // "novo" vale para o crítico: um print ainda não visto (caminho + tamanho + data), mesmo que a IA já o tenha salvo na galeria.
    let vistos = Path::new(&project).join(".papayotron").join("galeria").join(".vistos.txt");
    let visto = |p: &Path| -> bool {
        let Ok(m) = fs::metadata(p) else { return false };
        let t = m.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_secs()).unwrap_or(0);
        let key = format!("{}|{}|{}", p.to_string_lossy().to_lowercase(), m.len(), t);
        let lista = fs::read_to_string(&vistos).unwrap_or_default();
        if lista.lines().any(|l| l == key) { return true; }
        if let Some(d) = vistos.parent() { let _ = fs::create_dir_all(d); }
        let _ = fs::OpenOptions::new().create(true).append(true).open(&vistos).and_then(|mut f| writeln!(f, "{key}"));
        false
    };
    if srcp.starts_with(Path::new(&project).join(".papayotron").join("galeria")) {
        return Ok(json!({ "path": src, "novo": !visto(&srcp) }));
    }
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let name = srcp.file_name().ok_or("sem nome")?.to_string_lossy().to_string();
    let stem = srcp.file_stem().map(|x| x.to_string_lossy().to_string()).unwrap_or_default();
    let ext = srcp.extension().map(|x| x.to_string_lossy().to_string()).unwrap_or_default();
    let secs = md.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_secs()).unwrap_or(0);
    let same = |p: &Path| fs::metadata(p).map(|m| m.len() == md.len()).unwrap_or(false);
    let mut dest = dir.join(&name);
    if dest.exists() {
        if same(&dest) { return Ok(json!({ "path": dest.to_string_lossy(), "novo": !visto(&srcp) })); }
        dest = dir.join(format!("{stem}-{secs}.{ext}"));
        if dest.exists() { return Ok(json!({ "path": dest.to_string_lossy(), "novo": !visto(&srcp) })); }
    }
    fs::copy(&srcp, &dest).map_err(|e| e.to_string())?;
    Ok(json!({ "path": dest.to_string_lossy(), "novo": !visto(&srcp) }))
}

// ---------------------------------------------------------------- geradores 3D por CLI (Meshy, Tripo)
const GEN3D_SIDECAR: &str = include_str!("../../sidecar/gen3d.cjs");
#[tauri::command]
async fn gen3d(request: Value) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let script = app_dir().join("gen3d.cjs");
        fs::write(&script, GEN3D_SIDECAR).map_err(|e| e.to_string())?;
        let mut cmd = Command::new("node");
        cmd.arg(&script).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
        hide(&mut cmd);
        let mut child = cmd.spawn().map_err(|e| format!("node: {e}"))?;
        child.stdin.take().unwrap().write_all(request.to_string().as_bytes()).map_err(|e| e.to_string())?;
        let out = child.wait_with_output().map_err(|e| e.to_string())?;
        let text = String::from_utf8_lossy(&out.stdout);
        let last = text.lines().filter(|l| l.starts_with('{')).last().unwrap_or("");
        serde_json::from_str::<Value>(last).map_err(|_| format!("Gerador 3D falhou: {}", String::from_utf8_lossy(&out.stderr).chars().take(600).collect::<String>()))
    }).await.map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- Claude de uma vez só (crítico visual)
/// Roda `claude -p` sem sessão, só com leitura, e devolve o texto final. Usa a cota do Claude do usuário.
#[tauri::command]
async fn claude_oneshot(cwd: String, model: String, prompt: String, tools: Option<Vec<String>>) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        // Ferramentas liberadas: só leitura por padrão (crítico); o Tripo pelo MCP libera o servidor tripo e o curl.
        let tools = tools.filter(|t| !t.is_empty()).unwrap_or_else(|| vec!["Read".into(), "Glob".into()]);
        let mut cmd = Command::new("claude");
        cmd.args(["-p", "--output-format", "json", "--model", &model, "--permission-mode", "default", "--no-session-persistence", "--allowedTools"]).args(&tools)
            .current_dir(&cwd).env("PAPAYOTRON_CRITICO", "1").stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
        hide(&mut cmd);
        let mut child = cmd.spawn().map_err(|e| format!("claude: {e}"))?;
        child.stdin.take().unwrap().write_all(prompt.as_bytes()).map_err(|e| e.to_string())?;
        let out = child.wait_with_output().map_err(|e| e.to_string())?;
        let v: Value = serde_json::from_slice(&out.stdout).map_err(|_| format!("Claude: {}", String::from_utf8_lossy(&out.stderr).chars().take(400).collect::<String>()))?;
        if v["is_error"].as_bool().unwrap_or(false) {
            return Err(format!("Claude: {}", v["result"].as_str().unwrap_or("erro")));
        }
        Ok(v["result"].as_str().unwrap_or("").to_string())
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn copy_file(from: String, to: String) -> Result<(), String> {
    if let Some(p) = Path::new(&to).parent() { fs::create_dir_all(p).map_err(|e| e.to_string())?; }
    fs::copy(&from, &to).map(|_| ()).map_err(|e| e.to_string())
}

// ---------------------------------------------------------------- inventário de assets do jogo
fn asset_kind(ext: &str) -> Option<&'static str> {
    Some(match ext {
        "glb" | "gltf" | "fbx" | "obj" | "blend" | "dae" | "vox" => "modelo",
        "png" | "jpg" | "jpeg" | "webp" | "tga" | "exr" | "hdr" | "bmp" | "dds" | "ktx" | "svg" => "textura",
        "wav" | "ogg" | "mp3" | "flac" | "opus" => "audio",
        "mp4" | "webm" | "ogv" | "mov" => "video",
        "ttf" | "otf" | "woff" | "woff2" | "fnt" => "fonte",
        "anim" | "res" => "animacao",
        _ => return None,
    })
}
#[tauri::command]
async fn assets_scan(project: String) -> Vec<Value> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = PathBuf::from(&project);
        // Pastas do app (galeria, prints de relatório, Intel) não são assets do jogo; modelos/ é o espelho do visualizador.
        // kanban/intel/lore e build/export só na raiz; .godot, .git etc. em qualquer nível.
        let skip = [".godot", ".git", ".papayotron", "node_modules", "__pycache__", ".import"];
        let mut out = vec![];
        const ROOT_ONLY: &[&str] = &["build", "builds", "export", "exports", "kanban", "intel", "lore"];
        fn walk(base: &Path, p: &Path, skip: &[&str], out: &mut Vec<Value>) {
            let Ok(rd) = fs::read_dir(p) else { return };
            for e in rd.flatten() {
                let Ok(ft) = e.file_type() else { continue };
                if ft.is_symlink() { continue; }
                let path = e.path();
                if ft.is_dir() {
                    let n = e.file_name().to_string_lossy().to_lowercase();
                    if skip.contains(&n.as_str()) || (p == base && ROOT_ONLY.contains(&n.as_str())) { continue; }
                    walk(base, &path, skip, out);
                    continue;
                }
                let ext = path.extension().map(|x| x.to_string_lossy().to_lowercase()).unwrap_or_default();
                let Some(kind) = asset_kind(&ext) else { continue };
                // .res só conta como animação se estiver numa pasta de animações
                let rel = path.strip_prefix(base).map(|r| r.to_string_lossy().replace('\\', "/")).unwrap_or_default();
                if ext == "res" && !rel.to_lowercase().contains("anim") { continue; }
                let md = e.metadata().ok();
                out.push(json!({
                    "path": path.to_string_lossy(), "rel": rel, "kind": kind, "ext": ext,
                    "size": md.as_ref().map(|m| m.len()).unwrap_or(0),
                    "mtime": md.and_then(|m| m.modified().ok()).and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_secs()).unwrap_or(0),
                }));
            }
        }
        walk(&root, &root, &skip, &mut out);
        out
    }).await.unwrap_or_default()
}

// ---------------------------------------------------------------- histórico (git separado em .papayotron/historico.git)
// O git do próprio projeto (se houver) nunca é tocado: o histórico usa outro git-dir e outra lista de exclusões.
const HIST_TEXT_EXT: &[&str] = &["gd", "gdshader", "gdshaderinc", "shader", "tscn", "tres", "godot", "cfg", "json", "md", "txt", "cs", "js", "mjs", "cjs", "ts",
    "py", "html", "css", "csv", "yaml", "yml", "toml", "xml", "ini", "import", "gdextension", "glsl", "hlsl", "lua", "rs", "c", "cpp", "h", "hpp", "bat", "ps1", "sh"];
const HIST_SKIP_DIRS: &[&str] = &[".godot", ".git", ".papayotron", "node_modules", ".import", "__pycache__"];
/// Pastas de saída de build: só contam na raiz do projeto (uma pasta "build" dentro de assets é conteúdo do jogo).
const ROOT_SKIP_DIRS: &[&str] = &["build", "builds", "export", "exports"];
fn hist_dir(project: &str) -> PathBuf {
    Path::new(project).join(".papayotron").join("historico.git")
}
fn hist_cfg(project: &str) -> Value {
    fs::read_to_string(Path::new(project).join(".papayotron").join("historico.json")).ok()
        .and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(json!({}))
}
fn git_cmd(project: &str, index: Option<&Path>) -> Command {
    let mut c = Command::new("git");
    c.args(["-c", "safe.directory=*", "-c", "core.autocrlf=false", "-c", "core.longpaths=true", "-c", "core.quotepath=false",
        "-c", "user.name=Papayotron", "-c", "user.email=historico@papayotron.local", "-c", "gc.auto=0"])
        .env("GIT_DIR", hist_dir(project)).env("GIT_WORK_TREE", project).current_dir(project);
    if let Some(i) = index {
        c.env("GIT_INDEX_FILE", i);
    }
    hide(&mut c);
    c
}
fn git_run(project: &str, index: Option<&Path>, args: &[&str]) -> Result<String, String> {
    let out = git_cmd(project, index).args(args).output().map_err(|e| format!("git não encontrado: {e}"))?;
    if !out.status.success() {
        return Err(format!("git {}: {}", args.first().unwrap_or(&""), String::from_utf8_lossy(&out.stderr).trim()));
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}
fn hist_text_file(p: &Path) -> bool {
    p.extension().map(|e| HIST_TEXT_EXT.contains(&e.to_string_lossy().to_lowercase().as_str())).unwrap_or(false)
}
/// Arquivos candidatos do histórico (sem as pastas puladas). Devolve (relativo, tamanho).
fn hist_walk(root: &Path) -> Vec<(String, u64)> {
    let mut out = vec![];
    fn walk(base: &Path, p: &Path, out: &mut Vec<(String, u64)>) {
        let Ok(rd) = fs::read_dir(p) else { return };
        for e in rd.flatten() {
            let Ok(ft) = e.file_type() else { continue };
            if ft.is_symlink() { continue; }
            let path = e.path();
            if ft.is_dir() {
                let n = e.file_name().to_string_lossy().to_lowercase();
                if HIST_SKIP_DIRS.contains(&n.as_str()) || (p == base && ROOT_SKIP_DIRS.contains(&n.as_str())) { continue; }
                walk(base, &path, out);
            } else {
                let rel = path.strip_prefix(base).map(|r| r.to_string_lossy().replace('\\', "/")).unwrap_or_default();
                out.push((rel, e.metadata().map(|m| m.len()).unwrap_or(0)));
            }
        }
    }
    walk(root, root, &mut out);
    out
}
fn hist_escape(rel: &str) -> String {
    let mut o = String::from("/");
    for ch in rel.chars() {
        if matches!(ch, '[' | ']' | '*' | '?' | '\\' | '!' | '#') { o.push('\\'); }
        o.push(ch);
    }
    o
}
/// Monta info/exclude conforme o modo: "texto" (só código e texto) ou um limite em MB por arquivo.
fn hist_write_exclude(project: &str, modo: &str) -> Result<(), String> {
    let mut ex = String::from("# gerado pelo Papayotron a cada foto\n");
    if modo == "texto" {
        ex.push_str("*\n!*/\n");
        for e in HIST_TEXT_EXT { ex.push_str(&format!("!*.{e}\n")); }
    }
    for d in HIST_SKIP_DIRS { ex.push_str(&format!("{d}/\n")); }
    for d in ROOT_SKIP_DIRS { ex.push_str(&format!("/{d}/\n")); }
    ex.push_str("*.blend1\n*.tmp\n*.log\n");
    if modo != "texto" {
        let lim: u64 = modo.parse::<u64>().unwrap_or(5) * 1_000_000;
        for (rel, sz) in hist_walk(Path::new(project)) {
            if sz > lim { ex.push_str(&hist_escape(&rel)); ex.push('\n'); }
        }
    }
    let info = hist_dir(project).join("info");
    fs::create_dir_all(&info).map_err(|e| e.to_string())?;
    fs::write(info.join("exclude"), ex).map_err(|e| e.to_string())
}
#[tauri::command]
async fn hist_estimate(project: String) -> Value {
    tauri::async_runtime::spawn_blocking(move || {
        let files = hist_walk(Path::new(&project));
        let sum = |f: &dyn Fn(&(String, u64)) -> bool| {
            let v: Vec<_> = files.iter().filter(|x| f(x)).collect();
            json!({ "files": v.len(), "bytes": v.iter().map(|x| x.1).sum::<u64>() })
        };
        json!({
            "total": sum(&|_| true),
            "texto": sum(&|x| hist_text_file(Path::new(&x.0))),
            "5": sum(&|x| x.1 <= 5_000_000),
            "20": sum(&|x| x.1 <= 20_000_000),
        })
    }).await.unwrap_or(json!({}))
}
fn hist_snapshot_sync(project: &str, message: &str) -> Result<Value, String> {
    let cfg = hist_cfg(project);
    let modo = cfg["modo"].as_str().unwrap_or("5").to_string();
    if !hist_dir(project).join("HEAD").exists() {
        fs::create_dir_all(hist_dir(project)).map_err(|e| e.to_string())?;
        git_run(project, None, &["init", "-q"])?;
    }
    hist_write_exclude(project, &modo)?;
    git_run(project, None, &["add", "-A"])?;
    let has_head = git_run(project, None, &["rev-parse", "--verify", "-q", "HEAD"]).is_ok();
    if has_head && git_cmd(project, None).args(["diff", "--cached", "--quiet"]).status().map(|s| s.success()).unwrap_or(false) {
        return Ok(json!({ "nochange": true }));
    }
    git_run(project, None, &["commit", "-q", "--no-verify", "-m", message])?;
    let hash = git_run(project, None, &["rev-parse", "HEAD"])?.trim().to_string();
    Ok(json!({ "hash": hash }))
}
#[tauri::command]
async fn hist_snapshot(project: String, message: String) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || hist_snapshot_sync(&project, &message)).await.map_err(|e| e.to_string())?
}
#[tauri::command]
async fn hist_log(project: String) -> Result<Vec<Value>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if !hist_dir(&project).join("HEAD").exists() { return Ok(vec![]); }
        if git_run(&project, None, &["rev-parse", "--verify", "-q", "HEAD"]).is_err() { return Ok(vec![]); }
        let out = git_run(&project, None, &["log", "-n", "300", "--no-renames", "--format=%x1e%H%x1f%at%x1f%s", "--shortstat"])?;
        let mut v = vec![];
        for rec in out.split('\u{1e}').filter(|r| !r.trim().is_empty()) {
            let mut lines = rec.lines();
            let head: Vec<&str> = lines.next().unwrap_or("").split('\u{1f}').collect();
            let stat = lines.filter(|l| !l.trim().is_empty()).collect::<Vec<_>>().join(" ");
            let num = |k: &str| stat.split(',').find(|x| x.contains(k)).and_then(|x| x.trim().split(' ').next()).and_then(|n| n.parse::<u64>().ok()).unwrap_or(0);
            v.push(json!({ "hash": head.first().unwrap_or(&""), "time": head.get(1).and_then(|t| t.parse::<u64>().ok()).unwrap_or(0),
                "msg": head.get(2).unwrap_or(&""), "files": num("file"), "ins": num("insert"), "del": num("delet") }));
        }
        Ok(v)
    }).await.map_err(|e| e.to_string())?
}
/// Índice temporário com o estado atual da pasta (para ver o que mudou desde a última foto sem gravar nada).
fn hist_tmp_index(project: &str) -> Result<PathBuf, String> {
    let tmp = hist_dir(project).join("index-papayo-tmp");
    let real = hist_dir(project).join("index");
    if real.exists() { fs::copy(&real, &tmp).map_err(|e| e.to_string())?; } else { let _ = fs::remove_file(&tmp); }
    let modo = hist_cfg(project)["modo"].as_str().unwrap_or("5").to_string();
    hist_write_exclude(project, &modo)?;
    git_run(project, Some(&tmp), &["add", "-A"])?;
    Ok(tmp)
}
#[tauri::command]
async fn hist_changes(project: String, commit: Option<String>) -> Result<Vec<Value>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (idx, base): (Option<PathBuf>, Vec<String>) = match commit.as_deref() {
            Some(c) if !c.is_empty() => (None, vec!["diff-tree".into(), "-r".into(), "--root".into(), "--no-commit-id".into(), "--no-renames".into(), c.to_string()]),
            _ => {
                if git_run(&project, None, &["rev-parse", "--verify", "-q", "HEAD"]).is_err() { return Ok(vec![]); }
                (Some(hist_tmp_index(&project)?), vec!["diff".into(), "--cached".into(), "--no-renames".into(), "HEAD".into()])
            }
        };
        let run = |extra: &str| -> Result<String, String> {
            let mut a: Vec<&str> = base.iter().map(|x| x.as_str()).collect();
            a.insert(1, extra);
            a.insert(2, "-z");
            git_run(&project, idx.as_deref(), &a)
        };
        let names = run("--name-status")?;
        let nums = run("--numstat")?;
        let mut stat: HashMap<String, (Option<u64>, Option<u64>)> = HashMap::new();
        for rec in nums.split('\0').filter(|r| !r.is_empty()) {
            let parts: Vec<&str> = rec.splitn(3, '\t').collect();
            if parts.len() == 3 { stat.insert(parts[2].to_string(), (parts[0].parse().ok(), parts[1].parse().ok())); }
        }
        let toks: Vec<&str> = names.split('\0').filter(|r| !r.is_empty()).collect();
        let mut v = vec![];
        let mut i = 0;
        while i + 1 < toks.len() {
            let (st, path) = (toks[i], toks[i + 1]);
            i += 2;
            let (a, d) = stat.get(path).cloned().unwrap_or((None, None));
            v.push(json!({ "status": &st[..1], "path": path, "ins": a, "del": d, "bin": a.is_none() }));
        }
        Ok(v)
    }).await.map_err(|e| e.to_string())?
}
#[tauri::command]
async fn hist_diff(project: String, commit: Option<String>, path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let out = match commit.as_deref() {
            Some(c) if !c.is_empty() => {
                let parent = git_run(&project, None, &["rev-parse", "--verify", "-q", &format!("{c}^")]).ok().map(|x| x.trim().to_string());
                match parent {
                    Some(p) => git_run(&project, None, &["diff", "--no-renames", &p, c, "--", &path])?,
                    None => git_run(&project, None, &["show", "--format=", c, "--", &path])?,
                }
            }
            _ => { let idx = hist_tmp_index(&project)?; git_run(&project, Some(&idx), &["diff", "--cached", "--no-renames", "HEAD", "--", &path])? }
        };
        Ok(if out.len() > 400_000 { format!("{}\n… (diferença grande demais; cortada)", &out[..out.char_indices().take_while(|(i, _)| *i < 400_000).last().map(|x| x.0).unwrap_or(0)]) } else { out })
    }).await.map_err(|e| e.to_string())?
}
/// Copia um arquivo como estava numa foto (para comparar imagens antes/depois). rev pode ser "hash" ou "hash^".
#[tauri::command]
fn hist_blob(project: String, rev: String, path: String, out: String) -> Result<bool, String> {
    let o = git_cmd(&project, None).args(["show", &format!("{rev}:{path}")]).output().map_err(|e| e.to_string())?;
    if !o.status.success() { return Ok(false); }
    if let Some(p) = Path::new(&out).parent() { let _ = fs::create_dir_all(p); }
    fs::write(&out, o.stdout).map_err(|e| e.to_string())?;
    Ok(true)
}
#[tauri::command]
async fn hist_restore(sessions: State<'_, Sessions>, project: String, commit: String, label: String) -> Result<Value, String> {
    let alive = sessions.0.lock().unwrap().get_mut(&project).map(|s| matches!(s.child.try_wait(), Ok(None))).unwrap_or(false);
    if alive { return Err("A conversa deste projeto está aberta. Feche-a (Nova conversa ou fechar o app) antes de restaurar.".into()); }
    tauri::async_runtime::spawn_blocking(move || {
        // 1) foto do estado atual, para poder desfazer a restauração
        let antes = hist_snapshot_sync(&project, &format!("Antes de restaurar para: {label}"))?;
        // 2) restaura os arquivos rastreados; os que não existiam naquela foto são apagados (só os rastreados)
        git_run(&project, None, &["restore", &format!("--source={commit}"), "--worktree", "--staged", "--", ":/"])?;
        git_run(&project, None, &["commit", "-q", "--no-verify", "--allow-empty", "-m", &format!("Restaurado para: {label}")])?;
        Ok(json!({ "antes": antes }))
    }).await.map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- mover projeto de lugar (ex.: para o HD externo)
#[derive(Serialize)]
struct DriveInfo {
    letter: String,
    label: String,
    free: u64,
    size: u64,
}
#[tauri::command]
fn list_drives() -> Vec<DriveInfo> {
    let script = "Get-Volume | Where-Object DriveLetter | Select-Object @{n='l';e={[string]$_.DriveLetter}},@{n='n';e={[string]$_.FileSystemLabel}},@{n='f';e={[uint64]$_.SizeRemaining}},@{n='s';e={[uint64]$_.Size}} | ConvertTo-Json -Compress";
    let out = hide(Command::new("powershell").args(["-NoProfile", "-Command", script])).output();
    let Ok(out) = out else { return vec![] };
    let v: Value = serde_json::from_slice(&out.stdout).unwrap_or(Value::Null);
    let arr = if v.is_array() { v.as_array().cloned().unwrap_or_default() } else if v.is_object() { vec![v] } else { vec![] };
    let mut d: Vec<DriveInfo> = arr.iter().map(|x| DriveInfo {
        letter: x["l"].as_str().unwrap_or("").to_string(),
        label: x["n"].as_str().unwrap_or("").to_string(),
        free: x["f"].as_u64().unwrap_or(0),
        size: x["s"].as_u64().unwrap_or(0),
    }).filter(|x| !x.letter.is_empty() && x.size > 0).collect();
    d.sort_by(|a, b| a.letter.cmp(&b.letter));
    d
}
fn walk_stats(p: &Path, bytes: &mut u64, files: &mut u64) {
    if let Ok(rd) = fs::read_dir(p) {
        for e in rd.flatten() {
            let Ok(ft) = e.file_type() else { continue };
            if ft.is_symlink() {
                continue;
            }
            if ft.is_dir() {
                walk_stats(&e.path(), bytes, files);
            } else {
                *files += 1;
                *bytes += e.metadata().map(|m| m.len()).unwrap_or(0);
            }
        }
    }
}
#[tauri::command]
async fn dir_stats(path: String) -> Value {
    tauri::async_runtime::spawn_blocking(move || {
        let (mut b, mut f) = (0u64, 0u64);
        walk_stats(Path::new(&path), &mut b, &mut f);
        json!({ "bytes": b, "files": f })
    }).await.unwrap_or(json!({ "bytes": 0, "files": 0 }))
}
/// Nome da pasta de sessões do Claude Code para uma pasta de trabalho (cada caractere fora de A-Z/0-9 vira '-').
fn claude_project_dir(cwd: &str) -> String {
    cwd.chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '-' }).collect()
}
struct CopyCtx<'a> {
    app: &'a AppHandle,
    from: String,
    total: u64,
    done: u64,
    last: std::time::Instant,
    /// Caminhos que não são copiados (duplicar pula o histórico de versões).
    skip: Vec<PathBuf>,
}
fn copy_tree(src: &Path, dst: &Path, ctx: &mut CopyCtx) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("Não consegui criar {}: {e}", dst.display()))?;
    let rd = fs::read_dir(src).map_err(|e| format!("Não consegui ler {}: {e}", src.display()))?;
    for e in rd.flatten() {
        let Ok(ft) = e.file_type() else { continue };
        if ft.is_symlink() {
            continue;
        }
        if ctx.skip.iter().any(|s| s == &e.path()) {
            continue;
        }
        let to = dst.join(e.file_name());
        if ft.is_dir() {
            copy_tree(&e.path(), &to, ctx)?;
        } else {
            let n = fs::copy(e.path(), &to).map_err(|err| format!("Falhou ao copiar {}: {err}", e.path().display()))?;
            ctx.done += n;
            if ctx.last.elapsed().as_millis() > 250 {
                ctx.last = std::time::Instant::now();
                let _ = ctx.app.emit("move-progress", json!({ "from": ctx.from, "done": ctx.done, "total": ctx.total, "file": e.file_name().to_string_lossy() }));
            }
        }
    }
    Ok(())
}
/// Troca o caminho antigo pelo novo nos arquivos de texto do Papayotron e nas configs da raiz
/// (projeto.json com o comando de Jogar, export_presets.cfg, chat.json com imagens etc.).
fn fix_paths(root: &Path, old: &str, new: &str) -> u32 {
    let pairs = [
        (old.replace('\\', "\\\\"), new.replace('\\', "\\\\")),
        (old.to_string(), new.to_string()),
        (old.replace('\\', "/"), new.replace('\\', "/")),
    ];
    let mut count = 0;
    let mut fix = |f: &Path| {
        let ok = f.extension().map(|e| matches!(e.to_string_lossy().to_lowercase().as_str(), "json" | "md" | "cfg" | "txt")).unwrap_or(false);
        if !ok || f.metadata().map(|m| m.len() > 8_000_000).unwrap_or(true) {
            return;
        }
        let Ok(t) = fs::read_to_string(f) else { return };
        let mut n = t.clone();
        for (a, b) in &pairs {
            n = n.replace(a.as_str(), b.as_str());
        }
        if n != t && fs::write(f, n).is_ok() {
            count += 1;
        }
    };
    fn walk(p: &Path, out: &mut Vec<PathBuf>) {
        if let Ok(rd) = fs::read_dir(p) {
            for e in rd.flatten() {
                let path = e.path();
                if path.is_dir() { walk(&path, out) } else { out.push(path) }
            }
        }
    }
    let mut files = vec![];
    if let Ok(rd) = fs::read_dir(root) {
        for e in rd.flatten() {
            if e.path().is_file() {
                files.push(e.path());
            }
        }
    }
    for d in [".papayotron", "kanban", "intel", "lore", "modelos"] {
        walk(&root.join(d), &mut files);
    }
    for f in files {
        fix(&f);
    }
    count
}
#[tauri::command]
async fn move_project(app: AppHandle, sessions: State<'_, Sessions>, from: String, dest_parent: String, recycle: bool) -> Result<Value, String> {
    let alive = sessions.0.lock().unwrap().get_mut(&from).map(|s| matches!(s.child.try_wait(), Ok(None))).unwrap_or(false);
    if alive {
        return Err("A conversa deste projeto ainda está aberta. Feche-a antes de mover.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let src = PathBuf::from(&from);
        if !src.join(".papayotron").is_dir() {
            return Err("Isto não parece um projeto do Papayotron (falta a pasta .papayotron).".to_string());
        }
        let name = src.file_name().ok_or("Caminho inválido")?.to_owned();
        let parent = PathBuf::from(dest_parent.trim().trim_end_matches(['\\', '/']));
        if !parent.is_absolute() {
            return Err("Use um caminho completo, como D:\\Jogos.".into());
        }
        let dst = parent.join(&name);
        let to = dst.to_string_lossy().to_string();
        let low = |s: &str| s.to_lowercase().replace('/', "\\");
        if low(&to) == low(&from) {
            return Err("O projeto já está nessa pasta.".into());
        }
        if low(&to).starts_with(&(low(&from) + "\\")) {
            return Err("O destino não pode ficar dentro do próprio projeto.".into());
        }
        if dst.exists() {
            return Err(format!("Já existe uma pasta {to}. Escolha outro lugar ou renomeie a existente."));
        }
        fs::create_dir_all(&parent).map_err(|e| format!("Não consegui criar {}: {e}", parent.display()))?;
        let drive = |s: &str| s.get(..2).unwrap_or("").to_lowercase();
        let (mut total, mut nfiles) = (0u64, 0u64);
        walk_stats(&src, &mut total, &mut nfiles);
        let mut aviso = String::new();
        let mut removed = false;
        if drive(&from) == drive(&to) {
            // Mesmo disco: só renomeia (instantâneo, não precisa de espaço extra).
            fs::rename(&src, &dst).map_err(|e| format!("Não consegui mover (algum arquivo está aberto? feche o Godot e o jogo): {e}"))?;
            removed = true;
        } else {
            if let Some(d) = list_drives().into_iter().find(|d| drive(&format!("{}:", d.letter)) == drive(&to)) {
                if d.free < total + 1_000_000_000 {
                    return Err(format!("Espaço insuficiente em {}: livres {:.1} GB, o projeto tem {:.1} GB.", d.letter, d.free as f64 / 1e9, total as f64 / 1e9));
                }
            }
            let mut ctx = CopyCtx { app: &app, from: from.clone(), total, done: 0, last: std::time::Instant::now(), skip: vec![] };
            if let Err(e) = copy_tree(&src, &dst, &mut ctx) {
                let _ = fs::remove_dir_all(&dst);
                return Err(e + " A cópia incompleta foi apagada; o projeto continua no lugar antigo.");
            }
            let _ = app.emit("move-progress", json!({ "from": from, "done": total, "total": total, "file": "conferindo…" }));
            let (mut b2, mut f2) = (0u64, 0u64);
            walk_stats(&dst, &mut b2, &mut f2);
            if b2 != total || f2 != nfiles {
                return Err(format!("A cópia não bateu com o original ({f2} de {nfiles} arquivos, {b2} de {total} bytes). Nada foi apagado; confira {to}."));
            }
        }
        let fixed = fix_paths(&dst, &from, &to);
        // Histórico das conversas do Claude Code: fica numa pasta com o nome do caminho; copia para o novo.
        let home = PathBuf::from(std::env::var("USERPROFILE").unwrap_or_default()).join(".claude").join("projects");
        let (cs, cd) = (home.join(claude_project_dir(&from)), home.join(claude_project_dir(&to)));
        if cs.is_dir() && !cd.exists() {
            let mut ctx = CopyCtx { app: &app, from: String::new(), total: 0, done: 0, last: std::time::Instant::now(), skip: vec![] };
            let _ = copy_tree(&cs, &cd, &mut ctx);
        }
        if !removed && recycle {
            let r = para_lixeira(&from);
            removed = !src.exists();
            if let Err(e) = r {
                aviso = format!("A cópia nova está pronta, mas a pasta antiga continua em {from}. {e}");
            }
        }
        Ok(json!({ "path": to, "bytes": total, "files": nfiles, "fixed": fixed, "removed": removed, "aviso": aviso }))
    }).await.map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- excluir projeto
/// Manda uma pasta para a Lixeira. Com AllDialogs o Windows pergunta antes de apagar de vez o que não
/// couber na Lixeira (com OnlyErrorDialogs ele apagava sem perguntar).
fn para_lixeira(path: &str) -> Result<(), String> {
    let script = "Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($env:PAPAYO_DEL, 'AllDialogs', 'SendToRecycleBin')";
    let st = hide(Command::new("powershell").args(["-NoProfile", "-Command", script]).env("PAPAYO_DEL", path)).status().map_err(|e| e.to_string())?;
    if Path::new(path).exists() {
        return Err(format!("A pasta não foi para a Lixeira (cancelado, ou algum arquivo está aberto: feche o Godot e o jogo). {st}"));
    }
    Ok(())
}
/// Travas da exclusão: só some uma pasta que seja um projeto, nunca um local de projetos nem pasta pessoal.
fn pode_excluir(path: &str, roots: &[String], linked: &[String], home: &str) -> Result<(), String> {
    let low = |s: &str| s.trim().to_lowercase().replace('/', "\\").trim_end_matches('\\').to_string();
    let p = low(path);
    let src = Path::new(path);
    if !src.is_absolute() || p.split('\\').any(|c| c == ".." || c == ".") {
        return Err("Caminho inválido.".into());
    }
    if !src.is_dir() {
        return Err("A pasta deste projeto não foi encontrada.".into());
    }
    let parent = p.rsplit_once('\\').map(|x| x.0.to_string()).unwrap_or_default();
    let dentro = |outro: &str| low(outro) == p || low(outro).starts_with(&(p.clone() + "\\"));
    let h = low(home);
    // pasta pessoal, Documentos, Área de Trabalho etc. (e os pais delas)
    if parent.is_empty() || (!h.is_empty() && (dentro(home) || parent == h || parent == format!("{h}\\onedrive"))) {
        return Err("Esta é uma pasta do sistema ou pessoal. O app não a exclui.".into());
    }
    if roots.iter().any(|r| dentro(r)) {
        return Err("Esta pasta é (ou contém) um local de projetos. O app não a exclui.".into());
    }
    let contem_outro = linked.iter().any(|l| low(l) != p && dentro(l))
        || fs::read_dir(src).map(|rd| rd.flatten().any(|e| e.path().join(".papayotron").is_dir())).unwrap_or(false);
    if contem_outro {
        return Err("Há outros projetos dentro desta pasta. Mova-os antes de excluir.".into());
    }
    if !src.join(".papayotron").is_dir() && !roots.iter().any(|r| low(r) == parent) {
        return Err("Isto não parece um projeto do Papayotron.".into());
    }
    Ok(())
}
#[tauri::command]
async fn delete_project(sessions: State<'_, Sessions>, path: String) -> Result<(), String> {
    // Encerra a conversa parada deste projeto (o processo segura a pasta).
    let s = get_settings();
    let home = std::env::var("USERPROFILE").unwrap_or_default();
    pode_excluir(&path, &s.roots, &s.linked, &home)?;
    claude_stop(sessions, path.clone());
    tauri::async_runtime::spawn_blocking(move || para_lixeira(&path)).await.map_err(|e| e.to_string())?
}

/// Duplica um projeto numa pasta irmã (ou em outro lugar), para rodar a mesma base com outra IA.
/// A cópia leva tudo (código, assets, kanban, Intel, Lorebook, rodadas) menos o histórico de versões e a
/// conversa: começa com chat novo, nome próprio no app e no Godot (os saves user:// não se misturam).
#[tauri::command]
async fn duplicate_project(app: AppHandle, from: String, dest_parent: String, folder: String, title: String) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let src = PathBuf::from(&from);
        if !src.join(".papayotron").is_dir() {
            return Err("Isto não parece um projeto do Papayotron (falta a pasta .papayotron).".to_string());
        }
        let parent = PathBuf::from(dest_parent.trim().trim_end_matches(['\\', '/']));
        if !parent.is_absolute() {
            return Err("Use um caminho completo para a pasta de destino.".into());
        }
        let folder = folder.trim().trim_matches(['\\', '/']).to_string();
        if folder.is_empty() || folder.contains(['\\', '/', ':', '*', '?', '"', '<', '>', '|']) {
            return Err("Nome de pasta inválido.".into());
        }
        let dst = parent.join(&folder);
        let to = dst.to_string_lossy().to_string();
        let low = |s: &str| s.to_lowercase().replace('/', "\\");
        if low(&to).starts_with(&(low(&from) + "\\")) || low(&to) == low(&from) {
            return Err("A cópia não pode ficar dentro do próprio projeto.".into());
        }
        if dst.exists() {
            return Err(format!("Já existe uma pasta {to}. Escolha outro nome."));
        }
        fs::create_dir_all(&parent).map_err(|e| format!("Não consegui criar {}: {e}", parent.display()))?;
        let skip = vec![src.join(".papayotron").join("historico.git"), src.join(".papayotron").join("historico-tmp")];
        let (mut total, mut nfiles) = (0u64, 0u64);
        walk_stats(&src, &mut total, &mut nfiles);
        let mut sk = 0u64; let mut _f = 0u64;
        for s in &skip { walk_stats(s, &mut sk, &mut _f); }
        let total = total.saturating_sub(sk);
        let drive = |s: &str| s.get(..2).unwrap_or("").to_lowercase();
        if let Some(d) = list_drives().into_iter().find(|d| drive(&format!("{}:", d.letter)) == drive(&to)) {
            if d.free < total + 1_000_000_000 {
                return Err(format!("Espaço insuficiente em {}: livres {:.1} GB, a cópia precisa de {:.1} GB.", d.letter, d.free as f64 / 1e9, total as f64 / 1e9));
            }
        }
        let mut ctx = CopyCtx { app: &app, from: from.clone(), total, done: 0, last: std::time::Instant::now(), skip };
        if let Err(e) = copy_tree(&src, &dst, &mut ctx) {
            let _ = fs::remove_dir_all(&dst);
            return Err(e + " A cópia incompleta foi apagada; o original não foi tocado.");
        }
        let fixed = fix_paths(&dst, &from, &to);
        // Estado da conversa e da automação é do original: a cópia começa do zero.
        let pd = dst.join(".papayotron");
        for f in ["sessao.json", "chat.json", "pausa.json", "maratona.json", "pausa.md"] { let _ = fs::remove_file(pd.join(f)); }
        let title = title.trim().to_string();
        if !title.is_empty() {
            let pj = pd.join("projeto.json");
            if let Ok(mut v) = fs::read_to_string(&pj).map_err(|e| e.to_string()).and_then(|t| serde_json::from_str::<Value>(&t).map_err(|e| e.to_string())) {
                v["titulo"] = json!(title);
                v["copia_de"] = json!(from);
                let _ = fs::write(&pj, serde_json::to_string_pretty(&v).unwrap());
            }
            // Godot guarda os saves (user://) pela config/name: nome próprio para a cópia não mexer nos saves do original.
            let pg = dst.join("project.godot");
            if let Ok(t) = fs::read_to_string(&pg) {
                let esc = title.replace('\\', "\\\\").replace('"', "\\\"");
                let n: Vec<String> = t.lines().map(|l| if l.starts_with("config/name=") { format!("config/name=\"{esc}\"") } else { l.to_string() }).collect();
                let mut n = n.join("\n"); if t.ends_with('\n') { n.push('\n'); }
                if n != t { let _ = fs::write(&pg, n); }
            }
        }
        Ok(json!({ "path": to, "bytes": total, "files": nfiles, "fixed": fixed }))
    }).await.map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- skills do Claude (seletor da rodada)
#[derive(Serialize)]
struct SkillInfo {
    name: String,
    description: String,
    source: String,
    path: String,
}
// Lê name e description do frontmatter (aceita aspas e continuação em linhas recuadas).
fn skill_front(text: &str) -> (String, String) {
    let mut lines = text.lines();
    if lines.next().map(|l| l.trim()) != Some("---") {
        return (String::new(), String::new());
    }
    let (mut name, mut desc) = (String::new(), String::new());
    let mut cur: Option<&str> = None;
    for l in lines {
        if l.trim() == "---" {
            break;
        }
        let indented = l.starts_with(' ') || l.starts_with('\t');
        if indented {
            if cur == Some("description") {
                desc.push(' ');
                desc.push_str(l.trim());
            }
            continue;
        }
        cur = None;
        if let Some((k, v)) = l.split_once(':') {
            let v = v.trim();
            let v = if v == ">" || v == "|" || v == ">-" || v == "|-" { "" } else { v };
            match k.trim() {
                "name" => name = v.to_string(),
                "description" => { desc = v.to_string(); cur = Some("description"); }
                _ => {}
            }
        }
    }
    let unq = |s: &str| {
        let s = s.trim();
        let q = s.len() >= 2 && ((s.starts_with('"') && s.ends_with('"')) || (s.starts_with('\'') && s.ends_with('\'')));
        let s = if q { &s[1..s.len() - 1] } else { s };
        s.replace("\\\"", "\"")
    };
    (unq(&name), unq(&desc))
}
#[tauri::command]
fn list_skills() -> Vec<SkillInfo> {
    let home = PathBuf::from(std::env::var("USERPROFILE").unwrap_or_default()).join(".claude");
    let mut out: Vec<SkillInfo> = vec![];
    let mut seen = std::collections::HashSet::new();
    let mut add = |dir: &Path, source: &str, out: &mut Vec<SkillInfo>| {
        let file = dir.join("SKILL.md");
        let Ok(text) = fs::read_to_string(&file) else { return };
        let (mut name, desc) = skill_front(&text);
        if name.is_empty() {
            name = dir.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
        }
        if name.is_empty() || !seen.insert(name.clone()) {
            return;
        }
        out.push(SkillInfo { name, description: desc, source: source.into(), path: file.to_string_lossy().to_string() });
    };
    let subdirs = |p: &Path| -> Vec<PathBuf> {
        let mut v: Vec<PathBuf> = fs::read_dir(p).map(|rd| rd.flatten().map(|e| e.path()).filter(|p| p.is_dir()).collect()).unwrap_or_default();
        v.sort();
        v
    };
    // 1) sincronizadas com o claude.ai  2) pasta local de skills  3) plugins instalados
    for acc in subdirs(&home.join("skills").join("synced")) {
        for d in subdirs(&acc) {
            add(&d, "sincronizada", &mut out);
        }
    }
    for d in subdirs(&home.join("skills")) {
        if d.file_name().map(|n| n == "synced").unwrap_or(false) {
            continue;
        }
        add(&d, "local", &mut out);
    }
    let mut roots: Vec<PathBuf> = vec![];
    for acc in subdirs(&home.join("plugins").join("synced")) {
        roots.extend(subdirs(&acc));
    }
    if let Ok(t) = fs::read_to_string(home.join("plugins").join("installed_plugins.json")) {
        if let Ok(v) = serde_json::from_str::<Value>(&t) {
            if let Some(m) = v["plugins"].as_object() {
                for arr in m.values() {
                    for it in arr.as_array().into_iter().flatten() {
                        if let Some(p) = it["installPath"].as_str() {
                            roots.push(PathBuf::from(p));
                        }
                    }
                }
            }
        }
    }
    for r in roots {
        for d in subdirs(&r.join("skills")) {
            add(&d, "plugin", &mut out);
        }
    }
    out
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let _ = gp_install();
    painel::vigiar(|| {
        let s = get_settings();
        (s.painel_on, s.painel_chave)
    });
    if !app_dir().join("settings.json").exists() {
        let d = Settings::default();
        for r in &d.roots { let _ = fs::create_dir_all(r); }
        let _ = fs::create_dir_all(&d.media_dir);
    }
    tauri::Builder::default()
        .manage(Sessions::default())
        .invoke_handler(tauri::generate_handler![
            get_settings, save_settings, list_dir, read_text, write_text, read_bytes, write_b64,
            make_dir, rename_path, exists, open_path, run_in_console, list_projects, create_project,
            contract_text, get_project, scan_candidates, prepare_import, import_prompt, claude_start, claude_send, claude_interrupt, claude_stop, claude_running,
            usage_probe, openrouter_models, openrouter_generate, download_to, sogni,
            gemx, gemx_target, gemx_install, gemini, gemini_today, keep_awake, list_skills, list_drives, dir_stats, move_project,
            hist_estimate, hist_snapshot, hist_log, hist_changes, hist_diff, hist_blob, hist_restore,
            gen3d, claude_oneshot, copy_file, assets_scan, gallery_add, novelai,
            trava::trava_ler, trava::trava_gravar, trava::trava_foto, trava::trava_guarda, trava::trava_gate, trava::trava_skill, trava::trava_disponivel, painel::painel_publicar, painel::painel_info, skill_status, skill_reinstall, app_data_dir, detect_tools, agentes, sogni_install, duplicate_project, delete_project
        ])
        .build(tauri::generate_context!())
        .expect("erro ao iniciar o Papayotron")
        .run(|app, ev| {
            if let tauri::RunEvent::Exit = ev {
                use tauri::Manager;
                let s = app.state::<Sessions>();
                for (_, mut sess) in s.0.lock().unwrap().drain() {
                    kill_tree(&mut sess.child);
                }
            }
        });
}

#[cfg(test)]
mod tests {
    #[test]
    fn uso_do_get_usage_vira_janelas() {
        let v: serde_json::Value = serde_json::from_str(r#"{"five_hour":{"utilization":37.0,"resets_at":"2026-12-24T17:50:00+00:00"},"seven_day":{"utilization":38.0,"resets_at":null}}"#).unwrap();
        let w = super::janelas_de_uso(&v).unwrap();
        assert_eq!(w["unifiedWindows"]["five_hour"]["utilization"].as_f64(), Some(0.37));
        assert_eq!(w["unifiedWindows"]["five_hour"]["resetsAt"], "2026-12-24T17:50:00+00:00");
        assert!(super::janelas_de_uso(&serde_json::Value::Null).is_none());
    }
    #[test]
    #[ignore]
    fn get_usage_de_verdade() {
        let w = super::usage_get().expect("o claude respondeu");
        println!("{w}");
    }
    #[test]
    fn excluir_so_apaga_pasta_de_projeto() {
        let b = std::env::temp_dir().join(format!("papayo-excluir-{}", std::process::id()));
        let d = |r: &str| { let p = b.join(r); std::fs::create_dir_all(&p).unwrap(); p.to_string_lossy().to_string() };
        let home = d("casa");
        let docs = d("casa/Documents");
        d("casa/Documents/.papayotron");
        let root = d("casa/Documents/Jogos");
        let jogo = d("casa/Documents/Jogos/jogo");
        d("casa/Documents/Jogos/jogo/.papayotron");
        let solto = d("outro/solto");
        let junto = d("outro/colecao");
        d("outro/colecao/a/.papayotron");
        d("outro/colecao/.papayotron");
        let vinc = d("outro/vinculado");
        d("outro/vinculado/.papayotron");
        let roots = vec![root.clone()];
        let linked = vec![vinc.clone()];
        let ok = |p: &str| super::pode_excluir(p, &roots, &linked, &home).is_ok();
        assert!(ok(&jogo), "projeto no local de projetos");
        assert!(ok(&vinc), "projeto vinculado");
        assert!(!ok(&root), "local de projetos");
        assert!(!ok(&docs), "Documentos");
        assert!(!ok(&home), "pasta pessoal");
        assert!(!ok(&solto), "pasta que não é projeto");
        assert!(!ok(&junto), "pasta com outro projeto dentro");
        assert!(!ok("C:\\"), "raiz do disco");
        assert!(!ok(&format!("{jogo}\\..")), "caminho com ..");
        std::fs::remove_dir_all(&b).unwrap();
    }
    #[test]
    fn compact_tokens_expande_sufixos() {
        assert_eq!(super::compact_tokens("200k"), "200000");
        assert_eq!(super::compact_tokens("300K"), "300000");
        assert_eq!(super::compact_tokens(" 500k "), "500000");
        assert_eq!(super::compact_tokens("1m"), "1000000");
        assert_eq!(super::compact_tokens("1,5m"), "1500000");
        assert_eq!(super::compact_tokens("250000"), "250000");
    }
    #[test]
    fn skill_papayotron_transforma() {
        let t = super::gp_transform("---\nname: \"game-protocol\"\ndescription: \"Protocolo de qualidade\"\n---\n\n# Game Protocol\n\nTexto.\n");
        assert!(t.contains("name: \"game-protocol-papayotron\""), "{t}");
        assert!(t.contains("description: \"Versão do Papayotron do game-protocol") && t.contains("Protocolo de qualidade\""), "{t}");
        // descrição sem aspas, como no SKILL.md do kit
        let kit = super::KIT_FILES.iter().find(|(r, _)| *r == "game-protocol/SKILL.md").unwrap().1;
        let k = super::gp_transform(kit);
        let desc = k.lines().find(|l| l.starts_with("description:")).unwrap();
        assert!(desc.starts_with("description: Versão do Papayotron") && desc.contains("Protocolo de qualidade"), "{desc}");
        assert!(!super::GP_PREFIXO.contains(": "), "prefixo não pode ter ': ' (YAML sem aspas)");
        assert!(k.contains("## Versão Papayotron") && k.find("# Game Protocol").unwrap() < k.find("## Versão Papayotron").unwrap());
        // protocolo novo (objetivo e critérios de pronto), com a versão do app antes da primeira seção
        assert!(k.contains("A rodada está pronta quando") && k.find("## Versão Papayotron").unwrap() < k.find("## Objetivo da rodada").unwrap());
        let i = t.find("# Game Protocol").unwrap(); let j = t.find("## Versão Papayotron").unwrap(); let k = t.find("Texto.").unwrap();
        assert!(i < j && j < k, "seção logo depois do título");
    }
    #[test]
    fn historico_foto_diff_e_restaura() {
        let d = std::env::temp_dir().join(format!("papayo-hist-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join(".papayotron")).unwrap();
        std::fs::create_dir_all(d.join(".godot")).unwrap();
        let p = d.to_string_lossy().to_string();
        std::fs::write(d.join("a.gd"), "linha 1\r\nlinha 2\r\n").unwrap();
        std::fs::create_dir_all(d.join("build")).unwrap();
        std::fs::create_dir_all(d.join("assets").join("build")).unwrap();
        std::fs::write(d.join("build").join("jogo.pck"), "x").unwrap();
        std::fs::write(d.join("assets").join("build").join("predio.tres"), "x").unwrap();
        std::fs::write(d.join(".godot").join("cache.bin"), "x").unwrap();
        std::fs::write(d.join("grande [1].png"), vec![0u8; 6_000_000]).unwrap();
        std::fs::write(d.join(".papayotron").join("historico.json"), r#"{"ativo":true,"modo":"5"}"#).unwrap();
        let r1 = super::hist_snapshot_sync(&p, "R1").unwrap();
        assert!(r1["hash"].is_string(), "{r1}");
        let files = super::git_run(&p, None, &["ls-files"]).unwrap();
        assert!(files.contains("a.gd") && !files.contains("cache.bin") && !files.contains("grande"), "{files}");
        assert!(files.contains("assets/build/predio.tres") && !files.contains("jogo.pck"), "build só é pulado na raiz: {files}");
        std::fs::write(d.join("a.gd"), "linha 1\r\nmudou\r\n").unwrap();
        std::fs::write(d.join("novo.gd"), "x").unwrap();
        assert_eq!(super::hist_snapshot_sync(&p, "R2").unwrap()["hash"].is_string(), true);
        assert_eq!(super::hist_snapshot_sync(&p, "R2 de novo").unwrap()["nochange"], true);
        let h1 = r1["hash"].as_str().unwrap().to_string();
        super::git_run(&p, None, &["restore", &format!("--source={h1}"), "--worktree", "--staged", "--", ":/"]).unwrap();
        assert_eq!(std::fs::read(d.join("a.gd")).unwrap(), b"linha 1\r\nlinha 2\r\n".to_vec(), "CRLF preservado");
        assert!(!d.join("novo.gd").exists(), "arquivo criado depois da foto sai");
        assert!(d.join("grande [1].png").exists(), "arquivo fora do histórico fica");
        assert!(d.join(".godot").join("cache.bin").exists());
        let _ = std::fs::remove_dir_all(&d);
    }
    #[test]
    fn pasta_de_sessoes_do_claude() {
        assert_eq!(super::claude_project_dir("C:\\Jogos\\_teste\\Demo"), "C--Jogos--teste-Demo");
        assert_eq!(super::claude_project_dir("C:\\Users\\Ana\\Documents\\Meus Jogos"), "C--Users-Ana-Documents-Meus-Jogos");
    }
    #[test]
    fn corrige_caminhos_nos_arquivos() {
        let d = std::env::temp_dir().join(format!("papayo-fix-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join(".papayotron")).unwrap();
        std::fs::write(d.join(".papayotron").join("projeto.json"), r#"{"jogar":"godot --path \"C:\\Old\\Proj\"","x":"C:/Old/Proj/a.png"}"#).unwrap();
        std::fs::write(d.join("export_presets.cfg"), "export_path=\"C:/Old/Proj/build/x.exe\"").unwrap();
        std::fs::write(d.join("game.gd"), "C:/Old/Proj").unwrap();
        let n = super::fix_paths(&d, "C:\\Old\\Proj", "D:\\Novo\\Proj");
        assert_eq!(n, 2);
        let j = std::fs::read_to_string(d.join(".papayotron").join("projeto.json")).unwrap();
        assert!(j.contains(r"D:\\Novo\\Proj") && j.contains("D:/Novo/Proj/a.png"), "{j}");
        assert!(std::fs::read_to_string(d.join("export_presets.cfg")).unwrap().contains("D:/Novo/Proj/build"));
        assert_eq!(std::fs::read_to_string(d.join("game.gd")).unwrap(), "C:/Old/Proj");
        let _ = std::fs::remove_dir_all(&d);
    }
    #[test]
    fn skill_front_le_frontmatter() {
        let (n, d) = super::skill_front("---
name: \"game-protocol\"
description: \"Protocolo \\\"x\\\"\"
---
# t");
        assert_eq!(n, "game-protocol");
        assert_eq!(d, "Protocolo \"x\"");
        let (n, d) = super::skill_front("---
name: blender-anime
description: Anime and
  cel-shaded art.
license: MIT
---");
        assert_eq!(n, "blender-anime");
        assert_eq!(d, "Anime and cel-shaded art.");
        let (n, d) = super::skill_front("---
name: x
description: >
  linha um
  linha dois
---");
        assert_eq!((n.as_str(), d.as_str()), ("x", "linha um linha dois"));
    }
}
