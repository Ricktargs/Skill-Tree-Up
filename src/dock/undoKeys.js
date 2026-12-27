// Ctrl+Z / Ctrl+Y nas janelas soltas (Notas, Kanban, Organizador, Rotinas, Tarefas, Flashcards).
// Dentro do programa quem faz isto é o App; aqui, sem ele, o atalho não fazia nada.
import { globalRedo, globalUndo } from '../atualizacao2_0/GlobalUndo.js';

export function installUndoKeys() {
  window.addEventListener(
    'keydown',
    (e) => {
      const key = (e.key || '').toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || e.altKey || (key !== 'z' && key !== 'y')) return;
      if (document.querySelector('.is-backdrop, .px-head')) return; // editor de imagem: o desfazer é dele
      const el = document.activeElement;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (typing && !(el.closest && el.closest('.nr-text'))) return; // campo de texto: o do próprio campo
      e.preventDefault();
      e.stopPropagation();
      const redo = key === 'y' || e.shiftKey;
      // planilha dentro do Organizador: o desfazer é o dela
      if (document.querySelector('.pl-embed')) {
        window.dispatchEvent(new CustomEvent(redo ? 'pl-redo' : 'pl-undo'));
        return;
      }
      window.dispatchEvent(new Event('orbe-flush-saves')); // grava já o que estava esperando
      if (redo) globalRedo();
      else globalUndo();
    },
    true
  );
}
