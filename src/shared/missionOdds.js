// Chances de diamantes das missões.
// Uma tabela de chances é uma lista de faixas { d: diamantes, w: peso }.
// Os pesos não precisam somar 100: a chance de cada faixa é w / soma(w).

export const DAILY_DEFAULT_ODDS = [
  { d: 1, w: 49 },
  { d: 2, w: 49 },
  { d: 5, w: 2 }
];

export const MILESTONE_DEFAULT_ODDS = [
  { d: 4, w: 49 },
  { d: 5, w: 49 },
  { d: 10, w: 2 }
];

export const normalizeOdds = (odds, fallback = DAILY_DEFAULT_ODDS) => {
  if (!Array.isArray(odds)) return fallback;
  const clean = odds
    .map((o) => ({
      d: Math.max(0, Math.min(999, Math.round(Number(o && o.d) || 0))),
      w: Math.max(0, Math.min(10000, Number(o && o.w) || 0))
    }))
    .filter((o) => o.d > 0 && o.w > 0);
  return clean.length ? clean : fallback;
};

export const rollOdds = (odds, fallback = DAILY_DEFAULT_ODDS) => {
  const list = normalizeOdds(odds, fallback);
  const total = list.reduce((s, o) => s + o.w, 0);
  let r = Math.random() * total;
  for (const o of list) {
    r -= o.w;
    if (r < 0) return o.d;
  }
  return list[list.length - 1].d;
};

// [{ d, w, pct }] ordenado por diamantes
export const oddsBreakdown = (odds, fallback = DAILY_DEFAULT_ODDS) => {
  const list = normalizeOdds(odds, fallback);
  const total = list.reduce((s, o) => s + o.w, 0) || 1;
  return list
    .map((o) => ({ ...o, pct: (o.w / total) * 100 }))
    .sort((a, b) => a.d - b.d);
};

export const expectedDiamonds = (odds, fallback) =>
  oddsBreakdown(odds, fallback).reduce((s, o) => s + (o.d * o.pct) / 100, 0);

export const sameOdds = (a, b) => {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  const k = (l) => [...l].sort((x, y) => x.d - y.d || x.w - y.w).map((o) => `${o.d}:${o.w}`).join('|');
  return k(a) === k(b);
};

export const fmtPct = (p) => {
  if (p >= 10 || Number.isInteger(p)) return `${Math.round(p)}%`;
  return `${p.toFixed(1).replace('.', ',')}%`;
};

// A maior faixa é a "rara" quando tem pouca chance
export const isRareReward = (diamonds, odds, fallback) => {
  const list = oddsBreakdown(odds, fallback);
  if (list.length < 2) return false;
  const top = list[list.length - 1];
  return diamonds >= top.d && top.pct <= 15;
};

// Modelos prontos no editor de chances
export const DAILY_PRESETS = [
  { icon: '📜', name: 'Padrão', odds: DAILY_DEFAULT_ODDS },
  { icon: '🎯', name: 'Sempre 1', odds: [{ d: 1, w: 100 }] },
  { icon: '⚖️', name: 'Equilibrado', odds: [{ d: 1, w: 34 }, { d: 2, w: 33 }, { d: 3, w: 33 }] },
  { icon: '🔥', name: 'Generoso', odds: [{ d: 2, w: 60 }, { d: 3, w: 35 }, { d: 6, w: 5 }] },
  { icon: '🎰', name: 'Arriscado', odds: [{ d: 1, w: 75 }, { d: 3, w: 17 }, { d: 10, w: 8 }] }
];
export const MILESTONE_PRESETS = [
  { icon: '🏔️', name: 'Padrão', odds: MILESTONE_DEFAULT_ODDS },
  { icon: '🎯', name: 'Sempre 5', odds: [{ d: 5, w: 100 }] },
  { icon: '👑', name: 'Épico', odds: [{ d: 8, w: 60 }, { d: 10, w: 35 }, { d: 20, w: 5 }] },
  { icon: '🎰', name: 'Arriscado', odds: [{ d: 3, w: 60 }, { d: 6, w: 30 }, { d: 15, w: 10 }] }
];

// Diferença entre o mínimo e o máximo: "4–5" ou "10"
export const oddsRange = (odds, fallback) => {
  const l = oddsBreakdown(odds, fallback);
  const lo = l[0].d;
  const hi = l[l.length - 1].d;
  return lo === hi ? `${lo}` : `${lo}–${hi}`;
};
