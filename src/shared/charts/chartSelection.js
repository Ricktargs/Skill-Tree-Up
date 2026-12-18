// =========================================================
// SELEÇÃO DA NOTA → partes em ordem ({ text } | { img } | { blank }),
// para o chartParse montar o gráfico. + imagem reduzida para o gráfico.
// =========================================================
const BLOCK = /^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE|PRE|FIGURE|FIGCAPTION|TABLE|TBODY|THEAD|TR|SECTION|ARTICLE)$/;

export function selectionParts(range) {
  const parts = [];
  let line = '';
  const flush = () => {
    const t = line.replace(/[\u200b\ufeff]/g, '').replace(/\u00a0/g, ' ').trim();
    line = '';
    if (t) parts.push({ text: t });
    return Boolean(t);
  };
  const walk = (node) => {
    if (node.nodeType === 3) {
      line += node.textContent.replace(/\n/g, ' ');
      return;
    }
    if (node.nodeType !== 1 && node.nodeType !== 11) return;
    const tag = node.nodeType === 1 ? node.tagName.toUpperCase() : '';
    if (tag === 'SVG' || tag === 'SCRIPT' || tag === 'STYLE') return;
    if (node.nodeType === 1 && (node.classList.contains('nr-chart') || node.classList.contains('nr-rotinas'))) return;
    if (tag === 'IMG') {
      flush();
      if (node.getAttribute('src')) parts.push({ img: node.getAttribute('src') });
      return;
    }
    if (tag === 'BR') {
      if (!flush() && node.previousSibling) parts.push({ blank: true }); // duas quebras seguidas
      return;
    }
    if (tag === 'HR') {
      flush();
      parts.push({ blank: true });
      return;
    }
    if (tag === 'TR') {
      flush();
      const cells = [...node.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim());
      const img = node.querySelector('img');
      if (cells.some(Boolean)) parts.push({ text: cells.filter((c) => c || !img).join('\t') });
      // linha de tabela com foto: cada linha é um item
      if (img) parts.push({ img: img.getAttribute('src') }, { blank: true });
      return;
    }
    if (BLOCK.test(tag)) {
      flush();
      if (!node.textContent.replace(/[\u200b\u00a0\s]/g, '') && !node.querySelector('img')) {
        if (!/^(FIGURE|FIGCAPTION|TABLE)$/.test(tag)) parts.push({ blank: true });
        return;
      }
      node.childNodes.forEach(walk);
      flush();
      return;
    }
    node.childNodes.forEach(walk);
  };
  walk(range.cloneContents());
  flush();
  return parts;
}

const MAX_SIDE = 480; // no gráfico a imagem é pequena: guarda leve
// GIF fica como veio (passar pelo canvas pararia a animação), até este tamanho
export const GIF_MAX = 3 * 1024 * 1024;
export const isGif = (src) => (typeof src === 'string' ? /^data:image\/gif/i.test(src) : src.type === 'image/gif' || /\.gif$/i.test(src.name || ''));
const readGif = (file) =>
  new Promise((ok, fail) => {
    const r = new FileReader();
    r.onerror = () => fail(r.error);
    r.onload = () => ok(String(r.result).replace(/^data:[^;,]*/, 'data:image/gif'));
    r.readAsDataURL(file);
  });

/** endereço (ou File) de imagem → data URL pequena ('' se não der para ler) */
export async function chartImage(src) {
  const own = typeof src !== 'string';
  let url = '';
  try {
    if (isGif(src) && (own ? src.size <= GIF_MAX : src.length <= GIF_MAX * 1.4)) return own ? await readGif(src) : src;
    url = own ? URL.createObjectURL(src) : src;
    const img = new Image();
    if (/^https?:/i.test(url)) img.crossOrigin = 'anonymous';
    // (onload, e não decode(): o decode fica esperando se a janela estiver escondida)
    await new Promise((ok, fail) => {
      img.onload = ok;
      img.onerror = fail;
      img.src = url;
    });
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.naturalWidth || MAX_SIDE) * k));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || MAX_SIDE) * k));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = canvas.toDataURL('image/webp', 0.82);
    return out.startsWith('data:image/webp') ? out : canvas.toDataURL('image/png');
  } catch {
    return '';
  } finally {
    if (own && url) URL.revokeObjectURL(url);
  }
}
