// =========================================================
// ITENS DO INVENTÁRIO (24 × 24, contorno escuro, luz de cima à esquerda)
// No mesmo capricho do cenário: metal, madeira e folhas com volume.
// Cada função pinta numa grade; pixelIcons.jsx transforma em imagem.
// =========================================================
import { STONE } from './stoneTones.js';

const OUT = '#24160d';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const STEEL = ['#3b4454', '#667287', '#98a5b8', '#cdd7e3', '#f8fbff'];
const GOLD = ['#7c4a08', '#b57a0c', '#e6ad1c', '#fcd94a', '#fff6bd'];
const LEAF = ['#14532d', '#1f7a3a', '#35a24a', '#6fcf5f', '#b8f08c'];
const TIMBER = ['#4b2e14', '#6f4522', '#94602f', '#bb8244', '#dcab69'];
const VIOLET = ['#3b1470', '#6326b0', '#8f4be0', '#c08bfa', '#f3e4ff'];

// `k`: pinta o mesmo desenho menor (0.75 = 18 × 18), sem perder os quadradinhos
function grid(k = 1) {
  const n = Math.ceil(24 * k);
  const p = new Array(n * n).fill(null);
  const set = (x, y, c) => {
    x = Math.round(x * k);
    y = Math.round(y * k);
    if (x >= 0 && y >= 0 && x < n && y < n) p[y * n + x] = c;
  };
  const get = (x, y) => (x >= 0 && y >= 0 && x < n && y < n ? p[y * n + x] : null);
  const A = {
    n, p, set, get,
    box: (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); },
    // bola com volume (`rot` gira a elipse)
    ball: (cx, cy, rx, ry, T, rot = 0) => {
      const R = Math.max(rx, ry) + 1;
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      for (let y = Math.floor(cy - R); y <= cy + R; y++)
        for (let x = Math.floor(cx - R); x <= cx + R; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const u = (dx * c + dy * s) / rx;
          const v = (-dx * s + dy * c) / ry;
          if (u * u + v * v > 1) continue;
          const l = -(dx / rx) * 0.55 - (dy / ry) * 0.8;
          set(x, y, T[clamp(Math.round(2 + l * 2.1), 0, 4)]);
        }
    },
    // bastão de (x0,y0) a (x1,y1), com espessura de w0 a w1
    rod: (x0, y0, x1, y1, w0, w1, T) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const nx = -(y1 - y0) / len;
      const ny = (x1 - x0) / len;
      const lit = nx * -0.55 + ny * -0.8 > 0 ? 1 : -1;
      for (let i = 0; i <= len * 2; i++) {
        const k = i / (len * 2);
        const w = w0 + (w1 - w0) * k;
        for (let q = -w / 2; q <= w / 2; q += 0.4) set(x0 + (x1 - x0) * k + nx * q, y0 + (y1 - y0) * k + ny * q, T[clamp(Math.round(2 + ((q * lit) / Math.max(1, w / 2)) * 1.7), 0, 4)]);
      }
    },
    // desenho em letras
    map: (x0, y0, rows, pal) => rows.forEach((row, j) => [...row].forEach((ch, i) => pal[ch] && set(x0 + i, y0 + j, pal[ch]))),
    outline: (c = OUT) => {
      const add = [];
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!get(x, y) && (get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1))) add.push([x, y]);
      add.forEach(([x, y]) => (p[y * n + x] = c));
      return A;
    }
  };
  return A;
}
const leaf = (g, x, y, len, ang, T = LEAF) => {
  for (let i = 0; i <= len; i += 0.5) {
    const w = Math.sin((i / len) * Math.PI) * len * 0.27;
    for (let q = -w; q <= w; q += 0.5) g.set(x + Math.cos(ang) * i - Math.sin(ang) * q, y + Math.sin(ang) * i + Math.cos(ang) * q, Math.abs(q) < 0.4 ? T[1] : q < 0 ? T[3] : T[2]);
  }
};

// orbe ainda bloqueado: apagado, com um cadeado
const sleepingOrb = (g, glow) => {
  g.ball(12, 11, 8.6, 8.6, ['#252a36', '#363d4d', '#4c5568', '#67718a', '#96a1b8']);
  [[6, 8], [7, 6], [9, 4], [17, 14], [16, 16], [14, 18]].forEach(([x, y]) => g.set(x, y, glow));
  g.box(8, 12, 9, 7, OUT);
  g.box(9, 13, 7, 5, GOLD[2]);
  g.box(9, 13, 7, 1, GOLD[3]);
  g.box(9, 17, 7, 1, GOLD[1]);
  g.box(12, 14, 1, 3, OUT);
  [[9, 11], [9, 10], [10, 9], [11, 8], [12, 8], [13, 8], [14, 9], [15, 10], [15, 11]].forEach(([x, y]) => g.set(x, y, '#cdd7e3'));
};

/* ---------- colheitas ---------- */
const crops = {
  cenoura: (g) => {
    g.rod(15, 9, 4, 20, 8, 1.5, ['#9a3412', '#d9520f', '#f5751b', '#fd9f4e', '#ffd0a0']);
    [[13, 11], [10, 12], [10, 15], [7, 16]].forEach(([x, y]) => { g.set(x, y, '#c2410c'); g.set(x + 1, y + 1, '#c2410c'); });
    [-1.9, -1.2, -0.55, 0].forEach((a, i) => leaf(g, 16, 8, 7 + (i % 2), a));
  },
  batata: (g) => {
    g.ball(12, 13, 9.5, 5.6, ['#5b1a34', '#83294b', '#ab3f63', '#cc6c85', '#eda9b4'], -0.45);
    [[7, 15], [12, 11], [16, 12], [11, 16]].forEach(([x, y]) => { g.set(x, y, '#5b1a34'); g.set(x + 1, y, '#83294b'); });
    g.set(3, 18, '#83294b');
    g.set(21, 8, '#83294b');
    // fatia laranja
    g.ball(17, 17.5, 4, 3.4, ['#c2570c', '#ee8524', '#f9a640', '#fcc672', '#fde5ae']);
  },
  trigo: (g) => {
    const T = ['#8a5a0a', '#c48a14', '#ecb92c', '#fbdc66', '#fff4b8'];
    [[7, -0.35], [12, 0], [17, 0.35]].forEach(([x, a]) => {
      g.rod(12 + (x - 12) * 0.2, 21, x + a * 3, 6, 1, 1, T);
      for (let k = 0; k < 5; k++) [-1, 1].forEach((s) => g.ball(x + a * (5 - k * 2) + s * 1.7 - (k === 4 ? s : 0), 3 + k * 2.4, 1.6, 1.7, T));
      g.ball(x + a * 6, 2, 1.2, 1.8, T);
    });
    g.rod(12, 16, 12, 22, 6, 9, T);
    [9, 12, 15].forEach((x) => g.box(x, 17, 1, 5, T[1]));
    g.box(8, 15, 9, 3, '#b43a4a');
    g.box(8, 15, 9, 1, '#e76a7a');
  },
  arroz: (g) => {
    g.ball(12, 10.5, 8.5, 5.5, ['#c5cbd6', '#dfe4ec', '#f4f6fa', '#ffffff', '#ffffff']);
    [[8, 8], [11, 6], [15, 8], [13, 10], [9, 11], [17, 10], [6, 10]].forEach(([x, y]) => { g.set(x, y, '#c5cbd6'); g.set(x + 1, y, '#ffffff'); });
    const B = ['#173a78', '#2456a6', '#3676cf', '#6fa5ec', '#bcd9ff'];
    for (let j = 0; j < 9; j++) { const w = Math.round(10 * Math.sqrt(1 - (j / 9.5) ** 2)); for (let i = -w; i <= w; i++) g.set(12 + i, 12 + j, B[j === 0 ? 4 : i < -w * 0.5 ? 3 : i > w * 0.45 ? 1 : 2]); }
    for (let i = -8; i <= 8; i++) g.set(12 + i, 15 + (Math.abs(i) % 4 < 2 ? 0 : 1), '#ffffff');
    g.box(8, 20, 9, 2, B[1]);
  },
  tomate: (g) => {
    g.ball(12, 14, 9.4, 7.8, ['#7f1220', '#b91c26', '#e2322f', '#f76a57', '#ffb9a6']);
    g.box(7, 10, 2, 2, '#ffe3d8');
    [-2.9, -2.1, -1, -0.25, 0.7, 2.4].forEach((a) => leaf(g, 12, 7, 6, a));
    g.rod(12, 7, 13, 3, 2, 1.4, LEAF);
  }
};

/* ---------- pedras ---------- */
function ore(gem) {
  return (g) => {
    const C = gem === 'carvao' ? ['#0c0f16', '#1b2130', '#2c3445', '#48526a', '#75819c'] : STONE[gem === 'pedra' ? 2 : 0];
    for (let y = -9; y <= 8; y++)
      for (let x = -11; x <= 11; x++) {
        const a = Math.atan2(y, x);
        if (Math.hypot(x / 10.5, y / 8.4) / (1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5)) > 1) continue;
        const k = y < -2 + x * 0.35 ? (x < 0 ? 4 : 3) : x > 4 + y * 0.3 ? 1 : 2;
        g.set(12 + x, 13 + y, y > 5 ? C[1] : C[k]);
      }
    const T = { ferro: ['#7b6a62', '#b9a79c', '#e6d9cf', '#fff8f1'], cobre: ['#8a3a12', '#d9652a', '#fb9a5b', '#ffd9b8'], ouro: ['#93640a', '#e0a214', '#fdd943', '#fff7bf'], ametista: ['#4c1d95', '#8b3fe8', '#c08bfa', '#f5e8ff'] }[gem];
    if (!T) {
      [[8, 9], [15, 11], [11, 16]].forEach(([x, y]) => { g.set(x, y, C[0]); g.set(x + 1, y + 1, C[0]); g.set(x + 2, y + 1, C[4]); });
      return;
    }
    // cristais ou pepitas encravadas
    const tall = gem === 'ametista';
    [[8, 10, 3], [15, 9, 2], [12, 15, 3], [18, 14, 2], [6, 15, 2]].forEach(([x, y, r]) => {
      for (let j = -r - (tall ? 3 : 0); j <= r; j++) { const w = tall ? Math.min(r - 1, j + r + 3) : Math.round(Math.sqrt(r * r - j * j)); for (let i = -w; i <= w; i++) g.set(x + i, y + j, Math.abs(i) === w && i > 0 ? T[0] : i < 0 ? (j < 0 ? T[3] : T[2]) : T[1]); }
    });
  };
}

/* ---------- ferramentas e armas ---------- */
const shaft = (g, x0, y0, x1, y1, w = 3) => g.rod(x0, y0, x1, y1, w, w, TIMBER);
const gem = (g, cx, cy, r, T) => {
  for (let y = -r; y <= r; y++) { const w = r - Math.abs(y); for (let x = -w; x <= w; x++) g.set(cx + x, cy + y, x < 0 ? (y < 0 ? T[4] : T[3]) : y < 0 ? T[2] : T[1]); }
};
const ART = {
  pick: (g) => {
    shaft(g, 4, 21, 16, 8);
    g.box(4, 19, 2, 2, '#7a2f24');
    for (let a = 0; a <= 60; a++) {
      const t = -2.75 + (a / 60) * 2.75;
      const w = 1 + Math.sin((a / 60) * Math.PI) * 2;
      for (let q = -w; q <= w; q += 0.5) g.set(10.5 + Math.cos(t + 0.55) * (11 + q), 14 + Math.sin(t + 0.55) * (11 + q), STEEL[q > w * 0.4 ? 4 : q > -0.4 ? 3 : q > -w * 0.6 ? 2 : 1]);
    }
    g.rod(14, 6, 18, 10, 4, 4, GOLD);
  },
  axe: (g) => {
    shaft(g, 5, 22, 15, 4);
    g.box(5, 19, 2, 2, '#7a2f24');
    for (let y = 2; y <= 14; y++) { const k = Math.abs(y - 8) / 6; const e = 21 - Math.round(k * k * 2); for (let x = 14 - (y >> 2); x <= e; x++) if (x > 13 + (1 - k) * -1 + k * 3.4) g.set(x, y, x >= e - 1 ? STEEL[4] : x >= e - 3 ? STEEL[3] : y < 7 ? STEEL[2] : STEEL[1]); }
    g.rod(10, 6, 15, 8, 4, 4, STEEL);
    g.set(13, 7, GOLD[3]);
  },
  rod: (g) => {
    g.rod(3, 21, 19, 3, 2.4, 1, TIMBER);
    g.rod(3, 21, 8, 15.5, 3.4, 3, ['#7a2f24', '#9d4433', '#bf5f47', '#d98a6c', '#f0b79c']);
    g.ball(10, 17, 2.6, 2.6, STEEL);
    g.set(10, 17, OUT);
    ART.rodLine(g);
  },
  // linha e boia (somem da mão enquanto pesca)
  rodLine: (g) => {
    for (let y = 4; y < 14; y++) g.set(20 + Math.round(Math.sin(y * 0.5) * 0.6), y, '#e2e8f0');
    g.ball(20, 16, 2, 2, ['#991b1b', '#c81e2b', '#ef4444', '#ffffff', '#ffffff']);
    g.box(20, 19, 1, 3, STEEL[2]);
    g.set(19, 21, STEEL[2]);
  },
  rodBare: (g) => {
    const line = ART.rodLine;
    ART.rodLine = () => {};
    ART.rod(g);
    ART.rodLine = line;
  },
  can: (g) => {
    const T = ['#1c4d4a', '#2a746c', '#3f9d90', '#74c9b8', '#c3f1e4'];
    for (let y = 9; y <= 20; y++) for (let x = 7; x <= 17; x++) g.set(x, y, T[y < 11 ? 4 : x < 9 ? 3 : x < 11 ? 4 : x > 15 ? 1 : 2]);
    g.box(7, 14, 11, 1, GOLD[2]);
    g.box(7, 19, 11, 1, T[0]);
    g.rod(8, 18, 2, 8, 2.6, 2, T);
    g.rod(0.6, 9, 4.4, 6, 2, 2, GOLD);
    for (let a = 0; a <= 30; a++) { const t = -1.5 + (a / 30) * 2.9; g.set(17 + Math.cos(t) * 4.6, 14 + Math.sin(t) * 5, T[2]); g.set(17 + Math.cos(t) * 5.4, 14 + Math.sin(t) * 5.6, T[1]); }
    for (let a = 0; a <= 24; a++) { const t = -Math.PI + (a / 24) * Math.PI; g.set(12 + Math.cos(t) * 4.5, 9 + Math.sin(t) * 5, T[1]); g.set(12 + Math.cos(t) * 4.5, 8.4 + Math.sin(t) * 5, T[3]); }
  },
  ring: (g) => {
    for (let a = 0; a < 140; a++) { const t = (a / 140) * Math.PI * 2; for (let q = 0; q < 3; q += 0.5) g.set(12 + Math.cos(t) * (5.4 + q), 15 + Math.sin(t) * (4.6 + q), GOLD[clamp(Math.round(2 + (-Math.cos(t) * 0.6 - Math.sin(t) * 0.8) * (q > 1.4 ? 2 : -1)), 0, 4)]); }
    g.box(8, 7, 9, 3, GOLD[1]);
    g.box(8, 7, 9, 1, GOLD[3]);
    gem(g, 12, 5, 4, VIOLET);
  },
  'orb:casa': (g) => {
    g.ball(12, 10, 9, 9, VIOLET);
    // casinha brilhando lá dentro
    g.map(8, 6, ['...w...', '..www..', '.wwwww.', 'wwwwwww', '.wywyw.', '.wwdww.', '.wwdww.'], { w: '#f3e4ff', y: '#fde047', d: '#6326b0' });
    g.box(6, 5, 2, 2, '#ffffff');
    [[4, 17], [18, 17]].forEach(([x, y]) => g.rod(x, y - 2, 12, 20, 2, 2, GOLD));
    g.box(7, 20, 11, 2, GOLD[2]);
    g.box(7, 20, 11, 1, GOLD[3]);
  },
  // cajado do mago: madeira retorcida segurando um cristal
  // orbes adormecidos: pedra fria, trancada, com só um fio da cor de cada um
  'orb:vento': (g) => sleepingOrb(g, '#7dd3c8'),
  'orb:brasa': (g) => sleepingOrb(g, '#f08a4b'),
  'weapon:wizard': (g) => {
    g.rod(4, 22, 14, 9, 2.6, 3, TIMBER);
    [[7, 18], [10, 14]].forEach(([x, y]) => { g.rod(x - 1, y - 1, x + 1.4, y + 1, 1.6, 1.6, GOLD); });
    for (let a = 0; a <= 40; a++) { const t = 2.4 + (a / 40) * 4.2; const w = 1.4 - (a / 40) * 0.8; for (let q = -w; q <= w; q += 0.5) g.set(16.5 + Math.cos(t) * (6 + q), 7 + Math.sin(t) * (6 + q), TIMBER[q > 0.4 ? 3 : q > -0.4 ? 2 : 1]); }
    gem(g, 16, 7, 4, VIOLET);
    [[21, 2], [9, 3], [22, 13]].forEach(([x, y]) => g.set(x, y, '#fde68a'));
  },
  'weapon:archer': (g) => {
    for (let a = 0; a <= 90; a++) {
      const k = a / 90;
      const t = -2.35 + k * 3.14;
      const w = 0.8 + Math.sin(k * Math.PI) * 1.1;
      for (let q = -w; q <= w; q += 0.5) g.set(9.5 + Math.cos(t) * (10.5 + q), 14 + Math.sin(t) * (10.5 + q), k > 0.42 && k < 0.58 ? ['#7a2f24', '#bf5f47', '#e59a7c'][q < -0.3 ? 0 : q < 0.6 ? 1 : 2] : TIMBER[q > 0.5 ? 4 : q > -0.4 ? 3 : 1]);
    }
    for (let i = 0; i <= 15; i++) g.set(2 + i, 6.5 + i, '#e8e2d0');
    // flecha
    g.rod(4, 20, 18, 6, 1, 1, TIMBER);
    g.map(17, 2, ['..ss', '.sSs', 'sSs.', 'ss..'], { s: STEEL[4], S: STEEL[2] });
    g.map(1, 18, ['.rr..', 'rRr..', '.rRr.', '..rR.', '..rr.'], { r: '#e2554a', R: '#fbb1a6' });
  },
  'weapon:warrior': (g) => {
    g.rod(20, 3, 9, 14, 4, 4, STEEL);
    g.rod(19, 4, 9, 14, 0.8, 0.8, ['#7d8aa0', '#7d8aa0', '#7d8aa0', '#7d8aa0', '#7d8aa0']);
    g.set(21, 2, STEEL[4]);
    g.rod(5, 11, 12, 18, 3, 3, GOLD);
    g.rod(8, 15, 4, 19, 3, 3, ['#5a1f18', '#7a2f24', '#9d4433', '#bf5f47', '#d98a6c']);
    g.ball(3.4, 20.4, 2, 2, GOLD);
    g.set(8, 14, '#ef4444');
    g.set(9, 15, '#ef4444');
  },
  'weapon:elf': (g) => {
    g.rod(4, 22, 15, 7, 2.4, 2.6, TIMBER);
    for (let i = 0; i < 9; i++) g.set(5.5 + i * 0.95 + (i % 3 === 1 ? 1 : 0), 20.5 - i * 1.35, LEAF[i % 2 ? 2 : 3]);
    [[14, 9, 3.4], [15, 8, 6], [15, 7, 5.2], [16, 6, 4.5], [16, 8, 0.3]].forEach(([x, y, a], i) => leaf(g, x, y, i === 0 ? 7 : 7.5, a));
    gem(g, 16, 6, 3, ['#065f46', '#0d9668', '#34d399', '#a7f3d0', '#ffffff']);
    [[21, 2], [10, 2]].forEach(([x, y]) => g.set(x, y, '#fef08a'));
  },
  /* ---------- natureza ---------- */
  'food:maca': (g) => {
    const T = ['#7a1022', '#b3162b', '#dc2a3b', '#f7636a', '#ffb8b5'];
    g.ball(8.5, 14.5, 6.2, 7, T);
    g.ball(15.5, 14.5, 6.2, 7, T);
    g.ball(12, 14.5, 7, 6.4, T);
    g.box(6, 10, 2, 3, '#ffe4e0');
    g.set(12, 9, T[0]);
    g.set(11, 8, T[0]);
    g.rod(12, 8, 13, 3, 1.6, 1.6, TIMBER);
    leaf(g, 13, 6, 8, -0.35);
  },
  'wood:madeira': (g) => {
    g.rod(6, 16, 20, 9, 9, 9, ['#3b2412', '#573619', '#744a25', '#946536', '#b58550']);
    for (let i = 0; i < 9; i++) g.set(9 + i * 1.3, 13 + ((i * 5) % 7) - i * 0.6, '#3b2412');
    g.ball(5.5, 16, 4.4, 4.8, ['#c99257', '#c99257', '#e2bb80', '#f3d6a4', '#f3d6a4']);
    g.ball(5.5, 16, 2.6, 2.9, ['#a8743e', '#a8743e', '#a8743e', '#a8743e', '#a8743e']);
    g.ball(5.5, 16, 1.6, 1.8, ['#e2bb80', '#e2bb80', '#e2bb80', '#e2bb80', '#e2bb80']);
    g.set(5, 16, '#6b4423');
    g.set(6, 16, '#6b4423');
    for (let x = 12; x < 21; x++) { g.set(x, 9.4 - (x - 12) * 0.5, LEAF[x % 3 ? 3 : 4]); if (x % 2) g.set(x, 10.4 - (x - 12) * 0.5, LEAF[2]); }
  },
  // a mesma mudinha que fica plantada na madeireira, com a raiz embrulhada em estopa
  'wood:muda': (g) => {
    g.rod(12, 17, 12, 8, 1.6, 1.4, TIMBER);
    [[12, 14, 8, -0.3], [12, 14, 8, -2.85], [12, 10, 8, -0.75], [12, 10, 8, -2.4], [12, 9, 8, -1.57]].forEach(([x, y, n, a]) => leaf(g, x, y, n, a));
    [[12, 3], [7, 6], [6, 12]].forEach(([x, y]) => g.set(x, y, LEAF[4]));
    const S = ['#6b4b2c', '#8f6a40', '#b48a58', '#d5ad79', '#eccd9f'];
    g.ball(12, 19.5, 5.6, 3.6, S);
    g.box(9, 15, 7, 2, S[3]);
    [[8, 20], [11, 21], [14, 19], [15, 21], [10, 18]].forEach(([x, y]) => g.set(x, y, S[1]));
    g.box(8, 17, 9, 1, '#6b4423');
    g.box(8, 17, 3, 1, '#a8743e');
  },
  /* ---------- dinheiro ---------- */
  coin: (g) => {
    g.ball(12, 12, 9.6, 9.6, [GOLD[0], GOLD[1], GOLD[2], GOLD[3], GOLD[4]]);
    g.ball(12, 12, 7.4, 7.4, [GOLD[3], GOLD[2], GOLD[2], GOLD[1], GOLD[1]]);
    // a árvore cunhada
    g.map(8, 7, ['..www...', '.wwwww..', 'wwwwwww.', '.wwwww..', '...w....', '...w....', '...w....', '..www...'], { w: GOLD[4] });
    g.box(6, 5, 3, 1, '#ffffff');
  },
  ticket: (g) => {
    g.rod(3, 16, 21, 8, 9, 9, ['#a3313f', '#c9444f', '#e2606a', '#ef858a', '#f9b3b4']);
    for (let k = 0; k < 5; k++) g.set(16 - k * 0.4, 6 + k * 2, '#fff1f2');
    g.map(7, 10, ['..y..', '.yyy.', 'yyyyy', '.yyy.', '.y.y.'], { y: '#fde68a' });
    [[2, 16], [22, 8]].forEach(([x, y]) => { g.set(x, y, null); g.set(x, y - 1, null); });
  },
  diamond: (g) => {
    const D = ['#0e6d94', '#1fa3cf', '#57cdf0', '#a8ecff', '#f2fdff'];
    for (let y = 0; y < 5; y++) for (let x = -6 - y; x <= 6 + y; x++) g.set(12 + x, 5 + y, D[(x + 20) % 7 < 2 ? 4 : x < -2 ? 3 : x < 4 ? 4 : 2]);
    for (let y = 0; y < 11; y++) { const w = 10 - y; for (let x = -w; x <= w; x++) g.set(12 + x, 10 + y, Math.abs(x) < w * 0.38 ? (x < 0 ? D[3] : D[2]) : x < 0 ? D[2] : D[x > w * 0.75 ? 0 : 1]); }
    g.box(3, 10, 19, 1, D[1]);
    g.set(7, 7, '#ffffff');
    g.set(8, 7, '#ffffff');
  },
  coinBag: (g) => {
    const S = ['#5f3f1e', '#85602f', '#ad8146', '#cfa66a', '#ecd09b'];
    g.ball(12, 15, 8.6, 7, S);
    g.rod(12, 9, 12, 4, 5, 9, S);
    g.box(8, 8, 9, 2, '#b43a4a');
    g.ball(12, 15.5, 3.6, 3.6, GOLD);
    g.box(12, 14, 1, 4, GOLD[0]);
    [[18, 20], [20, 21], [4, 21]].forEach(([x, y]) => g.ball(x, y, 1.8, 1.4, GOLD));
  }
};
// saquinho de semente: pano amarrado com o desenho da planta
export const SEED_PICS = {
  cenoura: ['...gg.g.', '....ggg.', '...OOg..', '..OOO...', '.OOo....', 'OO......'],
  batata: ['........', '..vvvv..', '.vVvvvv.', 'vvvvvvVv', '.vvvVvv.', '..vvvv..'],
  trigo: ['...y....', '..yYy...', '...y.y..', '..yYyYy.', '...g.y..', '...g....'],
  arroz: ['..w.w.w.', '.wWwWwW.', 'bbbbbbbb', '.bbbbbb.', '..bBbb..', '...bb...'],
  tomate: ['...gg...', '..gRRg..', '.RRRRRR.', '.RrRRRR.', '.RRRRRR.', '..RRRR..']
};
const PICCOL = { g: '#1f8a3f', O: '#f0701a', o: '#c2410c', v: '#a23a5e', V: '#d9839b', y: '#c48a14', Y: '#f2c230', w: '#ffffff', W: '#cfd6e2', b: '#3676cf', B: '#6fa5ec', R: '#dc2a2a', r: '#ffb9a6' };
const TIE = { cenoura: '#e0701f', batata: '#a23a5e', trigo: '#d19a1a', arroz: '#3676cf', tomate: '#c8242b' };
function seed(id) {
  return (g) => {
    const S = ['#7d6238', '#a88a56', '#cfb27c', '#e8d1a0', '#fbecc6'];
    for (let y = 9; y <= 21; y++) { const w = y < 11 ? 6 : y > 20 ? 8 : 9; for (let x = -w; x <= w; x++) g.set(12 + x, y, S[x < -w + 2 ? 4 : x < -w * 0.4 ? 3 : x > w * 0.7 ? 1 : 2]); }
    g.rod(12, 7, 12, 3, 5, 10, S);
    [9, 13].forEach((x) => g.box(x, 3, 1, 4, S[1]));
    g.box(8, 7, 9, 2, TIE[id]);
    g.box(16, 9, 2, 3, TIE[id]);
    g.box(7, 11, 11, 9, '#fff8e2');
    g.map(8, 12, SEED_PICS[id], PICCOL);
    [[5, 21], [20, 21], [21, 20]].forEach(([x, y]) => g.set(x, y, '#8a5a2e'));
  };
}

/** Grade pronta (com contorno) do item `id`, ou null se não tiver desenho. */
export function paintItem(id, k = 1) {
  const [kind, name] = String(id).split(':');
  const fn = ART[id] || (kind === 'crop' && crops[name]) || (kind === 'ore' && ore(name)) || (kind === 'seed' && SEED_PICS[name] && seed(name)) || (kind === 'weapon' && ART['weapon:warrior']);
  if (!fn) return null;
  const g = grid(k);
  fn(g);
  return g.outline();
}
