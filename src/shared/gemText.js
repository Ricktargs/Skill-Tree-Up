// =========================================================
// 💎 → diamante do ORBE-G em qualquer texto da tela
// Recompensas, missões, loja, hábitos, histórico… escrevem "💎" no meio do
// texto. Aqui, cada 💎 que aparece na tela vira o desenho do diamante
// (o mesmo do botão de Diamantes, com o reflexo e os brilhinhos).
// Como funciona sem brigar com o React: o nó de texto original fica com
// o pedaço antes do primeiro 💎 e os pedaços seguintes entram logo depois
// dele (marcados). Se o React mudar o texto, ele é refeito; se o React
// tirar o texto da tela, os pedaços marcados saem junto.
// Fica de fora: campos de digitação, editores (contenteditable), dicas
// (title), a tabela de emojis e o próprio SVG.
// =========================================================
import './diamondIcon.css';

const GEM = '\u{1F48E}';
const SKIP = 'input, textarea, select, option, script, style, svg, [contenteditable=""], [contenteditable="true"], .EmojiPickerReact, .no-gem';

// o mesmo desenho do DiamondIcon, como imagem (as animações rodam dentro dela)
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<style>
.s{transform-box:fill-box;transform-origin:center;animation:t 2.6s ease-in-out infinite}
.s2{animation-delay:1.3s}
.w{animation:w 4.2s ease-in-out infinite}
@keyframes t{0%,100%{transform:scale(.55);opacity:.35}50%{transform:scale(1.1) rotate(45deg);opacity:1}}
@keyframes w{0%,55%{transform:translateX(0) skewX(-20deg)}85%,100%{transform:translateX(110px) skewX(-20deg)}}
@media (prefers-reduced-motion:reduce){.s,.w{animation:none}}
</style>
<defs>
<linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0fbff"/><stop offset="1" stop-color="#8fdcfb"/></linearGradient>
<linearGradient id="c2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bdeeff"/><stop offset="1" stop-color="#47c2f5"/></linearGradient>
<linearGradient id="p1" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#9be3fd"/><stop offset="1" stop-color="#2aa7e6"/></linearGradient>
<linearGradient id="p2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ccdf8"/><stop offset="1" stop-color="#1784c9"/></linearGradient>
<linearGradient id="p3" x1="1" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#2f9fe0"/><stop offset="1" stop-color="#0b5d9a"/></linearGradient>
<linearGradient id="sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="k"><path d="M17 13 L47 13 L59 25 L32 58 L5 25 Z"/></clipPath>
</defs>
<g stroke="#0a4f80" stroke-width="1.1" stroke-linejoin="round" stroke-opacity=".55">
<path d="M5 25 L17 13 L24 25 Z" fill="url(#c)"/><path d="M17 13 L32 13 L24 25 Z" fill="#dff6ff"/><path d="M32 13 L40 25 L24 25 Z" fill="url(#c2)"/><path d="M32 13 L47 13 L40 25 Z" fill="#9fe2fd"/><path d="M47 13 L59 25 L40 25 Z" fill="#5ccdf8"/>
<path d="M5 25 L24 25 L32 58 Z" fill="url(#p1)"/><path d="M24 25 L40 25 L32 58 Z" fill="url(#p2)"/><path d="M40 25 L59 25 L32 58 Z" fill="url(#p3)"/>
</g>
<path d="M11 23 L18 15 L20 17 L14 24 Z" fill="#fff" opacity=".75"/>
<path d="M17 13 L47 13 L59 25 L32 58 L5 25 Z" fill="none" stroke="#0a4f80" stroke-width="1.6" stroke-linejoin="round"/>
<g clip-path="url(#k)"><rect class="w" x="-30" y="0" width="16" height="64" fill="url(#sh)"/></g>
<path class="s" d="M52 3 Q53.1 6.9 57 8 Q53.1 9.1 52 13 Q50.9 9.1 47 8 Q50.9 6.9 52 3Z" fill="#fff"/>
<path class="s s2" d="M9 34.6 Q9.7 37.3 12.4 38 Q9.7 38.7 9 41.4 Q8.3 38.7 5.6 38 Q8.3 37.3 9 34.6Z" fill="#e0f7ff"/>
</svg>`;
export const GEM_SRC = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG)}`;

const owners = new WeakMap(); // nó de texto → pedaços que ele ganhou
const mine = new WeakMap(); // nó de texto → o valor que NÓS colocamos (não é mudança do React)
const makeGem = () => {
  const img = document.createElement('img');
  img.src = GEM_SRC;
  img.alt = GEM;
  img.className = 'orbe-gem';
  img.draggable = false;
  img.setAttribute('data-gem', '1');
  return img;
};

function clearExtras(node) {
  const extras = owners.get(node);
  if (extras) extras.forEach((n) => n.parentNode && n.parentNode.removeChild(n));
  owners.delete(node);
}

function processText(node) {
  const text = node.nodeValue;
  if (!text || text.indexOf(GEM) < 0) return;
  const parent = node.parentElement;
  if (!parent || parent.closest(SKIP)) return;
  clearExtras(node);
  const parts = text.split(GEM);
  const extras = [];
  let after = node;
  parts.slice(1).forEach((piece) => {
    const gem = makeGem();
    extras.push(gem);
    after.parentNode.insertBefore(gem, after.nextSibling);
    after = gem;
    if (piece) {
      const t = document.createTextNode(piece);
      t.__gemPiece = true;
      extras.push(t);
      after.parentNode.insertBefore(t, after.nextSibling);
      after = t;
    }
  });
  owners.set(node, extras);
  mine.set(node, parts[0]);
  node.nodeValue = parts[0]; // o React continua dono deste nó
}

function scan(root) {
  if (!root) return;
  if (root.nodeType === 3) {
    if (!root.__gemPiece) processText(root);
    return;
  }
  if (root.nodeType !== 1 || root.matches(SKIP)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (!n.__gemPiece && n.nodeValue && n.nodeValue.indexOf(GEM) >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)
  });
  const list = [];
  while (walker.nextNode()) list.push(walker.currentNode);
  list.forEach(processText);
}

let installed = false;
export function installGemText() {
  if (installed || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  installed = true;
  const obs = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') {
        const n = m.target;
        if (n.__gemPiece || n.nodeValue === mine.get(n)) continue;
        // o React mudou o texto: refaz (ou só limpa, se o 💎 saiu)
        if (n.nodeValue && n.nodeValue.indexOf(GEM) >= 0) processText(n);
        else if (owners.has(n) && n.nodeValue !== m.oldValue) clearExtras(n);
      } else {
        m.removedNodes.forEach((n) => {
          if (n.nodeType === 3) clearExtras(n);
        });
        m.addedNodes.forEach((n) => scan(n));
      }
    }
  });
  const start = () => {
    scan(document.body);
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, characterDataOldValue: true });
  };
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
}
