// Geradores de modelo 3D usados pelo Personagem e pela Mídia: Pixal3D (Sogni, SDK), Meshy (CLI logada no PC) e Tripo Studio (MCP, via Claude).
import { call, dirname, basename } from './api.js';

export const MOTORES3D = [['pixal3d', 'Pixal3D (Sogni)'], ['meshy', 'Meshy'], ['tripo', 'Tripo']];
export const motorNome = (m) => (MOTORES3D.find((x) => x[0] === m) || MOTORES3D[0])[1];
// Limites de triângulos de cada um (Meshy controla a contagem só até 15 mil, no modo smart-topology).
export const FACES_MAX = { pixal3d: 700000, meshy: 15000, tripo: 1000000 };

export const TRIPO_NOTA = 'Tripo Studio pelo MCP: gasta os créditos do Studio (o preço depende do modelo e da textura) e um pouco da cota do Claude, que conduz o envio, a espera e o download (Sonnet, alguns minutos). Precisa do MCP do Tripo autorizado no Claude Code.';

/** Texto curto de custo/saldo para mostrar antes de gerar. */
export async function custo3d(motor, imgs, faces, rig) {
  if (motor === 'pixal3d') return null;
  if (motor === 'tripo') return TRIPO_NOTA;
  const r = await call('gen3d', { request: { op: 'estimar', motor, imagens: imgs.filter(Boolean), faces, rig } }).catch((e) => ({ ok: false, error: String(e) }));
  return `Meshy: saldo ${r.saldo ?? '?'} créditos (imagem→3D com textura costuma custar ~20–30)`;
}

/**
 * Gera um GLB. imgs = { front, left, back, right } (caminhos no disco). Devolve o caminho salvo.
 * Pixal3D e Tripo usam as vistas (multivista) quando houver; Meshy usa a frente.
 */
export async function gerar3d({ motor = 'pixal3d', imgs, faces, rig = false, saida, texture = 2048, shape = 1024 }) {
  if (!imgs.front) throw 'Falta a imagem de frente.';
  if (motor === 'pixal3d') {
    const multi = !!(imgs.left || imgs.back || imgs.right);
    const params = { modelId: multi ? 'pixal3d_multiview_int8_i23d' : 'pixal3d_int8_i23d', positivePrompt: '', numberOfMedia: 1, startingImage: 'file:' + imgs.front,
      meshTargetFaces: Math.min(700000, Math.max(5000, +faces || 20000)), textureSize: +texture, normalMapSize: 1024, ambientOcclusionSize: 512, shapeResolution: +shape };
    if (multi) { if (imgs.left) params.leftViewImage = 'file:' + imgs.left; if (imgs.back) params.backViewImage = 'file:' + imgs.back; if (imgs.right) params.rightViewImage = 'file:' + imgs.right; }
    else params.templateVariant = 'i23d-birefnet';
    const run = () => call('sogni', { request: { op: 'generate', type: 'model', params } });
    let r = await run();
    if (r.error && /allJobsCompleted|genfailure/i.test(r.error)) r = await run();
    if (r.error) throw r.error;
    const url = (r.urls || [])[0]; if (!url) throw 'O Sogni não devolveu o modelo.';
    await call('download_to', { url, path: saida });
    return { path: saida, multi };
  }
  if (motor === 'tripo') return tripoMcp({ imgs, faces, rig, saida });
  const imagens = [imgs.front];
  const r = await call('gen3d', { request: { op: 'gerar', motor, imagens, faces: Math.min(FACES_MAX[motor], +faces || 10000), rig, saida } });
  if (!r.ok) throw r.error || 'O gerador falhou.';
  return { path: r.arquivo, multi: imagens.length > 1, aviso: r.aviso, creditos: r.creditos };
}

// ---------------------------------------------------------------- Tripo Studio pelo MCP (créditos do Studio)
// O app não fala com o MCP direto: um Claude de uma vez só, com acesso apenas ao servidor "tripo" e ao curl,
// envia as imagens, gera, espera, faz o rig se pedido e baixa o GLB para a saída.
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
async function tamanho(path) {
  const ents = await call('list_dir', { path: dirname(path) }).catch(() => []) || [];
  return ents.find((e) => e.name.toLowerCase() === basename(path).toLowerCase())?.size || 0;
}
async function tripoMcp({ imgs, faces, rig, saida }) {
  const views = [['front', imgs.front], ['left', imgs.left], ['back', imgs.back], ['right', imgs.right]].filter(([, p]) => p);
  const lista = [];
  for (const [v, p] of views) {
    const ext = (p.split('.').pop() || 'png').toLowerCase();
    lista.push({ vista: v, arquivo: p.replace(/\\/g, '/'), content_type: MIME[ext] || 'image/png', size_bytes: await tamanho(p) });
  }
  const n = Math.max(500, Math.min(1000000, +faces || 20000));
  const smart = n <= 50000;
  const chave = `papayotron-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const prompt = [
    'Tarefa automática do Papayotron. Gere um modelo 3D no Tripo Studio usando SOMENTE as ferramentas do MCP "tripo" e o curl pelo Bash. Se houver uma skill do Tripo instalada, siga-a. Não faça nada fora desta lista, não crie nem edite outros arquivos.',
    `Imagens (envie cada uma: tripo_create_image_upload_grant com content_type e size_bytes; depois PUT dos bytes exatos com curl, por exemplo curl -sS --fail -X PUT -H "<cada required_header>" --data-binary @"<arquivo>" "<upload_url>"; guarde o object_key; nunca escreva a URL assinada na resposta):\n${JSON.stringify(lista, null, 1)}`,
    lista.length > 1
      ? 'Modelo: tripo_multiview_to_model com front e as outras vistas pelos object_keys.'
      : 'Modelo: tripo_image_to_model com image_key = object_key da frente.',
    smart ? `Use family "smart_mesh", model_version "Nexus-v2.0-20260801" (ou a versão Nexus v2 que o schema anunciar), quad false, face_limit ${n}, texture true, texture_quality "standard".`
      : `Use family "hd", model_version "v3.1-20260211" (ou a HD que o schema anunciar), face_limit ${n}, texture true, texture_quality "standard".`,
    `idempotency_key: "${chave}" (envie uma vez só; se o resultado for incerto, recupere pela mesma chave, nunca reenvie).`,
    'Espere: chame tripo_get_model_task pelo task_id a cada ~20 s (use "sleep 20" no Bash entre as consultas), por até 25 minutos.',
    rig ? 'Depois que o modelo terminar: tripo_rig_model nele (topologia de personagem bípede; spec genérica para motor de jogo, conforme o schema), espere do mesmo jeito e use o modelo com rig.' : '',
    `Download: tripo_get_model_asset com o model_id final; baixe o model_url (GLB) com curl --http2 -L --fail -sS -o "${saida.replace(/\\/g, '/')}" "<model_url>".`,
    'Responda no fim com UMA linha JSON e nada depois dela: {"ok":true,"arquivo":"<caminho salvo>","model_id":"...","task_id":"..."} ou, se algo falhar (inclusive MCP sem autenticação, sem créditos ou ferramenta ausente), {"ok":false,"error":"<motivo curto em português>","task_id":"<se houver>"}.',
  ].filter(Boolean).join('\n\n');
  const texto = await call('claude_oneshot', { cwd: dirname(saida), model: 'claude-sonnet-5-6', prompt, tools: ['mcp__tripo', 'Bash(curl:*)', 'Bash(sleep:*)'] });
  const m = [...String(texto).matchAll(/\{[^{}]*"ok"\s*:[^{}]*\}/g)].pop();
  let r = null; try { r = m ? JSON.parse(m[0]) : null; } catch { }
  if (!r) throw 'Tripo (MCP): resposta sem resultado. ' + String(texto).slice(-300);
  if (!r.ok) throw 'Tripo (MCP): ' + (r.error || 'falhou') + (r.task_id ? ` (tarefa ${r.task_id})` : '');
  if (!(await tamanho(saida))) throw 'Tripo (MCP) disse que terminou, mas o GLB não está em ' + saida;
  return { path: saida, multi: lista.length > 1, aviso: '', tarefa: r.task_id };
}
