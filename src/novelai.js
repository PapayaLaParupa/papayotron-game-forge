// NovelAI V5 (imagem) usado pela Mídia e pelo Personagem. Padrões sugeridos pela skill novelai:
// effort Medium, negative fixo, tags por tipo de imagem. Referência precisa (personagem/estilo) força o V5 Full (High).
import { call } from './api.js';

export const NAI_NEG = 'lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page, @_@, mismatched pupils, bad anatomy, watermark, signature, logo, blurry face, lowres, jpeg artifacts, flat color,';
const GERAL = 'intricate details, 8K render, dynamic pose, dynamic perspective, official art, extreme detail';
const CENARIO = 'millipen (medium), 0::painterly::, film grain, slice of life, best quality, aesthetic, depthness, high complexity, -2::child::, fantasy, scenery, very wide shot';
const CONCEPT = '2.25::masterpiece, pinterest, nijijourney, absurdres, concept art, aesthetic, ultra complexity::,';
export const NAI_TIPOS = [['geral', 'Geral'], ['cenario', 'Cenário / paisagem'], ['concept', 'Concept art'], ['cenario+concept', 'Cenário + concept']];
export const NAI_TAMANHOS = [['retrato', 'Retrato 832×1216', [832, 1216]], ['paisagem', 'Paisagem 1216×832', [1216, 832]], ['quadrado', 'Quadrado 1024×1024', [1024, 1024]]];
export const NAI_REF_TIPOS = [['character&style', 'Personagem e estilo'], ['character', 'Personagem'], ['style', 'Estilo'], ['costume', 'Roupa'], ['character_mainoutfit', 'Personagem com a mesma roupa']];

/** Prompt final: o texto do usuário + as tags padrão do tipo escolhido. */
export function naiPrompt(texto, tipo = 'geral', tags = true) {
  if (!tags) return texto;
  const blocos = [GERAL];
  if (tipo.includes('cenario')) blocos.push(CENARIO);
  if (tipo.includes('concept')) blocos.push(CONCEPT);
  return [String(texto).trim().replace(/,\s*$/, ''), ...blocos].join(', ');
}

// Referência: redimensiona para o "balde" de ~1 megapixel mais próximo da proporção (múltiplos de 64),
// cobrindo e cortando no centro (como os clientes do V5 fazem), e manda PNG em base64.
async function bitmapDe(src) {
  if (src instanceof Blob) return createImageBitmap(src);
  // Lê os bytes pelo app (uma imagem do disco via asset:// sujaria o canvas por ser de outra origem).
  const buf = await call('read_bytes', { path: src });
  return createImageBitmap(new Blob([buf]));
}
export async function naiRef(src) {
  const im = await bitmapDe(src);
  const W = im.width || im.naturalWidth, H = im.height || im.naturalHeight, ar = W / H;
  const q = (v) => Math.max(256, Math.min(4096, Math.round(v / 64) * 64));
  const bw = q(Math.sqrt(1048576 * ar)), bh = q(Math.sqrt(1048576 / ar));
  const c = document.createElement('canvas'); c.width = bw; c.height = bh;
  const k = Math.max(bw / W, bh / H), dw = W * k, dh = H * k;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(im, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
  return c.toDataURL('image/png').split(',')[1];
}

/** Custo aproximado em texto (Opus: Medium até 1 MP e 1 imagem é grátis; cada referência +5 Anlas). */
export function naiCusto({ effort = 'medium', refs = 0, n = 1 }) {
  const high = effort === 'high' || refs > 0;
  const base = high ? '~26 Anlas por imagem no High (no Opus, 1 imagem de até 1 MP sai grátis)' : 'Medium: ~17 Anlas por imagem (grátis no Opus para 1 imagem de até 1 MP)';
  return `${base}${refs ? ` + ${refs * 5} Anlas das ${refs} referência(s), mesmo no Opus` : ''}${n > 1 ? ` · ${n} imagens` : ''}${refs ? ' · referência força o V5 Full (High)' : ''}.`;
}

/**
 * Gera e salva. refs: [{ src: caminho | Blob, tipo, forca }]. Devolve a lista de arquivos PNG.
 */
export async function gerarNovelai({ prompt, tipo = 'geral', tags = true, negative = NAI_NEG, effort = 'medium', tamanho = [832, 1216], seed = '', n = 1, refs = [], saidaDir, nome }) {
  const refsB64 = [];
  for (const r of refs.slice(0, 8)) refsB64.push({ data: await naiRef(r.src), tipo: r.tipo || 'character&style', forca: +r.forca || 1 });
  const r = await call('novelai', { request: { op: 'gerar', prompt: naiPrompt(prompt, tipo, tags), negative, effort, width: tamanho[0], height: tamanho[1], seed, n, refs: refsB64, saidaDir, nome } });
  if (!r.ok) throw r.error || 'NovelAI falhou.';
  return r.arquivos;
}
