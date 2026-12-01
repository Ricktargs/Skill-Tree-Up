// =========================================================
// ARRASTAR DO PC PARA O PROGRAMA (imagens e textos)
// - Soltar arquivo fora de um lugar que aceita: não faz mais a janela
//   "abrir" o arquivo (no app de PC isso trocava o programa pela foto).
// - Imagem solta num lugar de escrever com formatação (notas, presets…):
//   entra a imagem onde soltou.
// - Arquivo de texto (.txt, .md, .csv…) solto em qualquer lugar de
//   escrever: entra o texto dele onde soltou.
// - Texto arrastado de outro programa/navegador: o navegador já coloca
//   sozinho nos campos de escrever.
// Quem já cuida do próprio "soltar" (editor de notas, Quadro, Kanban…)
// continua cuidando: aqui só entra o que ninguém tratou.
// =========================================================
const IMG_EXT = /\.(png|jpe?g|gif|webp|bmp|avif|svg|ico)$/i;
const TXT_EXT = /\.(txt|md|markdown|csv|json|log|html?)$/i;
export const isImageFile = (f) => Boolean(f) && (/^image\//.test(f.type || '') || IMG_EXT.test(f.name || ''));
const isTextFile = (f) => Boolean(f) && (/^text\//.test(f.type || '') || TXT_EXT.test(f.name || ''));

const hasFiles = (e) => [...((e.dataTransfer && e.dataTransfer.types) || [])].includes('Files');
const editableOf = (el) => {
  if (!el || !el.closest) return null;
  const f = el.closest('input, textarea, [contenteditable="true"], [contenteditable=""]');
  if (!f || f.disabled || f.readOnly) return null;
  if (f.tagName === 'INPUT' && !/^(text|search|url|email|)$/i.test(f.type || '')) return null;
  return f;
};

const readAs = (file, how) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    if (how === 'text') r.readAsText(file);
    else r.readAsDataURL(file);
  });

// foto grande fica leve antes de entrar no texto
const shrink = (dataUrl, max = 1600) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      if (k >= 1) return resolve(dataUrl);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });

const placeCaret = (x, y) => {
  const sel = window.getSelection();
  const range = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
  if (sel && range) {
    sel.removeAllRanges();
    sel.addRange(range);
  }
};

const insertIntoField = (field, text, x, y) => {
  if (field.isContentEditable) {
    field.focus();
    placeCaret(x, y);
    document.execCommand('insertText', false, text);
    return;
  }
  field.focus();
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  // setRangeText + evento de input: o React fica sabendo
  field.setRangeText(text, start, end, 'end');
  field.dispatchEvent(new Event('input', { bubbles: true }));
};

let installed = false;
export function installDropAnywhere() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  // arrastando arquivo por cima: deixa soltar (senão o navegador abre o arquivo)
  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e) || e.defaultPrevented) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = editableOf(e.target) ? 'copy' : 'none';
  });
  window.addEventListener('drop', async (e) => {
    if (!hasFiles(e)) return;
    if (e.defaultPrevented) return; // alguém (notas, Quadro, Kanban…) já cuidou
    e.preventDefault(); // nunca deixa a janela "abrir" o arquivo
    const field = editableOf(e.target);
    if (!field) return;
    const files = [...(e.dataTransfer.files || [])];
    const x = e.clientX;
    const y = e.clientY;
    for (const f of files) {
      try {
        if (isImageFile(f) && field.isContentEditable) {
          const src = await shrink(await readAs(f, 'url'));
          field.focus();
          placeCaret(x, y);
          document.execCommand('insertImage', false, src);
        } else if (isTextFile(f)) {
          insertIntoField(field, String(await readAs(f, 'text')), x, y);
        } else {
          // outro tipo: entra o nome do arquivo
          insertIntoField(field, f.name, x, y);
        }
      } catch {
        /* não deu para ler esse arquivo */
      }
    }
  });
}
