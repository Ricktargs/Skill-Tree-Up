// =========================================================
// APARÊNCIA GERAL (vale para Neurônios, Santuário, Habilidades, Kanban…)
//   style:  'padrao' (limpo, preto e branco — o padrão) | 'gamificado'
//           (o catálogo de temas de jogo: Neon, Pastéis, Cosmos…)
//   accent: cor de destaque do Padrão ('neutro' = branco/preto)
//   dark:   modo noturno (o padrão; o botão ☀/🌙 troca)
// Aplicado como atributos no <html>: data-ui-style, data-ui-dark,
// data-ui-light (e data-ui-theme='gamificado', a base de tudo)
// =========================================================
import { useSyncExternalStore } from 'react';
import { NANQUIM_THEMES, nanquimVars, getNanquimTheme } from './nanquimThemes.js';

// O Nanquim saiu: o programa usa só o visual Gameficado
export const VISUAL_THEMES = [{ id: 'gamificado', name: 'Gameficado', desc: 'O visual de jogo original das Habilidades' }];

const DARK_KEY = 'eu-sou-arvore-theme'; // a mesma chave que a Árvore já usava
const STYLE_KEY = 'ui_style_v1';
const ACCENT_KEY = 'ui_padrao_accent_v1';

// Destaques do Padrão: a base continua neutra (cinza/preto/branco)
export const PADRAO_ACCENTS = [
  { id: 'neutro', name: 'Neutro', dark: '#e4e4e7', light: '#18181b' },
  { id: 'azul', name: 'Azul', dark: '#60a5fa', light: '#2563eb' },
  { id: 'verde', name: 'Verde', dark: '#4ade80', light: '#16a34a' },
  { id: 'roxo', name: 'Roxo', dark: '#a78bfa', light: '#7c3aed' },
  { id: 'ambar', name: 'Âmbar', dark: '#fbbf24', light: '#b45309' },
  { id: 'rosa', name: 'Rosa', dark: '#f472b6', light: '#db2777' },
  { id: 'vermelho', name: 'Vermelho', dark: '#f87171', light: '#dc2626' }
];
// quem nunca escolheu fica nos temas (padrão do projeto: 📼 Fita VHS); "padrao" = os tons "Preto e …"
const validStyle = (v) => (v === 'padrao' ? 'padrao' : 'gamificado');
const validAccent = (id) => (PADRAO_ACCENTS.some((a) => a.id === id) ? id : 'neutro');
const VISUAL_KEY = 'ui_visual_theme_v1';
const NQ_KEY = 'ui_nanquim_theme_v1';
const validNq = (id) => (NANQUIM_THEMES.some((t) => t.id === id) ? id : 'classico');

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    // sem armazenamento: vale só nesta aba
  }
};

const readState = () => ({
  dark: read(DARK_KEY) !== 'light', // modo noturno é o padrão
  visual: 'gamificado',
  style: validStyle(read(STYLE_KEY)), // quem nunca escolheu fica no Fita VHS
  accent: validAccent(read(ACCENT_KEY)),
  nq: validNq(read(NQ_KEY))
});
let state = readState();

const listeners = new Set();

const apply = () => {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.setAttribute('data-ui-theme', state.visual);
  html.setAttribute('data-ui-style', state.style);
  html.setAttribute('data-ui-dark', String(state.dark));
  // modo claro: os temas Gameficados ganham a versão clara (light.generated.css)
  html.setAttribute('data-ui-light', String(!state.dark));
  // Tema do Nanquim: papel, tinta e aquarela como variáveis CSS
  html.setAttribute('data-nq-theme', state.nq);
  html.setAttribute('data-nq-follow', String(Boolean(getNanquimTheme(state.nq).follow)));
  Object.entries(nanquimVars(state.nq, state.dark)).forEach(([k, v]) => html.style.setProperty(k, v));
  html.style.colorScheme = state.dark ? 'dark' : 'light';
};
apply();

const set = (patch) => {
  state = { ...state, ...patch };
  write(DARK_KEY, state.dark ? 'dark' : 'light');
  write(VISUAL_KEY, state.visual);
  write(STYLE_KEY, state.style);
  write(ACCENT_KEY, state.accent);
  write(NQ_KEY, state.nq);
  apply();
  listeners.forEach((l) => l());
};

export const getUiTheme = () => state;
export const setDark = (dark) => set({ dark: Boolean(dark) });
export const toggleDark = () => set({ dark: !state.dark });
export const setVisual = (visual) => VISUAL_THEMES.some((t) => t.id === visual) && set({ visual });
// Padrão (limpo) ou Gameficado (temas de jogo)
export const setStyle = (style) => set({ style: validStyle(style) });
// Cor de destaque do Padrão (escolher uma já liga o Padrão)
export const setPadraoAccent = (id) => set({ accent: validAccent(id), style: 'padrao' });
export const getPadraoAccent = (id = state.accent) => PADRAO_ACCENTS.find((a) => a.id === id) || PADRAO_ACCENTS[0];
// Escolher um tema do Nanquim já liga o estilo Nanquim
export const setNanquimTheme = (id) => set({ nq: validNq(id) });

// Desfazer/refazer (Ctrl+Z) pode mudar as chaves por baixo: relê
export const reloadUiTheme = () => {
  state = readState();
  apply();
  listeners.forEach((l) => l());
};

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const subscribeUiTheme = subscribe;
export const useUiTheme = () => useSyncExternalStore(subscribe, getUiTheme);
