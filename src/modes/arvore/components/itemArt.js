// =========================================================
// ITENS DO INVENTÁRIO (24 × 24, contorno escuro, luz de cima à esquerda)
// No mesmo capricho do cenário: metal, madeira e folhas com volume.
// Cada função pinta numa grade; pixelIcons.jsx transforma em imagem.
// =========================================================
import { STONE } from './stoneTones.js';
import { paintSapling } from './saplingArt.js';
import { BARKS, RINGS } from './treeTones.js';

const OUT = '#24160d';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const STEEL = ['#3b4454', '#667287', '#98a5b8', '#cdd7e3', '#f8fbff'];
const GOLD = ['#7c4a08', '#b57a0c', '#e6ad1c', '#fcd94a', '#fff6bd'];
const LEAF = ['#14532d', '#1f7a3a', '#35a24a', '#6fcf5f', '#b8f08c'];
const TIMBER = ['#4b2e14', '#6f4522', '#94602f', '#bb8244', '#dcab69'];
const VIOLET = ['#3b1470', '#6326b0', '#8f4be0', '#c08bfa', '#f3e4ff'];

// tora deitada com o corte virado para a frente
function log(g, type) {
  const R = RINGS[type];
  g.rod(6, 16, 20, 9, 9, 9, BARKS[type]);
  g.ball(5.5, 16, 4.4, 4.8, [R[2], R[2], R[1], R[1], R[1]]);
  g.ball(5.5, 16, 2.6, 2.9, Array(5).fill(R[3]));
  g.ball(5.5, 16, 1.6, 1.8, Array(5).fill(R[1]));
  g.set(5, 16, R[0]);
}
// ipê: casca de sulcos fundos e uma flor em cima
function ipeLog(g, type, T, core) {
  log(g, type);
  const B = BARKS[type];
  for (let i = 0; i < 5; i++) for (let k = 0; k < 9; k++) if ((k + i) % 5) g.set(9 + k * 1.25 + (i % 2), 11 + i * 1.9 - k * 0.62, k % 4 === 3 ? B[4] : B[0]);
  leaf(g, 15, 6, 6, -0.1, ['', '#b9d873', '#3f7a2c', '#69a63c']);
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k * Math.PI * 2) / 5; g.ball(12.5 + Math.cos(a) * 2.6, 5 + Math.sin(a) * 2.5, 1.6, 1.6, [T[0], T[0], T[1], T[2], T[2]]); }
  g.box(12, 4, 2, 2, core);
}
// muda na bolsa: a mesma que fica plantada, com a raiz embrulhada em estopa
function saplingItem(type) {
  return (g) => {
    paintSapling(g.set, type, 12, 18);
    const S = ['#6b4b2c', '#8f6a40', '#b48a58', '#d5ad79', '#eccd9f'];
    g.ball(12, 20, 5.2, 3.2, S);
    g.box(9, 17, 7, 1, S[3]);
    [[8, 20], [11, 21], [14, 20], [10, 19]].forEach(([x, y]) => g.set(x, y, S[1]));
    g.box(9, 18, 7, 1, '#6b4423');
    g.box(9, 18, 2, 1, '#a8743e');
  };
}

// flor de ipê aberta, de cinco pétalas, e um botão ainda fechado
function trumpets(g, T, core) {
  g.rod(11, 14, 15, 22, 1.4, 1.4, TIMBER);
  leaf(g, 13, 18, 7, 2.7);
  g.rod(15, 21, 20, 17, 1, 1, TIMBER);
  g.ball(20.4, 16, 2, 2.8, T, 0.5);
  const [cx, cy] = [10.5, 8.5];
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
    const [x, y] = [cx + Math.cos(a) * 5, cy + Math.sin(a) * 4.8];
    g.ball(x, y, 3.1, 3.1, k === 2 ? [T[0], T[0], T[1], T[2], T[3]] : T);
    // risquinho que marca o meio da pétala
    for (let q = 2; q < 5; q++) g.set(cx + Math.cos(a) * q, cy + Math.sin(a) * q, T[1]);
  }
  g.ball(cx, cy, 2.2, 2.2, [T[0], T[0], core, core, core]);
  g.set(cx, cy, T[4]);
}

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

// fatia em meia-lua: C = [casca, parte clara, polpa, brilho]
function wedge(g, cx, cy, r, C, pip) {
  for (let y = 0; y <= r; y++) {
    const w = Math.sqrt(r * r - y * y);
    for (let x = -Math.round(w); x <= Math.round(w); x++) {
      const d = Math.hypot(x, y);
      g.set(cx + x, cy + y, d > r - 1.2 ? C[0] : d > r - 2.4 ? C[1] : y < 1 ? C[3] : C[2]);
    }
  }
  [[-4, 2], [0, 2], [4, 2], [-2, 4], [2, 4]].forEach(([x, y]) => g.set(cx + x, cy + y, pip));
  for (let x = -Math.round(r) - 1; x <= r + 1; x++) g.set(cx + x, cy - 1, OUT);
}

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
  },
  // melão amarelo com a fatia do lado
  melao: (g) => {
    const T = ['#a8740f', '#d9a31c', '#f3c93a', '#fbe272', '#fff7c4'];
    g.ball(10.5, 11.5, 9, 7, T, -0.35);
    [-0.6, 0, 0.6].forEach((b) => { for (let k = -7; k <= 7; k++) g.set(10.5 + k * 0.94 + b * 5, 11.5 - k * 0.34 + b * 6 * Math.sqrt(1 - (k / 8) ** 2) + b, '#d9a31c'); });
    g.box(5, 8, 3, 2, '#fffbe0');
    g.rod(18.5, 7.5, 21, 5, 1.6, 1.4, LEAF);
    wedge(g, 15, 14, 8, ['#d9a31c', '#f7e6a8', '#fbd08a', '#ffe9c0'], '#c99a52');
  },
  // jerimum: gomos bem marcados e o cabinho torto
  jerimum: (g) => {
    const T = ['#8f3a0c', '#c25712', '#e8791f', '#f79f45', '#fdd09a'];
    g.rod(12, 8, 14, 2, 3, 2.2, ['#3f4a18', '#5e6d26', '#869438', '#aeb95a', '#d6dd92']);
    leaf(g, 13, 6, 8, 0.1);
    g.ball(5.5, 14.5, 4.4, 5.8, T);
    g.ball(18.5, 14.5, 4.4, 5.8, [T[0], T[0], T[1], T[2], T[3]]);
    g.ball(8.8, 14.8, 4, 6.8, T);
    g.ball(15.6, 14.8, 4, 6.8, [T[0], T[1], T[2], T[2], T[3]]);
    g.ball(12, 15, 3.4, 7.2, T);
    [[8.6, 1], [15.2, -1]].forEach(([x, d]) => { for (let k = -5; k <= 5; k++) g.set(x + d * Math.abs(k) * 0.25, 15 + k, T[0]); });
    g.box(10, 10, 2, 2, '#ffe9cc');
  },
  melancia: (g) => {
    const T = ['#123f1f', '#1f6a2f', '#3f9440', '#6fb552', '#b9e08c'];
    g.ball(10.5, 11, 9.4, 8.2, T);
    [-6, -2.2, 2, 6].forEach((x, i) => { for (let k = -7; k <= 7; k++) { const w = Math.sqrt(Math.max(0, 1 - (k / 8.2) ** 2)); g.box(10.5 + x * w + (Math.abs(k + i) % 3 === 1 ? 1 : 0), 11 + k, 2, 1, x > 3 ? '#0d2f17' : '#174f27'); } });
    g.box(5, 6, 2, 2, '#e9f8d0');
    g.rod(11, 3, 14, 1, 1.6, 1.2, LEAF);
    wedge(g, 15, 13.5, 8.6, ['#1f6a2f', '#e9f5c8', '#e23a44', '#f7737a'], '#2a0f12');
  },
  // matos e frutinhas do mato
  capim: (g) => {
    [[-0.62, 15], [0.62, 15], [-0.32, 18], [0.34, 17], [0, 19]].forEach(([a, len], i) => {
      for (let k = 0; k < len; k += 0.5) {
        const x = 12 + Math.sin(a) * k * (0.6 + k / len / 1.6);
        const w = 1.3 * (1 - k / len) + 0.4;
        for (let q = -w; q <= w; q += 0.5) g.set(x + q, 21 - k, LEAF[q < 0 ? 3 : i % 2 ? 1 : 2]);
      }
    });
    g.box(9, 15, 7, 3, '#a87a3e');
    g.box(9, 15, 7, 1, '#dcb676');
  },
  'dente-de-leao': (g) => {
    g.rod(12, 21, 11, 10, 1.6, 1.4, LEAF);
    leaf(g, 12, 20, 9, -0.5);
    leaf(g, 11, 20, 9, -2.6);
    g.ball(11, 7.5, 6.4, 5.4, ['#a86208', '#d9930e', '#f2bd1d', '#fbdc4a', '#fff3a0']);
    for (let a = 0; a < 12; a++) g.set(11 + Math.cos(a * 0.524) * 4.6, 7.5 + Math.sin(a * 0.524) * 3.7, a % 2 ? '#d9930e' : '#fff3a0');
    g.box(10, 7, 3, 2, '#c47a0a');
  },
  samambaia: (g) => {
    for (let k = 0; k <= 26; k++) {
      const f = k / 26;
      const x = 5 + f * 13 + Math.sin(f * 3) * 2;
      const y = 21 - f * 18;
      g.set(x, y, LEAF[0]);
      g.set(x + 1, y, LEAF[1]);
      if (k % 3 === 0 && k > 3) { leaf(g, x, y, 8 * (1 - f) + 2, -2.75); leaf(g, x + 1, y, 8 * (1 - f) + 2, 0.1); }
    }
  },
  // amora-do-mato: cachinho preto de gominhos, com uma ainda vermelha e a folha serrilhada
  amora: (g) => {
    const INK = ['#0a0610', '#1a1024', '#33203f', '#5d4372', '#c7b0da'];
    const RED = ['#6e1020', '#a01d2c', '#cf3a40', '#ee7468', '#ffd0c0'];
    const berry = (cx, cy, k, T) => [[0, -4], [-3, -2.4], [3, -2.4], [-1.6, 0], [1.8, 0], [-3.2, 1.6], [3.4, 1.4], [0, 2.8], [-1.6, 4.8], [1.8, 4.6]].forEach(([x, y]) => { g.ball(cx + x * k, cy + y * k, 2.1 * k, 2.1 * k, T); g.set(cx + x * k - 0.6, cy + y * k - 0.8, T[4]); });
    g.rod(12, 2, 7, 8, 1.2, 1, ['#3f191b', '#5e2628', '#8a3f3c', '#b0605a', '#e0a08e']);
    g.rod(12, 2, 17, 6, 1.2, 1, ['#3f191b', '#5e2628', '#8a3f3c', '#b0605a', '#e0a08e']);
    berry(17.4, 10.4, 0.8, RED);
    berry(8, 14.4, 1.25, INK);
    [[12, 4, -2.9], [12, 4, -0.1]].forEach(([x, y, d]) => { leaf(g, x, y, 9, d); });
    [[4, 6], [7, 7], [16, 6], [19, 6]].forEach(([x, y]) => g.set(x, y, LEAF[1]));
  },
  pitanga: (g) => {
    const T = ['#7f1220', '#b91c26', '#e2322f', '#f76a57', '#ffd0c4'];
    g.rod(12, 3, 7, 11, 1.4, 1.2, TIMBER);
    g.rod(12, 3, 17, 13, 1.4, 1.2, TIMBER);
    leaf(g, 12, 4, 9, -0.1);
    leaf(g, 12, 4, 7, 2.9);
    g.ball(7, 15, 4.9, 4.6, T);
    g.ball(17, 17, 4.9, 4.6, T);
    [[5, 15], [8, 17], [15, 17], [18, 19]].forEach(([x, y]) => g.set(x, y, '#9a1622'));
  },
  laranjinha: (g) => {
    const T = ['#a83f08', '#d9600f', '#f98a1f', '#fdb255', '#ffe6b8'];
    [[7, 12, 4.4], [16, 11, 4.6], [12, 17.5, 4.8]].forEach(([x, y, r]) => g.ball(x, y, r, r, T));
    [[8, 14], [17, 13], [13, 20]].forEach(([x, y]) => g.set(x, y, '#c2520a'));
    [-2.7, -1.6, -0.5].forEach((a) => leaf(g, 12, 9, 6.5, a));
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
// cesto de vime trançado com alça; `full` = cheio de esterco
function basket(g, full) {
  const W = ['#5a3514', '#86531f', '#b27a35', '#d9a557', '#f3cf8a'];
  // alça
  for (let a = 0; a <= 40; a++) {
    const t = Math.PI * (a / 40);
    const x = Math.round(11.5 - Math.cos(t) * 8.5), y = Math.round(10 - Math.sin(t) * 8);
    g.set(x, y, a < 20 ? W[3] : W[2]);
    g.set(x, y + 1, W[1]);
  }
  if (full) {
    for (let y = 5; y < 12; y++) for (let x = 3; x < 21; x++) {
      const u = (x - 11.5) / 8.6, v = (y - 11) / 5.4;
      if (u * u + v * v <= 1) g.set(x, y, (x * 5 + y * 3) % 9 === 0 ? '#e6c56a' : ['#4a2b14', '#6b4222', '#8d5c32'][clamp(Math.round(0.7 - u - v * 1.1), 0, 2)]);
    }
    [[8, 5], [16, 7]].forEach(([x, y]) => { g.set(x, y, '#fffbe0'); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => g.set(x + a, y + b, '#ffe066')); });
  } else {
    g.box(4, 9, 16, 2, '#3b210c');
  }
  // corpo trançado, mais estreito embaixo
  for (let y = 12; y < 22; y++) {
    const hw = 9 - (y - 12) * 0.22;
    for (let x = Math.ceil(11.5 - hw); x <= 11.5 + hw; x++) {
      const u = (x - 11.5) / hw;
      const over = (Math.floor(x / 3) + Math.floor((y - 12) / 2)) % 2 === 0;
      g.set(x, y, W[clamp(Math.round(2.2 - u * 1.2 + (over ? 0.8 : -0.8) - (y % 2 ? 0.6 : 0)), 0, 4)]);
    }
  }
  // borda grossa
  for (let x = 1; x < 23; x++) { g.set(x, 11, W[x % 3 ? 4 : 3]); g.set(x, 12, W[x % 3 ? 2 : 1]); }
}

// `tip`: cor das duas pontas da lâmina (picareta de ouro fundido com ametista)
function pickaxe(g, blade, tip = blade) {
  shaft(g, 4, 21, 16, 8);
  g.box(4, 19, 2, 2, '#7a2f24');
  for (let a = 0; a <= 60; a++) {
    const t = -2.75 + (a / 60) * 2.75;
    const w = 1 + Math.sin((a / 60) * Math.PI) * 2;
    for (let q = -w; q <= w; q += 0.5) g.set(10.5 + Math.cos(t + 0.55) * (11 + q), 14 + Math.sin(t + 0.55) * (11 + q), (a < 21 || a > 39 ? tip : blade)[q > w * 0.4 ? 4 : q > -0.4 ? 3 : q > -w * 0.6 ? 2 : 1]);
  }
  g.rod(14, 6, 18, 10, 4, 4, GOLD);
}

const ART = {
  pick: (g) => pickaxe(g, STEEL),
  // as melhores: cobre, ferro, ouro, ouro com ametista e ametista
  'pick:1': (g) => pickaxe(g, ['#6b2a12', '#a8461c', '#d9682c', '#f2935a', '#ffd3b0']),
  'pick:2': (g) => pickaxe(g, ['#59636f', '#93a0ad', '#c3ccd6', '#e6ecf2', '#ffffff']),
  'pick:3': (g) => pickaxe(g, GOLD),
  'pick:4': (g) => pickaxe(g, GOLD, VIOLET),
  'pick:5': (g) => pickaxe(g, VIOLET),
  // a mesma picareta com a lâmina de ametista (arma do Mineiro)
  'weapon:miner': (g) => pickaxe(g, VIOLET),
  // varinha da Fada: cabo claro com fita e uma estrela na ponta
  'weapon:fairy': (g) => {
    g.rod(5, 21, 14, 10, 2, 2, ['#7e2a6b', '#c2418a', '#f07bb8', '#fbb6d9', '#fff0f8']);
    g.ball(5, 21, 1.6, 1.6, GOLD);
    g.map(9, 0, ['......y......', '......y......', '.....yYy.....', '.....yYy.....', 'yyyyyYYYyyyyy', '.yYYYYWYYYYy.', '..yYYWWWYYy..', '...yYYWYYy...', '..yYYYYYYYy..', '..yYYYyYYYy..', '.yYYyy.yyYYy.', '.yyy.....yyy.'], { y: '#e0a21b', Y: '#fde047', W: '#fffbe0' });
    [[20, 15], [6, 4], [22, 1]].forEach(([x, y]) => g.set(x, y, '#ffd6ec'));
  },
  axe: (g) => {
    shaft(g, 5, 22, 15, 4);
    g.box(5, 19, 2, 2, '#7a2f24');
    for (let y = 2; y <= 14; y++) { const k = Math.abs(y - 8) / 6; const e = 21 - Math.round(k * k * 2); for (let x = 14 - (y >> 2); x <= e; x++) if (x > 13 + (1 - k) * -1 + k * 3.4) g.set(x, y, x >= e - 1 ? STEEL[4] : x >= e - 3 ? STEEL[3] : y < 7 ? STEEL[2] : STEEL[1]); }
    g.rod(10, 6, 15, 8, 4, 4, STEEL);
    g.set(13, 7, GOLD[3]);
  },
  // foice: cabo comprido com pegador e lâmina em meia-lua
  scythe: (g) => {
    shaft(g, 7, 22, 18, 5);
    g.box(7, 20, 2, 2, '#7a2f24');
    g.rod(12, 14, 16, 16, 2, 2, TIMBER);
    for (let a = 0; a <= 70; a++) {
      const k = a / 70;
      const t = -0.6 - k * 3;
      const w = 0.5 + Math.sin(Math.min(1, (1 - k) * 1.25) * 1.57) * 2.6;
      for (let q = 0; q <= w; q += 0.4) g.set(10.5 + Math.cos(t) * (9.5 - q), 11 + Math.sin(t) * (9 - q), STEEL[q > w - 0.9 ? 4 : q > w * 0.5 ? 3 : q > 0.8 ? 2 : 1]);
    }
    g.rod(16, 7, 19, 5, 3.4, 3.4, GOLD);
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
  // montinho de esterco com palha, um brotinho e brilho
  'soil:esterco': (g) => {
    const T = ['#2b170b', '#4a2b14', '#6b4222', '#8d5c32', '#b58250'];
    [[11.5, 17.5, 10.5, 4.6], [11.5, 13, 8, 4], [12, 8.8, 5.2, 3.4], [13, 5.4, 2.4, 2.4]].forEach(([cx, cy, rx, ry]) => {
      for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
        const u = (x - cx) / rx, v = (y - cy) / ry;
        if (u * u + v * v <= 1) g.set(x, y, T[clamp(Math.round(2.2 - u * 1.2 - v * 1.7), 0, 4)]);
      }
    });
    g.set(14, 3, T[3]); g.set(15, 3, T[2]);
    // palha
    [[4, 17], [5, 16], [6, 16], [15, 18], [16, 18], [17, 17], [9, 13], [10, 12], [14, 10], [15, 9], [10, 20], [11, 20]].forEach(([x, y]) => g.set(x, y, '#e6c56a'));
    // brotinho
    [[18, 12, '#4d8b2c'], [18, 11, '#4d8b2c'], [17, 10, '#8fd05a'], [16, 9, '#8fd05a'], [19, 10, '#b9f28a'], [20, 9, '#8fd05a']].forEach(([x, y, c]) => g.set(x, y, c));
    [[4, 7], [20, 3]].forEach(([x, y]) => { g.set(x, y, '#fffbe0'); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => g.set(x + a, y + b, '#ffe066')); });
  },
  'soil:cesto': (g) => basket(g, false),
  'soil:cesto-cheio': (g) => basket(g, true),
  // pote de vidro cheio de terra escura, com as minhocas aparecendo
  'soil:humus': (g) => {
    const glass = '#bfe6ee';
    g.box(6, 6, 12, 1, glass);
    g.box(4, 8, 16, 13, '#a9d5e0');
    g.box(5, 7, 14, 15, '#a9d5e0');
    // terra
    g.box(5, 10, 14, 11, '#3d2415');
    g.box(6, 21, 12, 1, '#2a170d');
    g.box(5, 10, 14, 1, '#6b4427');
    for (let y = 11; y < 21; y++) for (let x = 5; x < 19; x++) { const v = (x * 7 + y * 13 + x * y) % 11; if (v === 0) g.set(x, y, '#6b4427'); else if (v === 4) g.set(x, y, '#24130a'); }
    [[7, 9], [12, 9], [13, 9], [16, 9]].forEach(([x, y]) => g.set(x, y, '#54331d'));
    // minhocas
    const worm = (list) => list.forEach(([x, y], i) => { g.set(x, y, i === 0 ? '#ffd0cf' : i % 3 === 2 ? '#c96a78' : '#f0959d'); g.set(x, y + 1, '#94414f'); });
    worm([[8, 13], [9, 12], [10, 12], [11, 13], [12, 14], [13, 14], [14, 13], [15, 13]]);
    worm([[16, 18], [15, 17], [14, 17], [13, 18], [12, 18], [11, 17], [10, 17]]);
    worm([[9, 8], [9, 9], [10, 10], [11, 10]]);
    // brilho do vidro
    g.box(5, 8, 1, 9, '#eefcff');
    g.box(6, 8, 1, 4, '#d8f3f8');
    g.box(18, 11, 1, 8, '#86b9c6');
    // tampa de metal com paninho
    g.box(5, 2, 14, 3, '#c98a2c');
    g.box(5, 2, 14, 1, '#f2c766');
    g.box(5, 4, 14, 1, '#8a5a18');
    g.box(6, 5, 12, 1, '#7a4c14');
    g.box(7, 2, 3, 1, '#fff0b8');
  },
  'decor:pote': (g) => {
    const T = ['#7a3318', '#9c4523', '#bd5c31', '#d97c48', '#f0a874'];
    for (let y = 9; y < 22; y++) { const hw = 8.4 - (y - 9) * 0.26; for (let x = Math.ceil(11.5 - hw); x <= 11.5 + hw; x++) { const u = (x - 11.5) / hw; g.set(x, y, T[clamp(Math.round(2.4 - u * 1.9 + (y === 14 ? (x % 3 ? -0.8 : 1) : 0) - (y === 9 ? 1.4 : 0)), 0, 4)]); } }
    for (let y = 4; y < 9; y++) for (let x = 1; x < 23; x++) { if ((x === 1 || x === 22) && (y === 4 || y === 8)) continue; g.set(x, y, T[clamp(Math.round(2.6 - ((x - 11.5) / 11) * 1.7 + (y === 6 ? 0.7 : y === 8 ? -0.8 : 0)), 0, 4)]); }
    g.box(4, 4, 16, 2, '#3d2415');
    [[6, 4], [11, 5], [15, 4], [18, 5]].forEach(([x, y]) => g.set(x, y, '#6b4427'));
  },
  'decor:jardineira': (g) => {
    const T = ['#4b2e14', '#6f4522', '#94602f', '#b57d42', '#d9a868'];
    for (let y = 7; y < 21; y++) { const hw = 10.6 - (y - 7) * 0.12; for (let x = Math.ceil(11.5 - hw); x <= 11.5 + hw; x++) { const u = (x - 11.5) / hw; const seam = Math.floor(Math.asin(clamp(u, -1, 1)) * 3.6) !== Math.floor(Math.asin(clamp((x - 1 - 11.5) / hw, -1, 1)) * 3.6); g.set(x, y, y === 11 || y === 17 ? ['#3b4454', '#667287', '#98a5b8'][clamp(Math.round(1.2 - u), 0, 2)] : T[clamp(Math.round(2.5 - u * 1.7 - (seam ? 1.6 : 0) - (y > 18 ? 0.8 : 0)), 0, 4)]); } }
    for (let y = 5; y < 10; y++) { const m = Math.sqrt(1 - ((y - 7) / 2.9) ** 2) * 10.4; for (let x = Math.ceil(11.5 - m); x <= 11.5 + m; x++) g.set(x, y, Math.abs(x - 11.5) > m - 1.6 || y === 5 || y === 9 ? T[x < 12 ? 4 : 3] : (x * 5 + y * 3) % 7 ? '#3d2415' : '#6b4427'); }
  },
  // selo da colheita que cresceu com húmus
  star: (g) => {
    const T = ['#c47a08', '#f0ae1a', '#ffd23f', '#ffe67a', '#fffbd6'];
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      const a = Math.atan2(y - 12.4, x - 11.5) + Math.PI / 2;
      const d = Math.hypot(x - 11.5, y - 12.4);
      const m = Math.abs(((((a / (Math.PI * 2)) * 5) % 1) + 1.5) % 1 - 0.5) * 2; // 0 na ponta, 1 no vão
      if (d > 10.8 - 6 * Math.pow(m, 0.75)) continue;
      const l = -(x - 11.5) * 0.07 - (y - 12.4) * 0.11;
      g.set(x, y, T[clamp(Math.round(2 + l * 1.6), 0, 4)]);
    }
  },
  'food:manga': (g) => {
    const T = ['#a8321f', '#dc4f2c', '#f08a2e', '#f7bd3c', '#fde98a'];
    g.ball(12, 14.5, 6.6, 8.4, T, 0.5);
    g.ball(9.5, 17, 5, 5, ['#8f2a1c', '#c8402a', '#e8663a', '#f39a48', '#fbc878']);
    g.ball(14.6, 9.6, 3.4, 3, ['#4f7a24', '#6f9a2e', '#93b83c', '#bcd45a', '#e4ee9a']);
    g.box(8, 11, 2, 3, '#fff3c0');
    [[13, 19], [15, 16], [16, 13]].forEach(([x, y]) => g.set(x, y, '#b8401f'));
    g.rod(16, 7, 17, 2, 1.6, 1.4, TIMBER);
    leaf(g, 15, 4, 9, 2.75);
  },
  // coco seco aberto, com a polpa branca, e um verde atrás
  'food:coco': (g) => {
    g.ball(16, 9, 6, 6.4, ['#3f5a16', '#5f7f22', '#86a832', '#b4cf52', '#e2f09a']);
    g.rod(17, 4, 19, 1, 1.6, 1.4, TIMBER);
    g.ball(10, 14, 8, 7.6, ['#3a1f0c', '#5e3717', '#845225', '#a9713a', '#cf9a5c']);
    [[4, 12], [6, 17], [9, 20], [14, 19], [3, 15], [12, 8]].forEach(([x, y]) => { g.set(x, y, '#cf9a5c'); g.set(x + 1, y + 1, '#3a1f0c'); });
    g.ball(9.5, 13, 5.8, 5, ['#d9d2c0', '#f2eee2', '#ffffff', '#ffffff', '#ffffff']);
    g.ball(9.5, 13.6, 3.8, 3, ['#a8c4cc', '#c4dde2', '#dcedf0', '#eef8f9', '#ffffff']);
  },
  'food:jabuticaba': (g) => {
    const T = ['#0c0612', '#1c0f2a', '#321c48', '#553470', '#9a78bc'];
    g.rod(2, 5, 21, 3, 3.4, 3, ['#5a3a26', '#84583a', '#a97a52', '#c99a6e', '#e2bd92']);
    [[7, 9.5, 4], [16, 9, 4.2], [11.5, 16, 5]].forEach(([x, y, r]) => { g.ball(x, y, r, r, T); g.box(x - r * 0.5, y - r * 0.55, 2, 1, '#efe2fa'); g.set(x, y + r * 0.6, '#6b4a86'); });
    leaf(g, 18, 14, 5, 0.6);
  },
  // a "fruta" é o cabinho roxo e carnudo; a semente verde fica na ponta
  'food:pinho-bravo': (g) => {
    const T = ['#3d0f38', '#6d2162', '#9a3b8a', '#c768b4', '#f0b2e2'];
    const S = ['#33591f', '#4b7a2a', '#6f9f3a', '#9cc75a', '#d8efa0'];
    g.rod(12, 9, 13, 2, 1.4, 1.4, TIMBER);
    [[7.5, 10.5, 7, 17.5], [16, 11, 17, 18.2]].forEach(([x, y, sx, sy]) => { g.rod(12, 7, x, y - 3, 1, 1, TIMBER); g.ball(x, y, 4, 4.4, T); g.ball(sx, sy, 3.2, 3.6, S); g.set(x - 2, y - 2, '#ffe0f8'); g.set(sx - 1, sy - 2, '#f2fad0'); });
    [[13, 4, -0.15], [12, 4, 3.3], [13, 3, -0.9]].forEach(([x, y, d]) => { for (let k = 0; k < 9; k++) { g.set(x + Math.cos(d) * k, y + Math.sin(d) * k, k > 5 ? '#7fc08a' : '#2f7a5c'); if (k > 1 && k < 7) g.set(x + Math.cos(d) * k, y + Math.sin(d) * k + 1, '#174f3a'); } });
  },
  'flower:flor-ipe-amarelo': (g) => trumpets(g, ['#9a5a06', '#d18c0c', '#f2bd1e', '#ffdc4a', '#fff4b0'], '#c2560c'),
  'flower:flor-ipe-roxo': (g) => trumpets(g, ['#3f1c74', '#6535a8', '#8f5bd6', '#b98cf0', '#e9d8ff'], '#ffd84a'),
  // toras: casca e miolo de cada árvore (treeTones.js)
  'wood:madeira-mangueira': (g) => {
    log(g, 'mangueira');
    for (let i = 0; i < 10; i++) { g.set(9 + i * 1.2, 13 + ((i * 5) % 7) - i * 0.6, BARKS.mangueira[0]); g.set(10 + i * 1.1, 12 + ((i * 3) % 8) - i * 0.6, BARKS.mangueira[4]); }
    g.rod(13, 8, 14, 5, 1, 1, TIMBER);
    leaf(g, 14, 6, 10, -0.15, ['', '#8cc060', '#1d4d27', '#3f8238']);
    leaf(g, 14, 6, 8, -1, ['', '#ffc9a0', '#a8432c', '#d9693f']);
  },
  'wood:madeira-coqueiro': (g) => {
    log(g, 'coqueiro');
    for (let i = 0; i < 4; i++) for (let k = -4; k <= 4; k++) g.set(9 + i * 3.4 + Math.abs(k) * 0.25, 14 - i * 1.6 + k, BARKS.coqueiro[k < 0 ? 4 : 0]);
  },
  'wood:madeira-jabuticabeira': (g) => {
    log(g, 'jabuticabeira');
    [[9, 12, 3], [13, 14, 2], [16, 8, 3], [18, 11, 2], [11, 17, 3]].forEach(([x, y, w]) => { g.box(x, y, w, 2, BARKS.jabuticabeira[4]); g.box(x, y + 2, w - 1, 1, BARKS.jabuticabeira[1]); });
    // jabuticabas grudadas na casca
    [[11, 9], [15, 7], [19, 5], [14, 12], [18, 9]].forEach(([x, y]) => { g.ball(x, y, 1.9, 1.9, ['#0c0612', '#1c0f2a', '#2a1838', '#321c48', '#553470']); g.set(x - 1, y - 1, '#d9c4ee'); });
  },
  'wood:madeira-macieira': (g) => {
    log(g, 'macieira');
    [[9, 11], [13, 13], [16, 7], [18, 10], [12, 17], [15, 10]].forEach(([x, y]) => { g.box(x, y, 3, 1, BARKS.macieira[4]); g.set(x + 1, y + 1, BARKS.macieira[0]); });
    g.rod(12, 7, 13, 4, 1, 1, TIMBER);
    leaf(g, 13, 5, 7, -0.6, ['', '#d3ee9a', '#4d8a2c', '#7cb842']);
    g.ball(9.5, 5.5, 2.8, 2.7, ['#7a1022', '#b3162b', '#dc2a3b', '#f7636a', '#ffb8b5']);
  },
  'wood:madeira-ipe': (g) => ipeLog(g, 'ipe', ['#d18c0c', '#f2bd1e', '#ffe873'], '#c2560c'),
  'wood:madeira-ipe-roxo': (g) => ipeLog(g, 'ipe-roxo', ['#6535a8', '#8f5bd6', '#cdaaf8'], '#ffd84a'),
  // tora de pinheiro-bravo: casca pardo-acinzentada em lascas, miolo cor de mel e folhas finas
  'wood:madeira-pinheiro-bravo': (g) => {
    g.rod(6, 16, 20, 9, 9, 9, ['#2f2620', '#4b3b31', '#685548', '#857062', '#a48f7e']);
    [[10, 11], [14, 9], [18, 7], [11, 15], [15, 13], [19, 11], [13, 18], [17, 15]].forEach(([x, y]) => { g.box(x, y, 3, 1, '#2f2620'); g.set(x + 1, y + 1, '#4b3b31'); g.set(x, y - 1, '#c0ab98'); });
    g.ball(5.5, 16, 4.4, 4.8, ['#cf9440', '#cf9440', '#e8b85e', '#f8d994', '#f8d994']);
    g.ball(5.5, 16, 2.6, 2.9, ['#ae7228', '#ae7228', '#ae7228', '#ae7228', '#ae7228']);
    g.ball(5.5, 16, 1.6, 1.8, ['#eec67a', '#eec67a', '#eec67a', '#eec67a', '#eec67a']);
    g.set(5, 16, '#6e431c');
    g.rod(12, 7, 20, 2, 1, 1, TIMBER);
    for (let i = 0; i < 5; i++) { const x = 12 + i * 2; const y = 7 - i * 1.25; for (let k = 1; k < 4; k++) { g.set(x - k * 0.3, y - k, k > 2 ? '#7fc08a' : '#246352'); g.set(x + k, y + k * 0.4, k > 2 ? '#3f8765' : '#15453a'); } }
  },
  // tora de pau-ferro: casca lisa e manchada, miolo escuro (a madeira é duríssima)
  'wood:madeira-pau-ferro': (g) => {
    g.rod(6, 16, 20, 9, 9, 9, ['#7d7664', '#a39c86', '#c4bda5', '#dcd6c0', '#f2eedf']);
    [[9, 11, '#7f8f6a'], [13, 13, '#a9805a'], [12, 8, '#6f7a72'], [17, 6, '#a9805a'], [18, 10, '#7f8f6a'], [11, 17, '#c3a47c'], [15, 16, '#6f7a72'], [15, 10, '#c3a47c']].forEach(([x, y, c]) => { g.box(x, y, 3, 2, c); g.set(x + 1, y - 1, c); });
    g.ball(5.5, 16, 4.4, 4.8, ['#8a5a34', '#8a5a34', '#a97244', '#c08a58', '#c08a58']);
    g.ball(5.5, 16, 2.6, 2.9, ['#4a2616', '#4a2616', '#4a2616', '#4a2616', '#4a2616']);
    g.ball(5.5, 16, 1.6, 1.8, ['#7a4426', '#7a4426', '#7a4426', '#7a4426', '#7a4426']);
    g.set(5, 16, '#2c140a');
    g.rod(12, 7, 21, 3, 1, 1, TIMBER);
    for (let i = 0; i < 4; i++) { const x = 13 + i * 2.3; const y = 6.4 - i; g.box(x, y - 3, 2, 2, '#86b548'); g.set(x, y - 3, '#c6dc7e'); g.box(x + 0.5, y + 1, 2, 2, '#5a8e34'); }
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
  tomate: ['...gg...', '..gRRg..', '.RRRRRR.', '.RrRRRR.', '.RRRRRR.', '..RRRR..'],
  melao: ['....g...', '..YYYY..', '.YyYYyY.', 'YYyYYyYY', '.YyYYyY.', '..YYYY..'],
  jerimum: ['...gg...', '.OOoOoO.', 'OOoOOoOO', 'OOoOOoOO', '.OoOOoO.', '..OoOO..'],
  melancia: ['........', 'gGgGgGgG', 'gWWWWWWg', '.gRRkRg.', '..gRRg..', '...gg...']
};
const PICCOL = { g: '#1f8a3f', G: '#6fb552', k: '#2a0f12', O: '#f0701a', o: '#c2410c', v: '#a23a5e', V: '#d9839b', y: '#c48a14', Y: '#f2c230', w: '#ffffff', W: '#cfd6e2', b: '#3676cf', B: '#6fa5ec', R: '#dc2a2a', r: '#ffb9a6' };
const TIE = { cenoura: '#e0701f', batata: '#a23a5e', trigo: '#d19a1a', arroz: '#3676cf', tomate: '#c8242b', melao: '#e0b01e', jerimum: '#c25712', melancia: '#1f8a3f' };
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
  const fn = ART[id] || (kind === 'crop' && crops[name]) || (kind === 'wood' && BARKS[name.slice(5)] && saplingItem(name.slice(5))) || (kind === 'ore' && ore(name)) || (kind === 'seed' && SEED_PICS[name] && seed(name)) || (kind === 'weapon' && ART['weapon:warrior']);
  if (!fn) return null;
  const g = grid(k);
  fn(g);
  return g.outline();
}
