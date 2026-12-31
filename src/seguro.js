// O texto da IA (e dos arquivos do projeto) é dado, não código: o app tem acesso a arquivos e comandos, então
// HTML cru aparece como texto e endereços fora da lista não viram link nem imagem.
import { marked } from 'marked';

const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function enderecoSeguro(u) {
  const s = String(u || '').trim();
  if (/^(https?:|mailto:|asset:|blob:|file:|data:image\/|[a-z]:[\\/])/i.test(s)) return true;
  return !/[:&]/.test(s.split(/[\\/?#]/)[0]); // caminho relativo ou âncora
}
marked.use({
  renderer: { html: (t) => escapar(typeof t === 'string' ? t : t.text) },
  walkTokens: (t) => { if ((t.type === 'link' || t.type === 'image') && !enderecoSeguro(t.href)) t.href = ''; },
});
