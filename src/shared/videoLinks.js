// =========================================================
// LINKS DE VÍDEO NAS NOTAS
// Endereço de vídeo escrito ou colado no texto (YouTube, Vimeo, TikTok,
// Instagram Reels, Twitch, .mp4…) vira link clicável. Clicando, pergunta
// se quer abrir no navegador.
// =========================================================
import { ask } from './Dialog.jsx';
import { openLink } from './desktop.js';
import { isNativeApp } from './saveFile.js';

const VIDEO_HOSTS =
  /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com|tiktok\.com|twitch\.tv|dailymotion\.com|dai\.ly|fb\.watch|kwai\.com|rumble\.com|bilibili\.com|odysee\.com|loom\.com|streamable\.com|vm\.tiktok\.com)$/i;
const VIDEO_PATHS = [
  [/(^|\.)instagram\.com$/i, /^\/(reel|reels|tv|p)\//i],
  [/(^|\.)facebook\.com$/i, /\/(watch|videos|reel)/i],
  [/(^|\.)(x|twitter)\.com$/i, /\/status\/\d+\/video/i],
  [/(^|\.)drive\.google\.com$/i, /\/file\//i]
];
const VIDEO_EXT = /\.(mp4|webm|mov|m4v|mkv|avi|ogv)(\?|#|$)/i;

/** É um link de vídeo? */
export function isVideoUrl(raw) {
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(u.protocol)) return false;
  const host = u.hostname.replace(/^www\.|^m\./i, '');
  if (VIDEO_HOSTS.test(host)) return true;
  if (VIDEO_PATHS.some(([h, p]) => h.test(host) && p.test(u.pathname))) return true;
  return VIDEO_EXT.test(u.pathname);
}

// com https://, com www. ou só o site de vídeo ("youtu.be/abc")
const BARE = String.raw`(?:m\.)?(?:youtube\.com|youtu\.be|vimeo\.com|(?:vm\.)?tiktok\.com|twitch\.tv|instagram\.com)\/`;
const URL_RE = new RegExp(String.raw`\b(?:https?:\/\/|www\.|${BARE})[^\s<>"'“”]+`, 'gi');
const MAYBE = new RegExp(String.raw`https?:\/\/|www\.|${BARE}`, 'i');
// tira pontuação do fim ("veja https://youtu.be/x." → sem o ponto)
const trimEnd = (s) => {
  let out = s.replace(/[.,;:!?…]+$/, '');
  // ")" só fica se tiver "(" dentro do link
  while (out.endsWith(')') && (out.match(/\(/g) || []).length < (out.match(/\)/g) || []).length) out = out.slice(0, -1);
  return out;
};
const fullUrl = (s) => (/^https?:\/\//i.test(s) ? s : `https://${s}`);

/** Transforma os endereços de vídeo do texto em links.
 *  force=false: não mexe no endereço que está sendo digitado (cursor encostado nele).
 *  Devolve quantos links criou. */
export function linkifyVideos(root, { force = false } = {}) {
  if (!root) return 0;
  const sel = window.getSelection();
  const caretNode = sel && sel.rangeCount && sel.isCollapsed && root.contains(sel.focusNode) ? sel.focusNode : null;
  const caretOff = caretNode ? sel.focusOffset : -1;
  let newCaret = null;
  let made = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && n.parentElement.closest('a, code, pre, [contenteditable="false"]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const t of nodes) {
    const text = t.nodeValue;
    if (!text || !MAYBE.test(text)) continue;
    const found = [];
    for (const m of text.matchAll(URL_RE)) {
      const url = trimEnd(m[0]);
      const start = m.index;
      const end = start + url.length;
      if (!isVideoUrl(url)) continue;
      if (!force && t === caretNode && caretOff >= start && caretOff <= end) continue; // ainda digitando
      found.push({ url, start, end });
    }
    if (!found.length) continue;
    const frag = document.createDocumentFragment();
    let pos = 0;
    const addText = (s, from) => {
      if (!s) return;
      const tn = document.createTextNode(s);
      frag.appendChild(tn);
      if (t === caretNode && caretOff >= from && caretOff <= from + s.length && !newCaret) newCaret = { node: tn, off: caretOff - from };
    };
    found.forEach(({ url, start, end }) => {
      addText(text.slice(pos, start), pos);
      const a = document.createElement('a');
      a.href = fullUrl(url);
      a.className = 'nr-video-link';
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = url;
      frag.appendChild(a);
      made += 1;
      pos = end;
    });
    addText(text.slice(pos), pos);
    t.replaceWith(frag);
  }
  if (newCaret && sel) {
    const r = document.createRange();
    r.setStart(newCaret.node, newCaret.off);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
  }
  return made;
}

/** Pergunta e abre o vídeo no navegador. */
export async function askOpenVideo(url) {
  const ok = await ask({
    icon: '🎬',
    title: 'Abrir o vídeo no navegador?',
    message: url,
    yes: 'Abrir no navegador',
    no: 'Cancelar'
  });
  if (!ok) return;
  // App de Android: o navegador do celular abre o link (sai do app)
  if (isNativeApp()) window.location.assign(url);
  else openLink(url);
}
