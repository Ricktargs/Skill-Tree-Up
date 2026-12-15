// =========================================================
// MODO CLARO PARA QUALQUER TEMA
// A partir das cores do tema (fundo escuro + destaque) monta uma
// versão clara: papel tingido com a cor do tema, letra escura
// e o destaque um pouco mais escuro para ter contraste.
// Essas cores entram nas variáveis --nq-* usadas pelo
// light.generated.css (traduções automáticas das cores do app).
// =========================================================
const toRgb = (hex) => {
  const m = String(hex || '').match(/#([0-9a-f]{3,8})/i);
  if (!m) return [30, 41, 59];
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => {
  const ra = toRgb(a);
  const rb = toRgb(b);
  return toHex(ra.map((v, i) => v + (rb[i] - v) * t));
};
const lum = (hex) => {
  const [r, g, b] = toRgb(hex).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Destaque mais escuro no claro (amarelo/ciano neon ficariam ilegíveis no papel). */
// luminância "de verdade" (a da regra de contraste)
const relLum = (hex) => {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function lightAccent(accent) {
  const l = lum(accent);
  let out = l > 0.55 ? mix(accent, '#000000', Math.min(0.5, (l - 0.4) * 0.9)) : l > 0.4 ? mix(accent, '#000000', 0.15) : accent;
  // garante leitura no papel claro (contraste ~4.5:1): escurece aos poucos
  for (let k = 1; k <= 12 && relLum(out) > 0.16; k++) out = mix(accent, '#000000', Math.min(0.85, 0.15 + k * 0.06));
  return out;
}

/** Destaque usado no modo claro (o Padrão tem o seu, escuro, já escolhido). */
export const accentLight = (theme) => (theme && theme.lightColor) || lightAccent((theme && theme.color) || '#38bdf8');

/** Variáveis --nq-* (e as --g-*) do modo claro para um tema. */
export function lightVars(theme) {
  const base = theme.base || theme.modalBg || '#1e293b';
  const accent = theme.color || '#38bdf8';
  // Padrão ("Preto e …"): papel neutro (cinza), sem o tom do destaque.
  // Os outros: o dia também segue as cores do tema — papel bem tingido
  // (campos de texto continuam brancos).
  const neutral = Boolean(theme.neutral);
  const tint = neutral ? '#7c7c84' : mix(base, accent, 0.5);
  const paper = mix(tint, '#ffffff', neutral ? 0.93 : 0.84);
  const paper2 = mix(tint, '#ffffff', neutral ? 0.87 : 0.76);
  const paper3 = mix(tint, '#ffffff', neutral ? 0.78 : 0.64);
  const ink = mix(base, '#000000', 0.55);
  const shade = toRgb(mix(base, '#000000', 0.45)).join(' ');
  return {
    '--nq-bg': mix(tint, '#ffffff', neutral ? 0.9 : 0.78),
    '--nq-paper': paper,
    '--nq-paper-2': paper2,
    '--nq-paper-3': paper3,
    '--nq-input': '#ffffff',
    '--nq-ink': ink,
    '--nq-ink-soft': mix(ink, '#ffffff', 0.18),
    '--nq-muted': mix(ink, '#ffffff', 0.42),
    '--nq-shade-rgb': shade,
    '--nq-line': `rgb(${shade} / 0.16)`,
    '--nq-line-strong': `rgb(${shade} / 0.28)`,
    '--nq-accent': accentLight(theme),
    '--nq-title': ink,
    '--nq-glow-rgb': shade,
    '--nq-mix-bright': '38%',
    '--nq-mix': '62%',
    // as cores do tema também em versão clara (Árvore, Neurônios e janelas)
    '--g-bg': neutral
      ? `radial-gradient(circle at 50% 30%, ${paper} 0%, ${paper3} 100%)`
      : `radial-gradient(circle at 50% 30%, ${mix(accent, '#ffffff', 0.72)} 0%, ${paper2} 45%, ${mix(tint, '#ffffff', 0.55)} 100%)`,
    '--g-modal': paper,
    '--g-box': paper2,
    '--g-border': neutral ? '#d9d9de' : mix(accent, '#ffffff', 0.3),
    '--g-accent': accentLight(theme)
  };
}

/** Padrão no modo noturno: as mesmas traduções do claro, em preto de verdade.
 *  "paper" é o mais escuro e "paper-3" o mais claro (igual ao original). */
export function darkNeutralVars(theme) {
  const accent = theme.color || '#e4e4e7';
  return {
    '--nq-bg': '#000000',
    '--nq-paper': '#000000',
    '--nq-paper-2': '#0e0e10',
    '--nq-paper-3': '#18181b',
    '--nq-input': '#0c0c0d',
    '--nq-ink': '#ececee',
    '--nq-ink-soft': '#d4d4d8',
    '--nq-muted': '#9b9ba4',
    // véus claros sobre o escuro; sombras pretas (sem brilho colorido)
    '--nq-shade-rgb': '255 255 255',
    // letra colorida no preto: quase a cor original (a tinta aqui é clara)
    '--nq-mix-bright': '82%',
    '--nq-mix': '80%',
    '--nq-glow-rgb': '0 0 0',
    '--nq-line': 'rgb(255 255 255 / 0.08)',
    '--nq-line-strong': 'rgb(255 255 255 / 0.14)',
    '--nq-accent': accent,
    '--nq-title': '#f4f4f5',
    '--g-bg': theme.bg || '#000000',
    '--g-modal': theme.modalBg || '#0a0a0b',
    '--g-box': theme.boxBg || '#121214',
    '--g-border': theme.border || '#26262a',
    '--g-accent': accent
  };
}
