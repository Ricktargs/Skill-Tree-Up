// =========================================================
// 📱 TELA INICIAL DO CELULAR (só em telas pequenas, em pé e deitado)
// No celular os botões espalhados (topo, cantos, barra de modos) somem e
// tudo fica aqui no centro, em 3 listas. Os modos (Habilidades, Neurônios,
// Santuário) abrem na tela toda com um botão "Início" para voltar; as
// ferramentas abrem por cima, em tela cheia. PC e tablet: nada muda.
// Cada botão daqui aperta o botão original (que continua no app, escondido),
// então tudo funciona igual (atalhos, contadores, permissões).
// =========================================================
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import './mobileHub.css';
import { setMode, useMode } from '../modes/modeState.js';

export const MOBILE_MQ = '(max-width: 760px), (max-height: 520px) and (orientation: landscape)';
const mql = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(MOBILE_MQ) : null;
export const useMobile = () =>
  useSyncExternalStore(
    (f) => {
      if (!mql) return () => {};
      mql.addEventListener('change', f);
      return () => mql.removeEventListener('change', f);
    },
    () => Boolean(mql && mql.matches)
  );

/* ---------- hub aberto ou não ---------- */
let hubOpen = true; // o celular abre na tela inicial
const subs = new Set();
export const setHubOpen = (v) => {
  hubOpen = Boolean(v);
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('mh-hub-open', hubOpen);
  subs.forEach((f) => f());
};
const useHubOpen = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => hubOpen);

// aperta o botão original (o primeiro que existir)
const press = (sel) => {
  const el = sel.split('|').map((s) => document.querySelector(s.trim())).find(Boolean);
  if (el) el.click();
  return Boolean(el);
};
const iconOf = (sel) => {
  const el = sel.split('|').map((s) => document.querySelector(s.trim())).find(Boolean);
  const svg = el && el.querySelector('svg, img');
  return svg ? svg.outerHTML : '';
};

const MODES = [
  { id: 'skills', label: 'Habilidades', d: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z' },
  { id: 'neuronios', label: 'Neurônios', d: 'M7 7a3 3 0 1 0 0 .01 M17 6a2.5 2.5 0 1 0 0 .01 M12 17a3 3 0 1 0 0 .01 M18.5 15a2 2 0 1 0 0 .01 M9.3 8.6l1.9 5.6 M14.6 7.3l-1.8 6.8 M15 17l1.9-1' },
  { id: 'arvore', label: 'Santuário', d: 'M12 21v-6 M12 15c-4 0-6.5-2.6-6.5-5.6 0-3 2.6-5.9 6.5-5.9s6.5 2.9 6.5 5.9c0 3-2.5 5.6-6.5 5.6z M8.5 21h7' }
];

const LISTS = [
  {
    title: 'Dia a dia',
    items: [
      ['Missões', '[title^="Missões Diárias"]'],
      ['Hábitos', '.habits-btn'],
      ['Tarefas', '.dock-tasks'],
      ['Pomodoro', '[title^="Pomodoro (R)"]'],
      ['Organizador', '.mode-planilha'],
      ['Espelho', '.espelho-btn']
    ]
  },
  {
    title: 'Estudo e ideias',
    items: [
      ['Notas', '.notes-fab'],
      ['Flashcards', '.dock-flash'],
      ['Biblioteca', '.estudos-btn'],
      ['Kanban', '.mode-kanban'],
      ['Quadro', '.mode-quadro'],
      ['Organizar', '[title^="Organizar habilidades"] | [title^="Layout do Santuário"] | [title^="Mapa dos neurônios"]']
    ]
  },
  {
    title: 'Você e o app',
    items: [
      ['Perfil', '[title^="Alternar / Gerenciar Perfis"]'],
      ['Conquistas', '.mode-conquistas'],
      ['Estatísticas', '.mode-estatisticas'],
      ['Jogos', '.mode-videogame'],
      ['Loja', '.shop-mini-btn'],
      ['Tema', '[title^="Customizar Tema"]'],
      ['Som', '.sq-wrap > .top-icon-button'],
      ['Dia / noite', '[title="Modo diurno"] | [title="Modo noturno"]'],
      ['Configurações', '[title^="Configurações"]']
    ]
  }
];

function Hub() {
  const mode = useMode();
  // os ícones vêm dos botões originais (mesmo desenho do app); espera eles existirem
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setTick((n) => n + 1), 400);
    return () => clearTimeout(t);
  }, [mode]);
  // mesmo fundo da tela do app (segue o tema)
  const screen = typeof document !== 'undefined' && document.querySelector('.app-screen');
  const bg = screen ? getComputedStyle(screen).backgroundColor : '';
  return createPortal(
    <div className="mh-hub" role="navigation" aria-label="Início" style={bg && bg !== 'rgba(0, 0, 0, 0)' ? { background: bg } : undefined}>
      <header className="mh-head">
        <img src="./icon.svg" alt="" className="mh-logo" />
        <div>
          <b>ORBE-G</b>
          <small>Para onde vamos?</small>
        </div>
      </header>
      <div className="mh-modes">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`mh-mode ${mode === m.id ? 'on' : ''}`}
            onClick={() => {
              setMode(m.id);
              setHubOpen(false);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={m.d} />
            </svg>
            <span>{m.label}</span>
          </button>
        ))}
      </div>
      <div className="mh-lists">
        {LISTS.map((list) => (
          <section key={list.title} className="mh-list">
            <h4>{list.title}</h4>
            <div className="mh-grid">
              {list.items.map(([label, sel]) => {
                const icon = iconOf(sel);
                return (
                  <button key={label} type="button" className="mh-item" onClick={() => press(sel)}>
                    <span className="mh-ic" dangerouslySetInnerHTML={{ __html: icon }} />
                    <span className="mh-label">{label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>,
    document.body
  );
}

export default function MobileHub() {
  const mobile = useMobile();
  const open = useHubOpen();
  useEffect(() => {
    document.documentElement.classList.toggle('mh-mobile', mobile);
    document.documentElement.classList.toggle('mh-hub-open', mobile && open);
  }, [mobile, open]);
  if (!mobile) return null;
  if (open) return <Hub />;
  // num modo: botão para voltar à tela inicial
  return createPortal(
    <button type="button" className="mh-home" onClick={() => setHubOpen(true)} aria-label="Voltar para o início">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 5h6v6H4z M14 5h6v6h-6z M4 15h6v6H4z M14 15h6v6h-6z" />
      </svg>
      Início
    </button>,
    document.body
  );
}
