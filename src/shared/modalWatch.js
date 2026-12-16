// =========================================================
// 👀 "TEM JANELA ABERTA?" — liga html.orbe-has-modal
// A barra dos modos (Neurônios · Habilidades · Santuário) some enquanto
// uma janela está aberta. Antes isso era uma regra de CSS com :has(), e
// às vezes, depois de muito tempo no Neurônios ou no Santuário, o
// navegador não a recalculava: a barra ficava escondida até abrir outra
// janela. Aqui a conta é feita em JS, só com janelas VISÍVEIS (um fundo
// esquecido e invisível não esconde mais a barra), a cada mudança na
// tela (trocar de modo também mexe nela) e de tempos em tempos.
// =========================================================
const SEL = '.modal-backdrop, .ui-dialog-backdrop';

const visible = (el) => {
  if (!el.isConnected || !el.getClientRects().length) return false;
  const cs = getComputedStyle(el);
  // (a opacidade não conta: as janelas entram com animação a partir do 0)
  return cs.visibility !== 'hidden' && cs.display !== 'none';
};

let installed = false;
export function installModalWatch() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const html = document.documentElement;
  let queued = false;
  const check = () => {
    queued = false;
    const open = [...document.querySelectorAll(SEL)].some(visible);
    if (html.classList.contains('orbe-has-modal') !== open) html.classList.toggle('orbe-has-modal', open);
  };
  const soon = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(check);
  };
  const start = () => {
    check();
    new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
    // voltar para a aba e de tempos em tempos (garantia); trocar de modo já mexe na tela
    document.addEventListener('visibilitychange', soon);
    window.addEventListener('focus', soon);
    setInterval(check, 1500);
  };
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
}
