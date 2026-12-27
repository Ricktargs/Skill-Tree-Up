// =========================================================
// 💾 GRAVAR UM POUCO DEPOIS, SEM PERDER A ÚLTIMA MUDANÇA
// Espera você parar de mexer para gravar. Se a janela fechar (ou o programa,
// ou vier um Ctrl+Z) antes disso, grava na hora o que faltava.
// =========================================================
import { useEffect, useRef } from 'react';

/** Junta as gravações: `later` agenda, `now` grava já o que estiver esperando. */
export function createSaver(ms) {
  let timer = null;
  let waiting = null;
  const now = () => {
    clearTimeout(timer);
    timer = null;
    const fn = waiting;
    waiting = null;
    if (fn) fn();
  };
  return {
    later: (fn) => {
      waiting = fn;
      clearTimeout(timer);
      timer = setTimeout(now, ms);
    },
    now,
    isWaiting: () => Boolean(waiting)
  };
}

/** Chama `now` quando o programa fecha, some da tela ou vai desfazer. Devolve o que tira os avisos. */
export function flushOnLeave(now) {
  if (typeof window === 'undefined') return () => {};
  const hidden = () => document.hidden && now();
  window.addEventListener('beforeunload', now);
  window.addEventListener('orbe-flush-saves', now);
  document.addEventListener('visibilitychange', hidden);
  return () => {
    window.removeEventListener('beforeunload', now);
    window.removeEventListener('orbe-flush-saves', now);
    document.removeEventListener('visibilitychange', hidden);
  };
}

export function useSaveLater(save, deps, ms = 350) {
  const ref = useRef(null);
  if (!ref.current) ref.current = createSaver(ms);
  useEffect(() => {
    ref.current.later(save);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- quem usa diz o que mudou
  }, deps);
  useEffect(() => {
    const s = ref.current;
    const off = flushOnLeave(s.now);
    return () => {
      off();
      s.now(); // fechou a janela: grava o que faltava
    };
  }, []);
}
