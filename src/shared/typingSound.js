import { keySound } from '../modes/arvore/lib/sound.js';
import { IS_TOUCH } from './touch.js';

// ⌨️ Som de teclado ao digitar em qualquer campo do programa (notas, tarefas, buscas…).
// Instalado uma vez, na janela e antes de tudo (alguns atalhos param a tecla no caminho). No celular/tablet não toca: o teclado
// da tela já tem o próprio som.
const TEXT_INPUTS = /^(text|search|email|url|tel|password|number|)$/i;
const BIG = { ' ': 'space', Enter: 'enter', Backspace: 'back', Delete: 'back', Tab: 'space' };

const isTypingField = (el) => {
  if (!el || el.disabled || el.readOnly) return false;
  if (el.isContentEditable || el.tagName === 'TEXTAREA') return true;
  return el.tagName === 'INPUT' && TEXT_INPUTS.test(el.getAttribute('type') || '');
};

const kindOf = (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return null; // atalhos (Ctrl+Z, Ctrl+B…) não fazem barulho
  if (BIG[e.key]) return BIG[e.key];
  if (e.key && (e.key.length === 1 || e.key === 'Dead')) return 'key';
  return null;
};

const down = new Map(); // tecla física → tipo (para tocar a subida da mesma tecla)

export function installTypingSound() {
  if (typeof window === 'undefined' || window.__orbeTypingSound || IS_TOUCH) return;
  window.__orbeTypingSound = true;
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat || e.isComposing || !isTypingField(e.target)) return;
      const kind = kindOf(e);
      if (!kind) return;
      down.set(e.code || e.key, kind);
      keySound(kind);
    },
    true
  );
  window.addEventListener(
    'keyup',
    (e) => {
      const id = e.code || e.key;
      const kind = down.get(id);
      if (!kind) return;
      down.delete(id);
      keySound(kind, true);
    },
    true
  );
  window.addEventListener('blur', () => down.clear());
}
