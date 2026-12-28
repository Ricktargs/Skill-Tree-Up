/* =========================================================
   JABU, O LOBO-DA-NUVEM (o desenho)
   Amigo gigante da mata: todo branco, de pelo comprido, com a
   sela de manta de cordel, o toldo roxo e a jabuticabeira dentro.
   Este arquivo NÃO entra no jogo: só o exportador usa, para gerar
   as folhas de quadros (public/skins/animais/jabu-*.png).
   Quem mostra as folhas é o jabuSprite.js.
========================================================= */
import { paint } from "./huntMobs.js";
import { COLS } from "./jabuFrames.js";

let ARV = null; // a jabuticabeira do jogo
let JARD = null; // a jardineira do jogo
const K0 = "#1b1522";
const BR = ["#3a3450", "#8d97b8", "#b6c0d8", "#d9e1ee", "#f2f5fb", "#ffffff"]; // pelo branco
const MA = ["#3a3450", "#a9a4b4", "#cfcbd2", "#ebe8e6", "#faf8f3", "#ffffff"]; // máscara (branco de papel)
const ROSA = ["#7a3050", "#c76a8a", "#e58fa6", "#f4b0be", "#fbcdd4", "#ffe6e8"];
const inner = (R) => [R[2], ...R.slice(1)];
const rnd = (n) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
const flat = (o, c, sh) => o.part([c, c, c, c, c, c], sh, { line: false });
const PARADA = { fase: 0, brisa: 0, o1: 0, o2: 0, pisca: 0, olhar: 0, nx: 0, ny: 0, nr: 0, folha: 0, estufa: 0, sobe: 0, barra: 0, sopro: 0, manta: 0 };
let A = PARADA;
// brisa: uma onda lenta que passa pelo pelo, da frente para trás (só a ponta da mecha mexe)
const brisa = (x, y) => (A.brisa ? Math.sin(A.fase + x * 0.045 + y * 0.03) * A.brisa - A.sopro : 0);
// encaixe: leva tudo o que for desenhado para outra posição (f) e giro (a); um encaixe pode ir dentro do outro
const leva = (o, f, a = 0) => ({
  ...o,
  set: (x, y, c) => {
    const [X, Y] = f(x, y);
    o.set(Math.round(X), Math.round(Y), c);
  },
  E: (x, y, rx, ry, q = 0) => {
    const [X, Y] = f(x, y);
    return o.E(X, Y, rx, ry, q + a);
  },
  C: (p) => o.C(p.map(([x, y, w]) => [...f(x, y), w])),
  P: (p, ...z) =>
    o.P(
      p.map(([x, y]) => f(x, y)),
      ...z
    ),
  line: (p, ...z) =>
    o.line(
      p.map(([x, y]) => f(x, y)),
      ...z
    ),
  fixo: (x, y) => {
    const [X, Y] = f(x, y);
    return o.fixo ? o.fixo(X, Y) : [Math.round(X), Math.round(Y), o.set];
  },
});
const gira = (o, cx, cy, a, dx = 0, dy = 0) => {
  const c = Math.cos(a),
    q = Math.sin(a);
  return leva(o, (x, y) => [cx + (x - cx) * c - (y - cy) * q + dx, cy + (x - cx) * q + (y - cy) * c + dy], a);
};
function tufo(o, x, y, l, w, lean, R = BR, dk = 0) {
  lean += brisa(x, y) * Math.min(1.5, Math.abs(l) / 16);
  o.part(
    R,
    [
      o.C([
        [x, y, w],
        [x + lean * 0.4, y + l * 0.55, w * 0.86],
        [x + lean, y + l, w * 0.25],
      ]),
    ],
    { dk }
  );
}
const RABO = (o, x, y) => {
  o.part(BR, [o.E(x, y, 17, 16), o.E(x - 14, y + 16, 16, 17), o.E(x - 18, y + 36, 14, 15), o.E(x - 10, y + 52, 11, 10)]);
  [
    [0, -8],
    [-12, 6],
    [-22, 18],
    [-9, 20],
    [-22, 34],
    [-12, 38],
    [-12, 50],
  ].forEach(([p, q], i) => tufo(o, x + p, y + q, 12, 5.5, -4 + (i % 2) * 2, inner(BR)));
};
/* cabeça: cx,cy = meio da máscara */
const olho = (o, x, y, rx, ry, rot, s = {}) => {
  const { E, line, set } = o;
  if (A.pisca > 0.8) {
    flat(o, K0, [
      o.C([
        [x - rx * 0.95, y + 1 + rot * 6, 1],
        [x - rx * 0.4, y + 4.2 + rot * 2.4, 1.5],
        [x + rx * 0.4, y + 4.2 - rot * 2.4, 1.5],
        [x + rx * 0.95, y + 1 - rot * 6, 1],
      ]),
    ]);
    return;
  }
  if (A.pisca > 0.02) {
    const k = 1 - A.pisca;
    y += A.pisca * 3;
    ry *= k;
    rot *= k;
    s = { ...s, luz: Math.min(s.luz || 3, ry * 0.42) };
  }
  x += 0;
  if (s.aro) flat(o, s.aro, [E(x, y, rx + 3, ry + 3, rot)]);
  flat(o, K0, [E(x, y, rx + (s.fio ? 1.4 : 0), ry + (s.fio ? 1.4 : 0), rot)]);
  if (s.iris) {
    flat(o, s.iris, [E(x, y + 0.6, rx - 1.6, ry - 1.6, rot)]);
    flat(o, K0, [E(x + (s.dx || 0), y + 0.8, rx * 0.55, ry * 0.62)]);
  }
  const h = s.luz || 3;
  flat(o, "#ffffff", [E(x - rx * 0.3 + A.olhar, y - ry * 0.34, h, h * 0.9)]);
  flat(o, "#b9c8ee", [E(x + rx * 0.36, y + ry * 0.4, h * 0.5, h * 0.45)]);
};
const risco = (o, x0, y0, x1, y1, w = 1.8) =>
  flat(o, K0, [
    o.C([
      [x0, y0, w * 0.5],
      [(x0 + x1) / 2, (y0 + y1) / 2, w],
      [x1, y1, w * 0.5],
    ]),
  ]);
const nariz = (o, x, y, rx, ry) => {
  x += A.nx;
  y += A.ny;
  rx += A.nr;
  flat(o, K0, [o.E(x, y, rx, ry), o.E(x, y + ry * 0.5, rx * 0.55, ry)]);
  flat(o, "#8f8aa8", [o.E(x - rx * 0.35, y - ry * 0.4, 1.7, 1.1)]);
};
const lobo = (o, x, y, s) => {
  o = gira(o, x - s * 2, y + 9, s < 0 ? A.o1 : A.o2);
  const p = (L) =>
    o.P(
      L.map(([a, b]) => [x + a * s, y + b]),
      0.95,
      0.15
    );
  o.part(BR, [
    p([
      [-15, 6],
      [-10, -14],
      [-1, -27],
      [5, -33],
      [8, -32],
      [12, -20],
      [14, -4],
      [11, 14],
      [-4, 14],
    ]),
  ]);
  o.part(
    ROSA,
    [
      p([
        [-7, 2],
        [-3, -12],
        [5, -24],
        [8, -14],
        [8, 0],
        [4, 8],
      ]),
    ],
    { line: false }
  );
  [
    [-4, 2],
    [0, 4],
    [4, 3],
  ].forEach(([a, b]) => tufo(o, x + a * s, y + b + 4, -11, 2.6, 1.5 * s, inner(BR)));
};
// mecha de pelo na direção do ângulo a (0 = direita, -1,57 = para cima); cai = quanto a ponta desce
const mecha = (o, x, y, a, l, w, { dk = 0, cai = 0, R = inner(BR) } = {}) =>
  o.part(
    R,
    [
      o.C([
        [x, y, w],
        [x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55 + cai * 0.3, w * 0.8],
        [x + Math.cos(a) * l + brisa(x, y) * 0.9, y + Math.sin(a) * l + cai + brisa(x + 40, y) * 0.6, w * 0.22],
      ]),
    ],
    { dk }
  );
// peito peludo que liga a cabeça ao corpo
const peito = (o, x, y, w = 30, h = 34) => {
  o.part(BR, [o.E(x, y, w, h)]);
  for (let r = 3; r >= 0; r--)
    for (let i = 0; i < 7; i++) {
      const u = ((i + (r % 2) * 0.5) / 6.5) * 2 - 1;
      if (Math.abs(u) > 1) continue;
      tufo(o, x + u * w * 0.86, y - 14 + r * 12 + (1 - u * u) * 6, 17 + rnd(i + r * 5) * 4, 6.6, u * 3, inner(BR), 0.05 + r * 0.02);
    }
};
// mechas ao longo de uma beirada (pontos em sequência), saindo para fora e caindo um pouco
const beira = (o, pts, cx, cy, len, w, { passo = 8, cai = 3, dk = 0.03 } = {}) => {
  let k = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i],
      [x1, y1] = pts[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / passo));
    for (let j = 0; j < n; j++) {
      const x = x0 + ((x1 - x0) * j) / n,
        y = y0 + ((y1 - y0) * j) / n;
      mecha(o, x - (x - cx) * 0.12, y - (y - cy) * 0.12, Math.atan2(y - cy, x - cx), len + rnd(k++ * 1.7) * 4, w, { cai, dk });
    }
  }
};
const olhos2 = (o, K, x, y) => {
  const e = K.olho;
  olho(o, x - e.d, y, e.rx, e.ry, -e.rot, { fio: 1, luz: e.luz || 3.2 });
  olho(o, x + e.d, y + (e.dy || 0), e.rx * (e.k || 1), e.ry, e.rot, { fio: 1, luz: e.luz || 3.2 });
  const s = e.ry + 5;
  risco(o, x - e.d - 7, y - s + 2, x - e.d + 4, y - s - 2);
  risco(o, x + e.d + 7, y - s + 2, x + e.d - 4, y - s - 2);
};
const testa = (o, x, y) => [-6, 0, 6].forEach((d) => risco(o, x + d, y + Math.abs(d) * 0.3, x + d * 0.6, y + 10, 1.5));
const px = (o, x, y, L, c) => {
  let S = o.set;
  if (o.fixo) [x, y, S] = o.fixo(x, y);
  o = { set: (a, b, c) => S(a, b, c) };
  return L.forEach(([a, b, w = 1, h = 1]) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) o.set(x + a + i, y + b + j, c);
  });
};
const T = "#2a1622";
const CORPO = { cx: 106, cy: 100, rx: 74, ry: 42, pes: [62, 144], longe: 22, pw: 14, py: 130, franja: 39, tira: 24, raboEm: [34, 90] };
const BOCA = (o, x, y) => {
  px(o, x, y, [[-1, 0, 2, 3]], T);
  px(
    o,
    x,
    y,
    [
      [-12, 2, 3, 3],
      [-10, 4, 4, 3],
      [-7, 6, 14, 4],
      [6, 4, 4, 3],
      [9, 2, 3, 3],
    ],
    "#d92732"
  );
  px(
    o,
    x,
    y,
    [
      [-9, 4, 2, 1],
      [-6, 6, 5, 1],
      [1, 6, 5, 1],
    ],
    "#ff7f74"
  );
  px(
    o,
    x,
    y,
    [
      [-5, 10, 10, 1],
      [-9, 7, 2, 1],
      [7, 7, 2, 1],
    ],
    "#9c1428"
  );
  px(
    o,
    x,
    y,
    [
      [-8, 6, 3, 1],
      [-5, 8, 10, 1],
      [5, 6, 3, 1],
    ],
    "#4a0d1c"
  );
};
const ROSTOS = [
  {
    ...CORPO,
    olho: { d: 15, rx: 10, ry: 8, rot: 0.45 },
    cab: (o, x, y, K) => {
      const { E, C, P, part } = o;
      peito(o, x - 6, y + 27, 32, 27);
      lobo(o, x - 24, y - 22, -1);
      lobo(o, x + 26, y - 22, 1);
      const L = [
          [x - 26, y - 24],
          [x - 40, y + 2],
          [x - 30, y + 18],
          [x - 10, y + 31],
        ],
        R = [
          [x + 28, y - 24],
          [x + 42, y + 2],
          [x + 32, y + 18],
          [x + 12, y + 31],
        ];
      part(inner(BR), [
        E(x + 1, y - 6, 36, 24),
        C([
          [x + 1, y, 28],
          [x + 1, y + 14, 19],
          [x + 1, y + 25, 12],
        ]),
      ]);
      beira(o, L, x + 1, y - 8, 13, 6.4, { cai: 5 });
      beira(o, R, x + 1, y - 8, 13, 6.4, { cai: 5 });
      beira(
        o,
        [
          [x - 22, y - 26],
          [x + 26, y - 26],
        ],
        x + 1,
        y + 10,
        8,
        5,
        { cai: 0 }
      );
      part(
        BR,
        [
          E(x + 1, y - 6, 31, 19),
          C([
            [x + 1, y - 2, 24],
            [x + 1, y + 12, 16.5],
            [x + 1, y + 23, 11],
          ]),
        ],
        { line: false, dk: -0.2 }
      );
      part(
        BR,
        [
          C([
            [x + 1, y + 4, 6],
            [x + 1, y + 17, 12.5],
            [x + 1, y + 22, 11],
          ]),
        ],
        { line: false, dk: -0.32 }
      );
      testa(o, x + 1, y - 26);
      olhos2(o, K, x + 1, y - 4);
      nariz(o, x + 1, y + 12, 5.6, 3.8);
      BOCA(o, x + 1, y + 17);
    },
  },
  {
    ...CORPO,
    cab: (o, x, y, K) => {
      const { E, C, P, part } = o;
      x -= 6;
      peito(o, x - 4, y + 27, 32, 28);
      lobo(o, x + 20, y - 25, 1);
      part(BR, [E(x - 2, y - 4, 32, 27)]);
      beira(
        o,
        [
          [x - 8, y - 28],
          [x - 30, y - 14],
          [x - 34, y + 6],
          [x - 22, y + 22],
          [x + 2, y + 28],
        ],
        x + 2,
        y - 4,
        14,
        6.6,
        { cai: 5 }
      );
      beira(
        o,
        [
          [x - 8, y - 28],
          [x + 18, y - 26],
        ],
        x,
        y + 6,
        8,
        5,
        { cai: 0 }
      );
      lobo(o, x - 17, y - 25, -1);
      part(
        BR,
        [
          E(x + 2, y - 5, 28, 23),
          C([
            [x + 12, y + 4, 18],
            [x + 30, y + 10, 14],
            [x + 43, y + 12, 10.5],
          ]),
        ],
        { line: false, dk: -0.22 }
      );
      o.line(
        [
          [x + 28, y - 9],
          [x + 38, y - 1],
          [x + 50, y + 3],
        ],
        BR[0]
      );
      [
        [-22, 8, 2.5],
        [-14, 17, 2.1],
        [-24, -4, 2.9],
      ].forEach(([p, q, a], i) => mecha(o, x + p, y + q, a, 15, 6.4, { cai: 4 }));
      olho(o, x - 3, y - 7, 10.5, 8.5, -0.3, { fio: 1, luz: 3.2 });
      olho(o, x + 24, y - 9, 6.6, 8, 0.3, { fio: 1, luz: 2.6 });
      risco(o, x - 12, y - 19, x - 1, y - 23);
      risco(o, x + 30, y - 20, x + 23, y - 22);
      [0, 5, 10].forEach((d, i) => risco(o, x + 6 + d, y - 28 + Math.abs(i - 1), x + 8 + d * 0.6, y - 20, 1.4));
      nariz(o, x + 51, y + 5, 5.6, 4.2);
      px(
        o,
        x + 34,
        y + 14,
        [
          [-9, -4, 3, 3],
          [-7, -2, 4, 3],
          [-4, 0, 6, 4],
          [1, 1, 8, 4],
          [8, 0, 6, 4],
          [13, -2, 3, 3],
        ],
        "#d92732"
      );
      px(
        o,
        x + 34,
        y + 14,
        [
          [-6, -1, 3, 1],
          [-3, 1, 5, 1],
          [2, 2, 7, 1],
          [9, 1, 5, 1],
        ],
        "#4a0d1c"
      );
      px(
        o,
        x + 34,
        y + 14,
        [
          [-2, 3, 3, 1],
          [2, 4, 7, 1],
          [9, 3, 4, 1],
        ],
        "#9c1428"
      );
      px(
        o,
        x + 34,
        y + 14,
        [
          [2, 1, 4, 1],
          [9, 0, 3, 1],
        ],
        "#ff7f74"
      );
    },
  },
];
/* ===== traço de cordel: cor chapada, tinta grossa e goiva ===== */
const TI = "#1d1512",
  PA = "#f4e4c1",
  PS = "#d9bd88",
  VM = "#c9352a",
  VE = "#8f1f1c",
  OC = "#e7a52f",
  VD = "#2f7a5a",
  AZ = "#2b6a8a";
const dentro = (p, x, y) => {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [c, e] = p[j];
    if (b > y !== e > y && x < ((c - a) * (y - b)) / (e - b) + a) r = !r;
  }
  return r;
};
const xilo = (o, p, cor, b = 1.6) => {
  const X = p.map((q) => q[0]),
    Y = p.map((q) => q[1]);
  const R = Math.ceil(b);
  for (let y = Math.floor(Math.min(...Y)) - R; y <= Math.max(...Y) + R; y++)
    for (let x = Math.floor(Math.min(...X)) - R; x <= Math.max(...X) + R; x++) {
      if (dentro(p, x + 0.5, y + 0.5)) {
        o.set(x, y, typeof cor === "function" ? cor(x, y) : cor);
        continue;
      }
      let t = false;
      for (let j = -R; j <= R && !t; j++) for (let i = -R; i <= R && !t; i++) if (i * i + j * j <= b * b && dentro(p, x + i + 0.5, y + j + 0.5)) t = true;
      if (t) o.set(x, y, TI);
    }
};
const goiva = (o, x0, y0, x1, y1, c = PA, w = 1) => {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5);
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      k = Math.max(1, Math.round(w * Math.sin(t * 3.14)));
    for (let q = 0; q < k; q++) o.set(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t) + q, c);
  }
};
const bola = (x, y, r, ry = r) => Array.from({ length: 20 }, (_, i) => [x + Math.cos((i / 20) * 6.283) * r, y + Math.sin((i / 20) * 6.283) * ry]);
// barra de dentinhos, moldura típica do cordel (segue uma linha y(x))
const dentes = (o, x0, x1, y, c, l = 6, h = 4) => {
  for (let x = x0; x < x1; x++) {
    const t = ((x - x0) % l) / l;
    const k = Math.round(h * (1 - Math.abs(t * 2 - 1)));
    for (let q = 0; q < k; q++) o.set(x, Math.round(y(x)) - q, c);
  }
};
const franja = (o, x0, x1, y, cs, l = 4, h = 7) => {
  for (let x = x0, i = 0; x <= x1 - l + 1; x += l, i++)
    xilo(
      o,
      [
        [x, y(x)],
        [x + l - 1, y(x)],
        [x + l - 1, y(x) + h - 1],
        [x + l / 2 - 0.5, y(x) + h + 1],
        [x, y(x) + h - 1],
      ],
      cs[i % cs.length],
      1
    );
};
const curvaP = (x) => 104 + 5 * (1 - ((x - 106) / 37) ** 2);
const pano = (o, c, b = 1.8) => {
  const p = [
    [74, 60],
    [138, 60],
    [143, curvaP(143)],
  ];
  for (let x = 139; x >= 73; x -= 6) p.push([x, curvaP(x)]);
  p.push([69, curvaP(69)]);
  xilo(o, p, c, b);
};
/* ===== cordel preto e branco: nuvens, vento e balão ===== */
const BC = "#f8f5ec";
// forma livre: teste(x,y) diz o que é dentro
const forma = (o, [x0, y0, x1, y1], teste, cor, b = 1.6, tinta = TI) => {
  const R = Math.ceil(b);
  for (let y = Math.floor(y0) - R; y <= y1 + R; y++)
    for (let x = Math.floor(x0) - R; x <= x1 + R; x++) {
      if (teste(x + 0.5, y + 0.5)) {
        o.set(x, y, typeof cor === "function" ? cor(x, y) : cor);
        continue;
      }
      let t = false;
      for (let j = -R; j <= R && !t; j++) for (let i = -R; i <= R && !t; i++) if (i * i + j * j <= b * b && teste(x + i + 0.5, y + j + 0.5)) t = true;
      if (t) o.set(x, y, tinta);
    }
};
const grosso = (o, x, y, c, w = 2) => {
  for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) o.set(Math.round(x) + i, Math.round(y) + j, c);
};
// vento: risco que termina num caracol (m = sentido, up = enrola para cima)
const vento = (o, x, y, l, r, c, { m = 1, up = 1, w = 2 } = {}) => {
  for (let i = 0; i <= l; i++) grosso(o, x + m * i, y + Math.sin((i / l) * 3.14) * 1.4 * -up, c, w);
  for (let t = 0; t <= 1; t += 0.006) {
    const a = t * 8.4,
      q = r * (1 - t * 0.78);
    grosso(o, x + m * (l + Math.sin(a) * q), y - up * (r - Math.cos(a) * q), c, t < 0.3 ? w : 1);
  }
};
const nuvem = (o, x, y, k, c = BC, t = TI, b = 1.5) => {
  const B = [
    [-10, -3, 4.5],
    [-4, -7, 6],
    [4, -6, 6.5],
    [11, -3, 4.5],
  ].map((q) => q.map((v) => v * k));
  forma(
    o,
    [x - 16 * k, y - 15 * k, x + 17 * k, y + 1],
    (X, Y) => Y < y + 1 && (B.some(([p, q, r]) => (X - x - p) ** 2 + (Y - y - q) ** 2 < r * r) || (Y > y - 3 * k && Math.abs(X - x) < 13 * k)),
    c,
    b,
    t
  );
  const g = c === BC ? TI : BC;
  for (let a = 2.9; a < 5.6; a += 0.15) o.set(Math.round(x + 4.5 * k + Math.cos(a) * 5 * k), Math.round(y - 4.5 * k + Math.sin(a) * 5 * k), g);
  goiva(o, x - 9 * k, y - 2, x - 1 * k, y - 2, g);
};
const barra = (o, c) => {
  for (let x = 71; x <= 141; x++) {
    const y = Math.round(curvaP(x));
    o.set(x, y - 7, c);
  }
  dentes(o, 72, 140, (x) => curvaP(x) - 2, c, 6, 4);
};
// panos
const panoNoite = (o) => {
  franja(o, 71, 142, (x) => curvaP(x) - 1, [BC, TI]);
  pano(o, TI);
  barra(o, BC);
  nuvem(o, 88, 84, 0.95, BC, TI, 1);
  nuvem(o, 125, 96, 0.75, BC, TI, 1);
  vento(o, 106, 83, 20, 5.8, BC);
  vento(o, 75, 94, 28, 5, BC);
};
/* ===== sela final: manta em cordel preto e branco; o resto nas cores e na luz do jogo ===== */
const CO = {
  // cada cor: [sombra, médio-escuro, base, luz]
  verm: ["#7d1626", "#a8212c", "#cf3436", "#ee6552"],
  creme: ["#b89a6c", "#dcc595", "#f3e3bb", "#fff6dc"],
  azul: ["#1d3a5e", "#28547f", "#3876a3", "#62a5c8"],
  verde: ["#1f4a38", "#2d6a49", "#45905a", "#7bbb72"],
  ouro: ["#8f5212", "#c07c1f", "#e9ab38", "#ffdb7a"],
  palha: ["#8a5a24", "#b98236", "#dcae57", "#f5d68c"],
  roxo: ["#3a2560", "#55378a", "#7551b0", "#a282d6"],
};
/* toldo: w(t) = meia largura (0..1) de cima (t=0) até a beirada (t=1) */
const toldo = (o, { top, base, rx, w, cores, n, aba = 6, ondas = 7, ponta = 0, barra, palha, saia, folhas, cx = 106 }) => {
  const T = (y) => (y - top) / (base - top);
  const onda = (x) =>
    ponta
      ? Math.abs(((((x - (cx - rx)) / (2 * rx)) * ondas) % 1) * 2 - 1) < 0.99
        ? aba * (1 - Math.abs(((((x - (cx - rx)) / (2 * rx)) * ondas) % 1) * 2 - 1))
        : 0
      : aba * Math.sqrt(Math.max(0, 1 - (((((x - (cx - rx)) / (2 * rx)) * ondas) % 1) * 2 - 1) ** 2));
  const fora = (x) => (palha ? aba * (0.55 + rnd(Math.floor(x / 2)) * 0.6) : onda(x));
  forma(
    o,
    [cx - rx - 2, top, cx + rx + 2, base + 3 + aba],
    (x, y) => (y < top ? false : y < base ? Math.abs(x - cx) < rx * w(T(y)) : Math.abs(x - cx) < rx && y < base + 3 + fora(x)),
    (x, y) => {
      const t = Math.min(1, T(y));
      const u = Math.max(-1, Math.min(1, (x + 0.5 - cx) / (rx * Math.max(0.03, w(t)))));
      if (barra && y >= base && y < base + 3) return CO[barra][y === base ? 3 : u > 0.45 ? 1 : 2];
      const g = (Math.asin(u) / 3.1416 + 0.5) * n,
        k = Math.floor(g),
        fr = g - k;
      if (palha) {
        const h = rnd(Math.floor(x * 1.0 + Math.sin(y / 7) * 2) * 3.3);
        const faixa = (y - top) % 11;
        let q = h > 0.72 ? 3 : h > 0.3 ? 2 : 1;
        if (faixa < 2) q = 0;
        else if (faixa > 8) q = Math.min(3, q + 1);
        if (u > 0.5) q = Math.max(0, q - 1);
        return CO.palha[q];
      }
      const L = y >= base && saia ? saia : cores;
      const c = CO[L[(k + L.length * 9) % L.length]];
      if (folhas && (y < base || saia[0] === "folha")) {
        const q = (x * 7 + Math.floor(y / 3) * 13) % 11,
          b = (((x + Math.floor(y / 4) * 3) % 7) - 3) ** 2 + ((y % 4) - 1.5) ** 2 * 2;
        let l = -u * 0.8 - (y < base ? (t - 0.4) * 1.1 : 0.4) + (b < 4 ? 0.5 : -0.35) + (rnd(Math.floor(x / 3) * 7 + Math.floor(y / 3) * 31) - 0.5) * 0.7;
        return CO.folha[l > 0.75 ? 3 : l > -0.15 ? 2 : l > -0.8 ? 1 : 0];
      }
      let l = -u * 0.75 - (y < base ? (t - 0.45) * 0.9 : 0.55) + (fr < 0.12 ? -0.6 : fr > 0.25 && fr < 0.5 ? 0.25 : 0);
      return c[l > 0.62 ? 3 : l > -0.28 ? 2 : l > -0.95 ? 1 : 0];
    },
    2
  );
};
/* ===== jabuticabeira: casca manchada, frutas grudadas, copa e casca da fruta ===== */
CO.jabu = ["#1d0f33", "#35205a", "#523787", "#8468bd"];
CO.folha = ["#17391f", "#28592a", "#42803a", "#6aa84a"];
const CASCA = ["#5a3a26", "#84583a", "#a97a52", "#c99a6e", "#e2bd92"];
const casca = (x, y, sx, l) => {
  const m = Math.sin(x * 1.3 + sx) * 1.2 + Math.sin(y * 0.55 + sx * 2) * 1.5 + Math.sin((x + y) * 0.8 + sx);
  return CASCA[Math.max(0, Math.min(4, l + (m > 1.5 ? 1 : m < -1.7 ? -1 : 0)))];
};
const tronco = (o, x, y0, y1, far) => {
  const w = 5;
  const bx = (y) => Math.sin(y / 9 + x) * 0.7;
  xilo(
    o,
    [
      [x + bx(y0), y0],
      [x + w + bx(y0), y0],
      [x + w + bx(28), 28],
      [x + w + bx(y1), y1],
      [x + bx(y1), y1],
      [x + bx(28), 28],
    ],
    (X, Y) => (far ? CASCA[X - x < 2 ? 1 : 0] : casca(X, Y, x, X - x < 2 ? 3 : X - x < 4 ? 2 : 1)),
    far ? 0.8 : 1.5
  );
};
const baixo = { top: -16, base: 9, rx: 52, w: (t) => Math.sqrt(Math.max(0, 1 - (1 - t) ** 2.6)), n: 7, ondas: 7, aba: 7 };
const roxo = (o, p = {}) => {
  const q = { ...baixo, cores: ["jabu"], saia: ["folha"], barra: "creme", ...p };
  toldo(o, q);
};
/* ===== jardineira e jabuticabeira DO JOGO, dentro da sela ===== */
const PX = new Map();
const pixels = (I) => {
  if (!PX.has(I)) {
    const c = document.createElement("canvas");
    c.width = I.width;
    c.height = I.height;
    const g = c.getContext("2d");
    g.drawImage(I, 0, 0);
    PX.set(I, g.getImageData(0, 0, c.width, c.height));
  }
  return PX.get(I);
};
const cola = (o, I, x0, y0, { k = 1, flip = false, ok = null } = {}) => {
  const D = pixels(I),
    W = Math.round(D.width * k),
    H = Math.round(D.height * k);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const sx = Math.floor((i + 0.5) / k),
        sy = Math.floor((j + 0.5) / k),
        p = (sy * D.width + (flip ? D.width - 1 - sx : sx)) * 4;
      const [r, g, b, a] = [0, 1, 2, 3].map((q) => D.data[p + q]);
      if (a < 140 || (ok && !ok(r, g, b, sx, sy, Math.round(x0) + i, Math.round(y0) + j))) continue;
      o.set(Math.round(x0) + i, Math.round(y0) + j, "#" + [r, g, b].map((q) => q.toString(16).padStart(2, "0")).join(""));
    }
};
const verde = (r, g, b, x, y) => g >= r && g >= b && y < 112;
// só a folhagem da árvore do jogo, com o meio em (x, y)
const tufoCopa = (o, x, y, k = 1, flip = false) => cola(o, ARV, x + Math.round(A.folha ? Math.sin(A.fase + x * 0.05) * A.folha : 0) - 58 * k, y - 75 * k, { k, flip, ok: verde });
const CX = 101;
const cestoLargo = (o, topo) => {
  const L = CX - 44,
    R = CX + 44;
  xilo(
    o,
    [
      [L, topo],
      [R, topo],
      [R - 6, 67],
      [L + 6, 67],
    ],
    (x, y) => {
      const a = Math.floor((x - L) / 6),
        b = Math.floor((y - topo) / 4);
      const qy = (y - topo) % 4,
        qx = (x - L) % 6;
      let t = (a + b) % 2 ? (qy === 0 ? 3 : qy === 3 ? 0 : 2) : qx === 0 || qx === 5 ? 0 : qx < 3 ? 2 : 1;
      if (x > R - 16) t = Math.max(0, t - 1);
      return CASCA[t];
    },
    1.4
  );
  xilo(
    o,
    [
      [L - 4, topo - 5],
      [R + 4, topo - 5],
      [R + 5, topo - 2],
      [R + 4, topo + 1],
      [L - 4, topo + 1],
      [L - 5, topo - 2],
    ],
    (x, y) => casca(x, y * 2, 3, y < topo - 3 ? 4 : y < topo - 1 ? 3 : 1),
    1.5
  );
};
let LUGAR = null; // onde o personagem senta (meio do assento e as duas pontas da beirada)
const cabine = (o, { teto, solo = 32, topo = 55, copas = [], atras, frente, antes }) => {
  if (antes) antes(o);
  panoNoite({
    ...o,
    set: (x, y, c) => {
      const u = Math.max(0, (y - 88) / 22);
      o.set(x - 6 - (A.manta ? Math.round(u * (A.manta + Math.sin(A.fase * 1 + x * 0.09) * 1.2)) : 0), y + (A.manta ? Math.round(u * Math.sin(A.fase + x * 0.11) * 1.6) : 0), c);
    },
  });
  tronco(o, CX - 34, teto, topo, true);
  tronco(o, CX + 30, teto, topo, true);
  if (atras) atras(o);
  {
    const O = {
      ...o,
      set: (x, y, c) => {
        if (y > teto - 8) o.set(x, y, c);
      },
    };
    copas.forEach(([x, y, k, fl]) => tufoCopa(O, x, y, k, fl));
    cola(O, ARV, CX - 58, solo - 134);
  }
  cola(o, JARD, CX - 24, solo - 3);
  LUGAR = [o.fixo(76, 54), o.fixo(62, 54), o.fixo(140, 54)];
  cestoLargo(o, topo);
  tronco(o, CX - 44, teto, 63);
  tronco(o, CX + 39, teto, 63);
  if (frente) frente(o);
};
const teto = (o, base, p = {}) => {
  const q = { top: base - 25, base, cx: CX, rx: 55, ...p };
  roxo(o, q);
  [
    [-26, 2],
    [0, 5],
    [26, 2],
  ].forEach(([x, y], i) => vento(o, CX + x - 3, base - 8 + y - (p.alto || 0), 4, i === 1 ? 5.4 : 4.8, "#e6dcff", { w: 1 }));
};
/* ===== Jabu: sela final com cintos ===== */
const curvaS = (P) => {
  const R = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[i],
      c = P[i + 1],
      e = P[Math.min(P.length - 1, i + 2)];
    const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 2);
    for (let j = 0; j < n; j++) {
      const t = j / n,
        q = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t ** 3);
      R.push([q(0), q(1)]);
    }
  }
  return R;
};
const cinta = (o, P, w, pal, { ponto = "#f3e3bb", trama = 0 } = {}) => {
  const L = curvaS(P);
  const N = L.map((p, i) => {
    const a = L[Math.max(0, i - 2)],
      b = L[Math.min(L.length - 1, i + 2)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  L.forEach(([x, y], i) => {
    for (let q = -w / 2 - 1.4; q <= w / 2 + 1.4; q += 0.5) o.set(Math.round(x + N[i][0] * q), Math.round(y + N[i][1] * q), TI);
  });
  L.forEach(([x, y], i) => {
    for (let q = -w / 2; q <= w / 2; q += 0.5) {
      const u = q / (w / 2);
      const luz = N[i][0] * u * -1 - N[i][1] * u;
      let c = pal[luz > 0.55 ? 3 : luz > -0.45 ? 2 : 1];
      const z = Math.floor(i / 2) % 6;
      if (trama && Math.abs(u) < 0.55) {
        const v = Math.abs(((i / 2) % 8) - 4) / 4;
        if (Math.abs(Math.abs(u) - v * 0.55) < 0.24) c = ponto;
      } else if (!trama && Math.abs(u) < 0.2 && z < 2) c = ponto;
      o.set(Math.round(x + N[i][0] * q), Math.round(y + N[i][1] * q), c);
    }
  });
};
const fivela = (o, x, y, w = 5, h = 5) => {
  xilo(
    o,
    [
      [x - w, y - h],
      [x + w, y - h],
      [x + w, y + h],
      [x - w, y + h],
    ],
    (X, Y) => CO.ouro[Y < y - h + 2 ? 3 : X > x + w - 2 || Y > y + h - 2 ? 1 : 2],
    1.3
  );
  for (let i = -w + 3; i < w - 2; i++) for (let j = -h + 3; j < h - 2; j++) o.set(Math.round(x + i), Math.round(y + j), TI);
  goiva(o, x - w + 2, y, x + w - 2, y, CO.ouro[3]);
};
const argola = (o, x, y, r = 4) => {
  forma(
    o,
    [x - r, y - r, x + r, y + r],
    (X, Y) => {
      const h = Math.hypot(X - x, Y - y);
      return h < r && h > r - 2;
    },
    (X, Y) => CO.ouro[X + Y < x + y - r * 0.6 ? 3 : X + Y > x + y + r * 0.6 ? 1 : 2],
    1
  );
};
// o pelo cobre a ponta do cinto, que some por baixo da barriga
const selaJabu = (o, cintos, antes) => {
  cabine(o, {
    antes,
    teto: -2,
    solo: 47,
    topo: 55,
    copas: [
      [CX - 22, -2, 0.85],
      [CX + 22, -3, 0.85, true],
      [CX - 30, 4, 0.55],
      [CX + 31, 3, 0.55, true],
    ],
  });
  teto(o, -9, {
    top: -44 - A.sobe,
    alto: 6,
    n: 7,
    w: (t) => {
      const c = Math.sqrt(Math.max(0, 1 - (1 - t) ** 2));
      return Math.min(1.03, c * 0.98 + (0.05 + A.estufa) * Math.sin(t * 3.14 * 3));
    },
  });
  nuvem(o, CX + 2, -39 - Math.round(A.sobe), 0.95, BC, TI, 1.8);
  [
    [-38, -7, 0.3],
    [-13, -6, 0.34],
    [14, -5, 0.32],
    [39, -7, 0.3],
  ].forEach(([x, y, k], i) => tufoCopa(o, CX + x, y + 9, k, i % 2));
  cintos(o);
};
/* ===== cintos com lógica: lingueta presa no cesto > cinta > fivela > some no pelo da barriga ===== */
const TR = [CO.jabu, { ponto: "#e6dcff", trama: 1 }];
// no fim da barriga o cinto escurece e some entre os fios do pelo (beirada desfiada)
const escurece = (c, n) =>
  "#" +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(c.slice(i, i + 2), 16) * n)
        .toString(16)
        .padStart(2, "0")
    )
    .join("");
const fita = (o, P, w = 7) =>
  cinta(
    {
      ...o,
      set: (x, y, c) => {
        const fim = 139 + [0, 5, 2, 7, 3, 6, 1, 4][(((x >> 1) % 8) + 8) % 8];
        if (y < fim && !(c === TI && y > 136)) o.set(x, y, y > 124 ? escurece(c, Math.max(0.62, 1 - (y - 124) / 46)) : c);
      },
    },
    P,
    w,
    ...TR
  );
// lingueta de couro roxo rebitada no cesto, com a argola embaixo
const lingueta = (o, x, semArgola) => {
  xilo(
    o,
    [
      [x - 4.5, 55],
      [x + 4.5, 55],
      [x + 4.5, 63],
      [x + 2, 67],
      [x - 2, 67],
      [x - 4.5, 63],
    ],
    (X, Y) => CO.jabu[X < x - 2 ? 3 : X > x + 2 ? 1 : 2],
    1.4
  );
  [
    [-2, 58],
    [1, 58],
  ].forEach(([q, y]) => {
    o.set(x + q, y, CO.ouro[3]);
    o.set(x + q, y + 1, CO.ouro[1]);
  });
  if (!semArgola) argola(o, x, 69, 4.2);
};
// o cinto aperta o pelo: umas mechinhas passam por cima da beirada
const aperta = (o, x, L) => L.forEach(([m, y]) => tufo(o, x + m * 8.5, y, 13, 4.4, -m * 4, inner(BR), 0.03));
const OUTRO = (x) => 202 - x;
const p1 = (o) => {
  [1, 0].forEach((e) => {
    const X = (x) => (e ? x : OUTRO(x));
    fita(
      o,
      [
        [68, 70],
        [67, 86],
        [66, 106],
        [66, 124],
        [68, 156],
      ].map(([x, y]) => [X(x), y])
    );
    aperta(o, X(66), [
      [-1, 128],
      [1, 133],
    ]);
    lingueta(o, X(68));
    fivela(o, X(66), 118, 6, 4.5);
  });
};
/* ===== animação do Jabu ===== */
const TAU = Math.PI * 2,
  sen = (t) => Math.sin(t * TAU),
  suave = (t) => t * t * (3 - 2 * t);
const pulso = (t, ini, dur) => {
  const u = ((((t - ini) % 1) + 1) % 1) / dur;
  return u < 1 ? Math.sin(u * Math.PI) ** 2 : 0;
};
// piscada: fecha rápido, segura um tico, abre devagar
const piscada = (t, ini, dur) => {
  const u = ((((t - ini) % 1) + 1) % 1) / dur;
  return u >= 1 ? 0 : u < 0.3 ? suave(u / 0.3) : u < 0.5 ? 1 : 1 - suave((u - 0.5) / 0.5);
};
function pernaA(o, x, B, far, fx, fy, qf) {
  const { E, C, part, line } = o;
  const dk = far ? 0.45 : 0,
    up = far ? -4 : 0,
    w = B.pw,
    t = B.py;
  const X = (y) => x + fx * Math.min(1, Math.max(0, (y - t + 12) / 40)),
    Y = (y) => y + up - fy * Math.min(1, Math.max(0, (y - t) / 36));
  const q = qf === undefined ? -fy * 0.018 : qf;
  part(
    BR,
    [
      C([
        [X(t), Y(t), w + 3],
        [X(144) + fy * 0.35, Y(144), w],
        [X(158), Y(158), w - 1],
      ]),
      E(X(164) + 4, Y(164), w + 4, 9, q),
    ],
    { dk }
  );
  for (let i = 0; i < 4; i++) tufo(o, X(144) - w * 0.75 + i * w * 0.5, Y(144), 13 + (i % 2) * 3, w * 0.36, -1 - fx * 0.12, inner(BR), dk + 0.05);
  [-4, 5].forEach((z) =>
    line(
      [
        [X(165) + 4 + z, Y(165) + z * q],
        [X(165) + 4 + z, Y(171) + z * q],
      ],
      BR[1]
    )
  );
  [-0.62, 0, 0.62].forEach((z) => flat(o, "#6a6480", [E(X(170) + 5 + z * w, Y(170.5) + z * w * q, 2, 1.6)]));
}
// pata esticada (voo): sai do corpo quase deitada. m=1 frente, -1 trás; ang = quanto cai (0 = deitada)
const pataV = (q) => {
  const m = q.m,
    c = Math.cos(q.ang) * m,
    z = Math.sin(q.ang);
  return [q.x + c * q.l, q.y + z * q.l, c, z];
};
function pernaV(o, q, B, far) {
  const { E, C, part, line } = o,
    dk = far ? 0.4 : 0,
    w = B.pw,
    [px, py, c, z] = pataV(q),
    m = q.m;
  const at = (u, v = 0) => [q.x + c * q.l * u, q.y + z * q.l * u + Math.sin(u * Math.PI) * q.dobra + v];
  const v = q.dir ?? m,
    g = q.g ?? q.ang * m * 0.55;
  part(
    BR,
    [
      C([
        [...at(0), w + 6],
        [...at(0.5), w + 1],
        [...at(0.92), w - 2.5],
      ]),
      E(px + v * 3, py + 1, w + 4, 9.5, g),
    ],
    { dk }
  );
  // pelo comprido pendurado na perna, puxado para trás pelo vento
  for (let f = 0; f < 2; f++)
    for (let i = 0; i < 5; i++) {
      const [a, b] = at(0.18 + i * 0.155 + f * 0.05, f ? -5 : 3);
      tufo(o, a, b, 13 - i * 0.9 + (f ? 0 : 3), 5, -4, inner(BR), dk + 0.05 - f * 0.03);
    }
  const cg = Math.cos(g),
    sg = Math.sin(g),
    P = (a, b) => [px + v * 3 + (a * cg - b * sg), py + 1 + (a * sg + b * cg)];
  [-1, 4].forEach((k) => line([P(v * (w - 3), k - 3), P(v * (w + 2), k - 2)], BR[1]));
  [
    [-3, 6.5],
    [4, 6.8],
    [10, 5],
  ].forEach(([a, b]) => flat(o, "#6a6480", [E(...P(v * a, b), 2.1, 1.5, g)]));
}
// p: dy sobe/desce · ar respiração · deita 0 a 1 · rabo* · pernas = lista de patas esticadas (sem ela, em pé) · tomba inclinação
function jabu(o, K, p) {
  A = { ...PARADA, ...p.A };
  const D = p.deita || 0;
  if (p.tomba) {
    const k = p.tomba;
    o = leva(
      o,
      (x, y) => {
        const X = x - Math.round(k * (y - 100));
        return [X, y + Math.round(k * (X - 106))];
      },
      k
    );
  }
  const dy = p.dy + D * 28,
    aperto = Math.min(1, 32 / (25 + 28 * D));
  // deitado, o pelo se espalha no chão em vez de atravessar ele
  const noChao = (f) => leva(f, (x, y) => [x, y > 142 ? 142 + (y - 142) * aperto : y]);
  const B = { ...K, franja: p.franja || 30 };
  const { cx, cy, rx } = B,
    ry = B.ry + p.ar * 0.9;
  const F = p.pes || [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  if (p.puffs) p.puffs(o, true);
  // rabo: cada pedaço segue o de cima com atraso; raboG gira para trás (1 = esticado), raboO = quanto abana
  RABO(
    leva(
      o,
      (x, y) => {
        const u = Math.max(0, (y - 82) / 70),
          w = Math.sin(p.rabo - u * 1.7),
          g = p.raboG || 0;
        const a = g * (0.25 + 0.95 * Math.min(1, u * 1.5)) + (p.raboO || 0) * Math.sin(p.rabo - u * 2.1) * Math.min(1.1, u + 0.12);
        const X = x + w * p.raboF * u ** 1.25 - 40,
          Y = y - Math.abs(w) * u * 1.6 * (p.raboF ? 1 : 0) - 88,
          c = Math.cos(a),
          q = Math.sin(a);
        return [40 + X * c - Y * q, 88 + X * q + Y * c + dy * (1 - u * 0.4 * (1 - g))];
      },
      (p.raboG || 0) * 0.9
    ),
    ...B.raboEm
  );
  if (p.pernas)
    p.pernas.forEach(([q, far]) =>
      pernaV(
        leva(o, (x, y) => [x, y + dy]),
        q,
        B,
        far
      )
    );
  else {
    pernaA(o, B.pes[0] + B.longe, B, true, ...F[2]);
    pernaA(o, B.pes[1] + B.longe, B, true, ...F[3]);
    pernaA(o, B.pes[0], B, false, ...F[0]);
    pernaA(o, B.pes[1], B, false, ...F[1]);
  }
  const b = leva(noChao(o), (x, y) => [x, y + dy]);
  const { E, part } = b;
  const cima = cy - p.ar * 0.6;
  const costas = (x) => cima - ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)),
    barriga = (x) => cima + ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
  const ring = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    ring.push(E(cx + Math.cos(a) * (rx - 7), cima + Math.sin(a) * (ry - 7), 12 + rnd(i) * 3, 11 + rnd(i + 9) * 2));
  }
  const puxa = (x) => B.pes.reduce((v, q, i) => v + F[i][0] * 0.42 * Math.exp(-(((x - q) / 17) ** 2)), 0),
    ergue = (x) => B.pes.reduce((v, q, i) => v + F[i][1] * 0.55 * Math.exp(-(((x - q) / 15) ** 2)), 0);
  const n = Math.round((rx * 2) / 9.4);
  for (let i = 0; i < n; i++) {
    const x = cx - rx + 6 + (i * (rx * 2 - 12)) / (n - 1);
    tufo(b, x, barriga(x) - 12, B.franja + rnd(i) * 7 - ergue(x), 6.6, -2 + rnd(i + 3) * 2 + puxa(x));
  }
  part(BR, [E(cx, cima, rx, ry), ...ring]);
  const filas = Math.max(3, Math.round((B.ry * 2 - 26) / 13));
  for (let f = filas - 1; f >= 0; f--)
    for (let i = 0; i < Math.round((rx * 2) / 10); i++) {
      const x = cx - rx + 5 + i * 10 + (f % 2) * 5;
      if (x > cx + rx - 3) continue;
      const t = costas(x) + 9,
        z = barriga(x) - 4,
        y = t + (z - t) * (f / (filas - 1));
      if (z < t) continue;
      tufo(
        b,
        x,
        y,
        B.tira + rnd(i + f * 7) * 5 - (f === filas - 1 ? 6 + ergue(x) * 0.4 : 0),
        6.8,
        -2.5 + rnd(i * 3 + f) * 2 + (f === filas - 1 ? puxa(x) * 0.5 : 0),
        inner(BR),
        0.02 + (f / filas) * 0.12
      );
    }
  if (p.puffs) p.puffs(o, false);
  // sela: acompanha as costas e o alto balança com atraso (inclina linha por linha, sem borrar os pixels)
  const sy = Math.round(dy - p.ar * 1.1);
  selaJabu(
    leva(noChao(o), (x, y) => [x + Math.round(p.balanco * Math.max(-0.35, (62 - y) / 100)), y + sy]),
    p1
  );
  // cabeça: gira de leve no pescoço
  K.cab(gira(noChao(o), 168, 104, p.cab, 0, dy + p.cabY), 194, 70, K);
}
const NV = ["#7f9cc9", "#8fb0d8", "#b4cdea", "#d5e5f5", "#eef5fc", "#ffffff"];
const puff = (o, x, y, k, dk = 0) => {
  if (k < 0.12) return;
  o.part(NV, [o.E(x - 8 * k, y, 7 * k, 5 * k), o.E(x, y - 3 * k, 8 * k, 7 * k), o.E(x + 8 * k, y, 7 * k, 5 * k), o.E(x + 1 * k, y + 2 * k, 12 * k, 4 * k)], { dk });
};
const mistura = (a, b, k) => {
  if (typeof a === "number" || typeof b === "number") return (a || 0) + ((b || 0) - (a || 0)) * k;
  const z = {};
  for (const q of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) z[q] = mistura((a || {})[q], (b || {})[q], k);
  return z;
};
// patas em pé, deitadas e voando: [traseira de longe, dianteira de longe, traseira de perto, dianteira de perto]
const LONGE = [true, true, false, false];
const EM_PE = [84, 166, 62, 144].map((x, i) => ({ m: 1, dir: 1, g: 0, x: x + 1, y: i < 2 ? 117 : 121, l: 42, ang: Math.PI / 2, dobra: 0 }));
const DEITADAS = [
  { m: 1, dir: 1, g: 0, x: 62, y: 122, l: 34, ang: 0.12, dobra: 0 },
  { m: 1, dir: 1, g: 0, x: 166, y: 124, l: 68, ang: 0.06, dobra: 2 },
  { m: 1, dir: 1, g: 0, x: 36, y: 126, l: 34, ang: 0.12, dobra: 0 },
  { m: 1, dir: 1, g: 0, x: 144, y: 128, l: 78, ang: 0.06, dobra: 2 },
];
const noAr = (c) => {
  const est = (at) => Math.sin((c - at) * TAU),
    cai = (at) => Math.cos((c - at) * TAU);
  const P = (m, x, y, l, ang, dobra) => ({ m, dir: m, g: ang * m * 0.55, x, y, l, ang, dobra });
  return [
    P(-1, 58, 126, 67 + est(0.5) * 5, 0.2 + cai(0.5) * 0.1, 4),
    P(1, 158, 124, 80 + est(0) * 5, 0.22 + cai(0) * 0.1, 5),
    P(-1, 72, 128, 53 + est(0) * 5, 0.6 + cai(0) * 0.1, 4),
    P(1, 146, 126, 70 + est(0.5) * 5, 0.55 + cai(0.5) * 0.1, 5),
  ];
};
const patas = (L) => L.map((q, i) => [q, LONGE[i]]);

/* ---------- as poses: t vai de 0 a 1 ---------- */
// deitado, esperando: respira fundo, cochila, espia de vez em quando e mexe uma orelha
const deitado = (t) => {
  const ar = (1 - Math.cos(t * TAU)) / 2;
  return {
    ar,
    dy: -ar * 0.6,
    deita: 1,
    rabo: t * TAU,
    raboF: 0,
    raboG: 0.84,
    raboO: 0.07,
    balanco: sen(t + 0.1) * 1.2,
    cab: 0.02 + sen(t - 0.1) * 0.012,
    cabY: 17 - ar * 2,
    pernas: patas(DEITADAS),
    A: {
      fase: -t * TAU,
      brisa: 1.4,
      o1: -0.1 - pulso(t, 0.3, 0.1) * 0.32,
      o2: 0.08 + pulso(t, 0.36, 0.08) * 0.2,
      pisca: 0.97 - Math.max(0, suave(Math.min(1, Math.max(0, 1 - Math.abs(t - 0.62) / 0.13) * 1.6))) * 0.62,
      olhar: sen(t * 2) * 1.2,
      nx: 0,
      ny: -pulso(t, 0.55, 0.12) * 0.9,
      nr: pulso(t, 0.55, 0.12) * 0.5,
      folha: 1,
      estufa: ar * 0.02,
      sobe: ar * 1.6,
    },
  };
};
// em pé e feliz: abana o rabo, orelhas em pé, cabeça de um lado para o outro
const abanando = (t) => {
  const w = t * 3;
  const ar = (1 - Math.cos(t * TAU)) / 2;
  return {
    ar,
    dy: -ar * 0.4 + Math.abs(Math.sin(w * TAU)) * -0.5,
    rabo: w * TAU,
    raboF: 0,
    raboG: 0.92,
    raboO: 0.42,
    balanco: sen(w - 0.1) * 1.5,
    cab: sen(t) * 0.05,
    cabY: -ar * 1.8,
    A: {
      fase: -t * TAU * 2,
      brisa: 2,
      o1: 0.05 + sen(t + 0.2) * 0.07 + sen(w) * 0.03,
      o2: -0.05 + sen(t + 0.3) * 0.07 - sen(w) * 0.03,
      pisca: piscada(t, 0.42, 0.13),
      olhar: sen(t) * 1.4,
      ny: 0,
      folha: 1.5,
      estufa: ar * 0.03,
      sobe: ar * 2,
    },
  };
};
const PASSO = 20,
  APOIO = 0.68;
const pe = (t) => {
  t = ((t % 1) + 1) % 1;
  if (t < APOIO) return [PASSO - 2 * PASSO * (t / APOIO), 0];
  const u = (t - APOIO) / (1 - APOIO);
  return [-PASSO + 2 * PASSO * suave(u), Math.sin(u * Math.PI) ** 1.2 * 9];
};
const andando = (t) => {
  const s2 = t * 2;
  const dy = Math.cos((s2 + 0.08) * TAU) * 1.6;
  return {
    ar: 0.35 + 0.35 * sen(t),
    dy,
    rabo: t * TAU,
    raboF: 10,
    balanco: sen(t - 0.12) * 3,
    cab: Math.sin((s2 - 0.1) * TAU) * 0.026,
    cabY: Math.cos((s2 - 0.12) * TAU) * 1.1,
    pes: [pe(t), pe(t - 0.25), pe(t - 0.5), pe(t - 0.75)],
    A: {
      fase: -t * TAU,
      brisa: 3,
      o1: Math.sin((s2 - 0.2) * TAU) * 0.09 - 0.05,
      o2: Math.sin((s2 - 0.27) * TAU) * 0.08,
      olhar: 0.8,
      ny: Math.sin(s2 * TAU) * 0.4,
      nr: Math.max(0, sen(s2)) * 0.4,
      folha: 2,
      estufa: Math.max(0, Math.sin((s2 - 0.15) * TAU)) * 0.04,
      sobe: Math.max(0, Math.sin((s2 - 0.15) * TAU)) * 2.4,
    },
  };
};
// voando: plana com as patas abertas, quase deitadas; cada uma deixa nuvenzinhas para trás
const voando = (c, nuvens = 1) => {
  const Q = noAr(c);
  const puffs = nuvens
    ? (o, longe) =>
        [
          [Q[0], 0.5, true],
          [Q[1], 0, true],
          [Q[2], 0, false],
          [Q[3], 0.5, false],
        ].forEach(([q, at, far]) => {
          if (far !== longe) return;
          const nasce = at + 0.02,
            [X, Y] = pataV({ ...q, l: q.m < 0 ? 56 : 72, ang: far ? 0.3 : 0.68 });
          for (let k = 2; k >= 0; k--) {
            const u = (((((c - nasce) % 1) + 1) % 1) + k) / 2.4;
            if (u >= 1) continue;
            puff(o, X + 2 - u * 92, Y + 15 + u * 9 - Math.sin(u * 3) * 3, (u < 0.14 ? u / 0.14 : 1 - (u - 0.14) * 0.95) * (far ? 0.8 : 1.05), far ? 0.28 : 0);
          }
        })
    : null;
  return {
    ar: 0.5 + 0.4 * Math.sin(c * TAU + 1),
    dy: Math.sin(c * TAU) * 5,
    tomba: -0.035 + Math.cos(c * TAU) * 0.03,
    puffs,
    franja: 23,
    rabo: c * TAU,
    raboF: 0,
    raboG: 1,
    raboO: 0.3,
    balanco: -3 + Math.sin((c - 0.15) * TAU) * 2.2,
    cab: -0.02 - Math.cos((c - 0.1) * TAU) * 0.03,
    cabY: Math.sin((c - 0.12) * TAU) * 1.4,
    pernas: patas(Q),
    A: {
      fase: c * TAU * 2,
      brisa: 2.6,
      sopro: 5,
      manta: 2.4,
      o1: -0.42 + Math.sin(c * TAU * 2) * 0.07,
      o2: -0.36 + Math.sin(c * TAU * 2 + 0.9) * 0.08,
      pisca: piscada(c, 0.3, 0.2),
      olhar: 1.2,
      ny: Math.sin(c * TAU * 2) * 0.4,
      folha: 2,
      estufa: 0.03 + Math.max(0, Math.sin((c - 0.2) * TAU)) * 0.035,
      sobe: 2 + Math.sin((c - 0.2) * TAU) * 2,
    },
  };
};
// passagens de uma pose para a outra
const entre = (a, b, L, M, k) => ({
  ...mistura({ ...a, pernas: 0, puffs: 0, pes: 0 }, { ...b, pernas: 0, puffs: 0, pes: 0 }, k),
  puffs: null,
  pes: null,
  franja: 30 + ((b.franja || 30) - 30) * k,
  pernas: patas(L.map((q, i) => mistura(q, M[i], k))),
});
const levantando = (t) => {
  const k = suave(t);
  const p = entre(deitado(0), abanando(0), DEITADAS, EM_PE, k);
  return { ...p, cabY: p.cabY - Math.sin(k * Math.PI) * 5, balanco: Math.sin(k * Math.PI) * -4, A: { ...p.A, pisca: Math.max(0, 0.97 - t * 2.6) } };
};
const decolando = (t) => {
  const k = suave(t);
  const p = entre(andando(0), voando(0, 0), EM_PE, noAr(0), k);
  return { ...p, dy: p.dy + Math.sin(Math.min(1, t * 2.4) * Math.PI) * 7, balanco: p.balanco + Math.sin(t * Math.PI) * 3 };
};

/** Cada animação: quadros, quadros por segundo e de que lado ele olha (0 = para você, 1 = de lado). */
export const JABU_POSES = {
  deitado: { n: 48, fps: 10, rosto: 0, pose: (i) => deitado(i / 48) },
  levantando: { n: 14, fps: 12, rosto: 0, pose: (i) => levantando(i / 13) },
  abanando: { n: 36, fps: 15, rosto: 0, pose: (i) => abanando(i / 36) },
  andando: { n: 30, fps: 20, rosto: 1, pose: (i) => andando(i / 30) },
  decolando: { n: 12, fps: 14, rosto: 1, pose: (i) => decolando(i / 11) },
  voando: { n: 36, fps: 12, rosto: 1, pose: (i) => voando(i / 36) },
};
const PE = 173,
  BORDA = { l: 52, t: 66, r: 50, b: 20 }; // PE = linha do chão no desenho
/** Um quadro inteiro (sem o personagem) e o lugar dele: [x, y do assento, inclinação]. */
export function jabuFrame(nome, i, arte) {
  ARV = arte.tree;
  JARD = arte.planter;
  const Q = JABU_POSES[nome];
  const { c } = paint(256, 182, (o) => jabu(o, ROSTOS[Q.rosto], Q.pose(i)), BORDA);
  const [a, b, e] = LUGAR;
  return { c, seat: [a[0] + BORDA.l, a[1] + BORDA.t, Math.atan2(e[1] - b[1], e[0] - b[0])] };
}
/** Todos os quadros lado a lado, 8 por linha, cortados do mesmo jeito. `rest` deixa a tela respirar. */
export async function jabuSheet(nome, arte, rest = async () => {}) {
  const Q = JABU_POSES[nome],
    L = [];
  let x0 = 1e4,
    y0 = 1e4,
    x1 = 0,
    y1 = 0;
  for (let i = 0; i < Q.n; i++) {
    const f = jabuFrame(nome, i, arte);
    L.push(f);
    const W = f.c.width,
      D = f.c.getContext("2d").getImageData(0, 0, W, f.c.height).data;
    for (let k = 3; k < D.length; k += 4)
      if (D[k]) {
        const x = (k >> 2) % W,
          y = Math.floor((k >> 2) / W);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    await rest();
  }
  const w = x1 - x0 + 1,
    h = y1 - y0 + 1,
    c = document.createElement("canvas");
  c.width = w * Math.min(COLS, Q.n);
  c.height = h * Math.ceil(Q.n / COLS);
  const g = c.getContext("2d");
  L.forEach((f, i) => g.drawImage(f.c, x0, y0, w, h, (i % COLS) * w, Math.floor(i / COLS) * h, w, h));
  return { c, info: { n: Q.n, fps: Q.fps, w, h, ax: 106 + BORDA.l - x0, ay: PE + BORDA.t - y0, seat: L.map(({ seat: [x, y, a] }) => [x - x0, y - y0, Math.round(a * 1000) / 1000]) } };
}
