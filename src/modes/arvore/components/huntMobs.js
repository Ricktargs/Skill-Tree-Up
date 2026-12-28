/* =========================================================
   MOBS DA CAÇADA
   Desenhados por partes: cada uma com tons chapados e contorno.
   As armas, os braços e as pernas mudam de lugar em cada pose
   (andar, preparar, bater), sem perder a nitidez do pixel.
   Imagem em public/skins/animais/mob-<nome>.png (todas as poses
   lado a lado) substitui o desenho.
========================================================= */
import { skinImg } from "../../../shared/skins.js";

const mk = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d") };
};
const LX = -0.5,
  LY = -0.72,
  LZ = 0.48;
export function paint(w, h, fn, { l = 0, t = 0, r = 0, b = 0 } = {}) {
  const W = w + l + r,
    H = h + t + b;
  const B = new Array(W * H).fill(null),
    lights = [];
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  // giro em volta de um ponto (braço, arma, cabeça): vale para tudo o que for desenhado dentro de `turn`
  let T = null;
  const at = (x, y) => {
    if (!T) return [x + l, y + t];
    const X = x - T.x,
      Y = y - T.y;
    return [T.x + X * T.c - Y * T.s + T.dx + l, T.y + X * T.s + Y * T.c + T.dy + t];
  };
  const turn = (x, y, a, f, dx = 0, dy = 0) => {
    const old = T;
    T = { x, y, a, c: Math.cos(a), s: Math.sin(a), dx, dy };
    f();
    T = old;
  };
  const dot = (x, y, c) => {
    x = Math.round(x);
    y = Math.round(y);
    if (inside(x, y)) B[y * W + x] = c;
  };
  const set = (x, y, c) => {
    const [X, Y] = at(x, y);
    // girado: não deixa buraquinhos
    if (T && T.a) {
      dot(X + 0.5, Y, c);
      dot(X, Y + 0.5, c);
    }
    dot(X, Y, c);
  };
  // formas -> [x,y,luz]
  const E = (ex, ey, rx, ry, q = 0) => {
    const [cx, cy] = at(ex, ey),
      rot = q + (T ? T.a : 0);
    const o = [],
      m = Math.max(rx, ry) + 1,
      ca = Math.cos(rot),
      sa = Math.sin(rot);
    for (let y = Math.floor(cy - m); y <= cy + m; y++)
      for (let x = Math.floor(cx - m); x <= cx + m; x++) {
        const a = x - cx,
          b = y - cy,
          u = (a * ca + b * sa) / rx,
          v = (-a * sa + b * ca) / ry,
          d = u * u + v * v;
        if (d > 1) continue;
        const nx = (u * ca) / 1 - (v * sa) / 1,
          ny = u * sa + v * ca;
        o.push([x, y, nx * LX + ny * LY + Math.sqrt(1 - d) * LZ]);
      }
    return o;
  };
  const C = (pts) => {
    const p = pts.map(([x, y, r]) => [...at(x, y), r]);
    const M = new Map();
    for (let i = 0; i < p.length - 1; i++) {
      const [x1, y1, r1] = p[i],
        [x2, y2, r2] = p[i + 1],
        dx = x2 - x1,
        dy = y2 - y1,
        L = dx * dx + dy * dy || 1,
        m = Math.max(r1, r2) + 1;
      for (let y = Math.floor(Math.min(y1, y2) - m); y <= Math.max(y1, y2) + m; y++)
        for (let x = Math.floor(Math.min(x1, x2) - m); x <= Math.max(x1, x2) + m; x++) {
          const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L)),
            r = r1 + (r2 - r1) * t,
            u = (x - x1 - dx * t) / r,
            v = (y - y1 - dy * t) / r,
            d = u * u + v * v;
          if (d > 1) continue;
          const l = u * LX + v * LY + Math.sqrt(1 - d) * LZ,
            k = x + "," + y,
            q = M.get(k);
          if (!q || q[3] > d) M.set(k, [x, y, l, d]);
        }
    }
    return [...M.values()];
  };
  const P = (pts, l0 = 0.75, l1 = -0.1) => {
    const p = pts.map(([x, y]) => at(x, y));
    const o = [],
      ys = p.map((a) => a[1]),
      xs = p.map((a) => a[0]),
      y0 = Math.min(...ys),
      y9 = Math.max(...ys),
      x0 = Math.min(...xs),
      x9 = Math.max(...xs);
    for (let y = Math.floor(y0); y <= y9; y++) {
      const X = [];
      for (let i = 0; i < p.length; i++) {
        const [a, b] = p[i],
          [e, f] = p[(i + 1) % p.length];
        if ((b <= y && f > y) || (f <= y && b > y)) X.push(a + ((y - b) / (f - b)) * (e - a));
      }
      X.sort((a, b) => a - b);
      for (let i = 0; i + 1 < X.length; i += 2)
        for (let x = Math.round(X[i]); x <= Math.round(X[i + 1]); x++) {
          const t = ((x - x0) / (x9 - x0 + 1) + (y - y0) / (y9 - y0 + 1)) / 2;
          o.push([x, y, l0 + (l1 - l0) * t]);
        }
    }
    return o;
  };
  // parte: R=[contorno, escuro..claro]; shapes juntas formam um corpo só
  const part = (R, shapes, { dk = 0, line = true, tex } = {}) => {
    const M = new Map();
    for (const s of shapes)
      for (const [x, y, l] of s) {
        const k = x + "," + y;
        const q = M.get(k);
        if (q === undefined || l > q) M.set(k, l);
      }
    if (line)
      M.forEach((l, k) => {
        const [x, y] = k.split(",").map(Number);
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ])
          if (!M.has(x + a + "," + (y + b))) dot(x + a, y + b, R[0]);
      });
    const n = R.length - 1;
    M.forEach((l, k) => {
      const [x, y] = k.split(",").map(Number);
      let v = l - dk + (tex ? tex(x, y) : 0);
      const i = v > 0.86 ? n : v > 0.52 ? n - 1 : v > 0.12 ? Math.max(1, n - 2) : v > -0.32 ? Math.max(1, n - 3) : 1;
      dot(x, y, R[Math.max(1, i)]);
    });
  };
  const line = (pts, c, t = 1) => {
    const p = pts.map(([x, y]) => at(x, y));
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = p[i],
        [e, f] = p[i + 1],
        n = Math.ceil(Math.max(Math.abs(e - a), Math.abs(f - b))) || 1;
      for (let j = 0; j <= n; j++) for (let q = 0; q < t; q++) dot(a + ((e - a) * j) / n, b + ((f - b) * j) / n + q, c);
    }
  };
  const glow = (x, y, r, c) => lights.push([...at(x, y), r, c]);
  // brilho: olho ou núcleo com 3 tons
  const eye = (x, y, rx, ry, G) => {
    for (let j = -Math.ceil(ry); j <= ry; j++)
      for (let i = -Math.ceil(rx); i <= rx; i++) {
        const d = (i / rx) ** 2 + (j / ry) ** 2;
        if (d <= 1.05) set(x + i, y + j, G[d < 0.25 ? 2 : d < 0.7 ? 1 : 0]);
      }
  };
  const mir = (cx, f) => {
    f(1, (x) => x);
    f(-1, (x) => 2 * cx - x);
  };
  fn({ set, E, C, P, part, line, glow, eye, mir, turn });
  const { c, g } = mk(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (B[y * W + x]) {
        g.fillStyle = B[y * W + x];
        g.fillRect(x, y, 1, 1);
      }
  return { c, lights };
}
const O = "#17101f";
const MAD = [O, "#3b2530", "#5e3b35", "#8a5a3e", "#b98350", "#e0b273"];
const CAS = [O, "#2b1f2e", "#43303a", "#5f4644", "#806150", "#a5836a"];
const MUS = [O, "#17383a", "#235443", "#3a7a45", "#67a54a", "#a9d45f"];
const OSS = [O, "#5b4a5c", "#8b7678", "#c0a996", "#e6d6b4", "#fdf6da"];
const ACO = [O, "#2b3050", "#434e74", "#667a9c", "#96b0c2", "#d6e8e4"];
const PED = [O, "#2f3142", "#4b5063", "#6d7386", "#969dab", "#c9d0d4"];
const PINH = [O, "#0f2b33", "#184a45", "#226650", "#3f8a5a", "#7dbb68"];
const PAL = [O, "#3f3a4e", "#6c657a", "#a09a9f", "#cfc8b8", "#f3eedb"];
const OUT = [O, "#5a1f1c", "#8f3420", "#c45a24", "#e8932f", "#ffd061"];
const VER = [O, "#4d1238", "#84203f", "#bd3a3f", "#e5694a", "#ffb06a"];
const AMB = [O, "#6b2a22", "#a84a20", "#dd7f22", "#f8b73a", "#ffe98a"];
const ESC = [O, "#1d1428", "#2c1f3a", "#40304f", "#5b4769", "#7e6789"];
const ROX = [O, "#3a1a5a", "#5f2c86", "#8d49b4", "#bd78d8", "#eebcf4"];
const FL = [O, "#4a1c4e", "#7c2f74", "#b04a93", "#dd7fb4", "#ffc3dc"];
const LUZ = { c: [["#1f9fb8", "#5fe8e0", "#f2fffa"], "#5fe8e0"], l: [["#e0621c", "#ffc043", "#fffbd6"], "#ffc043"], r: [["#a02ad0", "#f07af0", "#fff0ff"], "#f07af0"] };
const kit = (o) => {
  const { set, E, C, P, part, line, glow, eye } = o;
  const leaf = (x, y, dx, dy, w, R = MUS, l = 0.95) => {
    const n = Math.hypot(dx, dy),
      a = (-dy / n) * w,
      b = (dx / n) * w;
    part(R, [
      P(
        [
          [x - a, y - b],
          [x + dx * 0.45 - a * 1.1, y + dy * 0.45 - b * 1.1],
          [x + dx, y + dy],
          [x + dx * 0.45 + a * 1.1, y + dy * 0.45 + b * 1.1],
          [x + a, y + b]
        ],
        l,
        l - 1
      )
    ]);
    line(
      [
        [x, y],
        [x + dx * 0.75, y + dy * 0.75]
      ],
      R[2]
    );
  };
  const leaves = (L, R) => L.forEach(([x, y, dx, dy, w = 6, l]) => leaf(x, y, dx, dy, w, R, l));
  const wood = (p, d = 0, R = MAD) => part(R, [C(p)], { dk: d });
  const oco = (cx, cy, rx, ry, G) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d < 1) set(x, y, O);
        const e = ((x - cx) / (rx * 0.62)) ** 2 + ((y - cy) / (ry * 0.72)) ** 2;
        if (e < 1) set(x, y, LUZ[G][0][e < 0.2 ? 2 : e < 0.55 ? 1 : 0]);
      }
    glow(cx, cy, Math.max(rx, ry) * 2.4, LUZ[G][1]);
  };
  // costelas de frente
  const costF = (cx, y0, w, n, gap, R = OSS) => {
    for (let i = 0; i < n; i++) {
      const y = y0 + i * gap,
        k = w * (1 - i * 0.1);
      for (const s of [-1, 1])
        part(R, [
          C([
            [cx + s * 1.5, y, 1.5],
            [cx + s * k * 0.7, y - 1.5, 1.7],
            [cx + s * k, y + 4, 1.4],
            [cx + s * k * 0.75, y + gap * 0.9 + 2, 1]
          ])
        ]);
    }
    for (let i = 0; i <= n; i++) part(R, [E(cx, y0 - 2 + i * gap, 2.6, 2)]);
  };
  const olho = (x, y, rx, ry, G, k = 2) => {
    for (let j = -Math.ceil(ry); j <= ry; j++) for (let i = -Math.ceil(rx); i <= rx; i++) if ((i / rx) ** 2 + (j / ry) ** 2 <= 1.02) set(x + i, y + j, O);
    eye(x, y, k, k, LUZ[G][0]);
    glow(x, y, 17, LUZ[G][1]);
  };
  const cogu = (x, y, r, R) => {
    part(OSS, [
      C([
        [x, y + 2, r * 0.22 + 0.4],
        [x, y + r, r * 0.26 + 0.5]
      ])
    ]);
    part(R, [
      P(
        [
          [x - r, y + 2],
          [x - r * 0.7, y - r * 0.5],
          [x, y - r * 0.75],
          [x + r * 0.7, y - r * 0.5],
          [x + r, y + 2]
        ],
        1,
        -0.1
      )
    ]);
    set(x - r * 0.35, y - 1, R[5]);
    set(x + r * 0.3, y - r * 0.3, R[5]);
  };
  const musgo = (L, R = MUS) => {
    part(
      R,
      L.map((a) => E(...a))
    );
  };
  const pinga = (L, R = MUS) =>
    L.forEach(([x, y, l]) =>
      part(R, [
        C([
          [x, y, 2.4],
          [x - 1, y + l, 0.9]
        ])
      ])
    );
  const perna = (p, d = 0, R = CAS) => {
    part(R, [C(p)], { dk: d });
    const [x, y] = p[p.length - 1];
    {
      part(ESC, [
        P(
          [
            [x - 4, y - 1],
            [x + 4, y - 1],
            [x + 6, y + 7],
            [x - 7, y + 7]
          ],
          0.8,
          -0.1
        )
      ]);
      line(
        [
          [x - 1, y + 2],
          [x - 1, y + 6]
        ],
        O
      );
    }
  };
  const mao = (x, y, s, R = MAD, k = 1) => {
    for (const [a, b] of [
      [-5, 8],
      [-1, 11],
      [3, 10],
      [6, 5]
    ])
      part(R, [
        C([
          [x, y, 1.9 * k],
          [x + a * s * 0.6 * k, y + b * 0.55 * k, 1.5 * k],
          [x + a * s * k, y + b * k, 0.7]
        ])
      ]);
    part(R, [E(x, y, 3.4 * k, 3 * k)]);
  };
  return { leaf, leaves, wood, oco, costF, olho, cogu, musgo, pinga, perna, mao };
};
// manto e gola de folhas da Dama-Corça
const vest = (o, k) => {
  const { part, P, mir } = o;
  return {
    manto(cx, y, n, w, dw, A, B, len = 26, dy = 17) {
      part(CAS, [
        P(
          [
            [cx - w * 0.8, y - 6],
            [cx + w * 0.8, y - 6],
            [cx + w + dw * n, y + n * dy - 2],
            [cx + w * 0.4, y + n * dy + 8],
            [cx - w * 0.4, y + n * dy + 4],
            [cx - w - dw * n, y + n * dy]
          ],
          0.1,
          -0.7
        )
      ]);
      for (let r = n - 1; r >= 0; r--) {
        const W = w + r * dw,
          q = Math.max(4, Math.round(W / 7.5));
        for (let i = 0; i < q; i++) {
          const u = (i / (q - 1)) * 2 - 1;
          k.leaf(cx + u * W, y + r * dy, u * 9, len, 8, r % 2 ? B : A, 0.95 - Math.abs(u + 0.4) * 0.35);
        }
      }
    },
    gola(cx, y, w, A, B) {
      mir(cx, (s, X) => {
        for (const [a, b, c, d] of [
          [1, -6, 15, 10],
          [0.85, 0, 11, 19],
          [0.6, 3, 6, 21]
        ])
          k.leaf(X(cx + w * a), y + b, s * c, d, 6.6, b ? A : B, s > 0 ? 0.65 : 0.95);
      });
      k.leaf(cx - w * 0.25, y + 4, -2, 18, 6, A);
      k.leaf(cx + w * 0.25, y + 4, 2, 18, 6, A, 0.75);
    }
  };
};

// `cx` = onde fica o meio dos pés · `pad` = espaço a mais para as armas levantadas
const ARTS = {
  cernudo: {
    file: "cernudo",
    w: 140,
    h: 164,
    cx: 68,
    pad: { t: 20, l: 14, r: 10 },
    frames: { idle: { up: 0 }, up: { up: 1 } },
    draw(o, k, q) {
      const { part, E, C, P, line, set, glow, mir, turn } = o;
      const cajado = () => {
        k.wood([
          [118, 160, 2.6],
          [114, 100, 2.6],
          [118, 50, 2.6],
          [112, 34, 2]
        ]);
        k.wood([
          [118, 50, 2],
          [126, 40, 1.6],
          [122, 26, 1]
        ]);
        k.wood([
          [112, 36, 1.8],
          [106, 26, 1]
        ]);
        for (let j = -9; j <= 9; j++)
          for (let i = -6; i <= 6; i++) if (Math.abs(i) / 6 + Math.abs(j) / 9 < 1.05) set(115 + i, 27 + j, Math.abs(i) / 6 + Math.abs(j) / 9 > 0.86 ? O : i < -1 && j < 1 ? "#fffbd6" : i < 2 ? "#ffc043" : "#e0621c");
        glow(115, 27, 36, "#ffc043");
      };
      turn(114, 82, q.up * 0.1, cajado, q.up * 3, -q.up * 17);
      part(CAS, [
        P(
          [
            [40, 62],
            [96, 62],
            [108, 150],
            [92, 158],
            [80, 150],
            [66, 160],
            [52, 150],
            [40, 158],
            [28, 150]
          ],
          0.3,
          -0.6
        )
      ]);
      for (let r = 4; r >= 0; r--) {
        const y = 66 + r * 17,
          w = 26 + r * 6,
          n = 5 + (r >> 1);
        for (let i = 0; i < n; i++) {
          const u = (i / (n - 1)) * 2 - 1;
          k.leaf(68 + u * w, y, u * 9, 26, 8, r % 2 ? PINH : MUS, 0.95 - Math.abs(u - -0.4) * 0.35);
        }
      }
      // abertura do manto com o peito oco
      part(CAS, [
        P(
          [
            [56, 70],
            [80, 70],
            [76, 112],
            [60, 112]
          ],
          0.1,
          -0.5
        )
      ]);
      k.oco(68, 90, 10, 17, "l");
      k.costF(68, 79, 11, 4, 8);
      part(PINH, [E(42, 68, 14, 10), E(94, 68, 14, 10)]);
      k.leaves([
        [34, 64, -14, 12, 6],
        [40, 70, -10, 18, 6],
        [102, 64, 14, 12, 6],
        [96, 70, 10, 18, 6],
        [54, 68, -2, 18, 6],
        [82, 68, 2, 18, 6]
      ]);
      {
        const Y = q.up * 17,
          X = q.up * 3;
        k.wood(
          [
            [96, 76, 4.5],
            [108 + X, 92 - Y * 0.7, 3.6],
            [113 + X, 82 - Y, 3]
          ],
          0
        );
        for (const y of [78, 82, 86])
          part(MAD, [
            C([
              [110 + X, y - Y, 1.7],
              [118 + X, y - 1 - Y, 1.6]
            ])
          ]);
      }
      if (q.up) {
        k.wood(
          [
            [40, 76, 4.5],
            [20, 82, 3.6],
            [10, 66, 3]
          ],
          0.1
        );
        turn(10, 64, 2.6, () => k.mao(10, 64, 1));
      } else {
        k.wood(
          [
            [40, 76, 4.5],
            [24, 96, 3.6],
            [20, 110, 3]
          ],
          0.1
        );
        k.mao(19, 112, 1);
      }
      mir(68, (s, X) => {
        const pts = [];
        for (let i = 0; i <= 17; i++) {
          const a = -1.9 + i * 0.37,
            r = 19 - i * 0.82;
          pts.push([X(93 + Math.cos(a) * r), 38 + Math.sin(a) * r * 1.05, 6.4 - i * 0.28]);
        }
        part(PAL, [C([[X(76), 32, 6.4], [X(86), 21, 6.4], pts[0]]), C(pts)], { dk: s > 0 ? 0.12 : 0 });
        pts.forEach(([x, y, r], i) => {
          if (i % 2)
            line(
              [
                [x - r * 0.6, y - r * 0.6],
                [x + r * 0.5, y + r * 0.6]
              ],
              PAL[2]
            );
        });
      });
      part(OSS, [
        E(68, 38, 14.5, 13),
        P(
          [
            [55, 40],
            [81, 40],
            [78, 56],
            [73, 72],
            [63, 72],
            [58, 56]
          ],
          1.1,
          0
        )
      ]);
      line(
        [
          [68, 46],
          [68, 64]
        ],
        OSS[2]
      );
      line(
        [
          [61, 52],
          [64, 66]
        ],
        OSS[2]
      );
      line(
        [
          [75, 52],
          [72, 66]
        ],
        OSS[2]
      );
      line(
        [
          [64, 28],
          [67, 33],
          [65, 37]
        ],
        OSS[1]
      );
      for (const s of [-1, 1]) {
        set(68 + s * 3, 67, O);
        set(68 + s * 3, 68, O);
        set(68 + s * 4, 66, O);
      }
      for (let i = 0; i < 4; i++)
        line(
          [
            [64 + i * 3, 72],
            [64 + i * 3, 74]
          ],
          OSS[5]
        );
      k.olho(60, 44, 4.6, 4.4, "l");
      k.olho(76, 44, 4.6, 4.4, "l");
      line(
        [
          [53, 37],
          [63, 40]
        ],
        OSS[1],
        2
      );
      line(
        [
          [83, 37],
          [73, 40]
        ],
        OSS[1],
        2
      );
      k.leaves(
        [
          [62, 28, -8, -15, 4],
          [74, 28, 8, -15, 4],
          [68, 27, 0, -20, 4.5]
        ],
        PINH
      );
    }
  },
  boi: {
    file: "boi-raiz",
    w: 176,
    h: 172,
    cx: 88,
    pad: { t: 56, l: 70, r: 70 },
    frames: { idle: {}, a: { step: 1 }, b: { step: 2 }, up: { arm: [136, 34, 148, 50, -0.45] }, down: { arm: [142, 112, 146, 90, 1.95], front: true } },
    draw(o, k, q) {
      const { part, E, C, P, line, mir, eye, turn } = o;
      const machado = () => {
        // machado
        k.wood(
          [
            [150, 22, 3],
            [148, 90, 3.2],
            [146, 150, 3]
          ],
          0.05,
          CAS
        );
        part(PED, [
          P(
            [
              [146, 20],
              [166, 10],
              [175, 30],
              [167, 54],
              [146, 46]
            ],
            1.05,
            -0.2
          )
        ]);
        part(PED, [
          P(
            [
              [144, 24],
              [132, 18],
              [128, 33],
              [133, 48],
              [144, 42]
            ],
            0.9,
            0
          )
        ]);
        line(
          [
            [167, 12],
            [173, 30],
            [165, 52]
          ],
          PED[5],
          2
        );
        line(
          [
            [152, 24],
            [158, 34],
            [154, 42]
          ],
          PED[1]
        );
        k.pinga([
          [150, 20, 12],
          [146, 46, 9]
        ]);
      };
      const [hx, hy, ex, ey, giro] = q.arm || [146, 98, 142, 84, 0];
      const arma = () => turn(146, 98, giro, machado, hx - 146, hy - 98);
      if (!q.front) arma();
      {
        const d = q.step === 2 ? 6 : 0;
        k.perna(
          [
            [104, 116, 12],
            [112, 136 - d, 7],
            [104, 150 - d, 5.4],
            [106, 158 - d, 5]
          ],
          0.25
        );
      }
      {
        const d = q.step === 1 ? 6 : 0;
        k.perna(
          [
            [72, 116, 12],
            [62, 136 - d, 7],
            [70, 150 - d, 5.4],
            [66, 158 - d, 5]
          ],
          0
        );
      }
      k.leaves(
        [
          [70, 112, -8, 24, 7],
          [80, 114, -3, 28, 7],
          [92, 114, 3, 28, 7],
          [104, 112, 8, 24, 7]
        ],
        PINH
      );
      part(CAS, [
        P(
          [
            [46, 56],
            [128, 56],
            [118, 92],
            [108, 120],
            [68, 120],
            [58, 92]
          ],
          1,
          -0.4
        )
      ]);
      k.oco(88, 86, 19, 23, "l");
      k.costF(88, 72, 21, 4, 10);
      k.leaves(
        [
          [76, 112, -4, 12, 6],
          [88, 114, 0, 13, 6],
          [100, 112, 4, 12, 6]
        ],
        MUS
      );
      if (q.front) arma();
      k.wood(
        [
          [124, 64, 14],
          [ex, ey, 10],
          [hx, hy, 7]
        ],
        0.12,
        CAS
      );
      turn(
        146,
        98,
        giro,
        () => {
          for (const y of [94, 99, 104])
            part(CAS, [
              C([
                [140, y, 2.6],
                [151, y - 1, 2.4]
              ])
            ]);
        },
        hx - 146,
        hy - 98
      );
      k.wood(
        [
          [50, 64, 14],
          [30, 86, 10],
          [26, 108, 8.5]
        ],
        0,
        CAS
      );
      part(CAS, [E(25, 116, 9.5, 8.5)]);
      for (const x of [17, 23, 29])
        part(CAS, [
          C([
            [x, 118, 3],
            [x + 1, 126, 2.6]
          ])
        ]);
      for (const [x, y] of [
        [38, 72],
        [30, 90],
        [24, 104]
      ])
        line(
          [
            [x - 6, y],
            [x + 3, y + 7]
          ],
          CAS[1]
        );
      k.musgo([
        [46, 50, 20, 10],
        [128, 50, 20, 10]
      ]);
      k.leaves(
        [
          [36, 48, -14, 14, 6.4],
          [46, 54, -8, 20, 6.4],
          [138, 48, 14, 14, 6.4],
          [128, 54, 8, 20, 6.4],
          [60, 58, -3, 18, 6],
          [114, 58, 3, 18, 6]
        ],
        PINH
      );
      k.cogu(36, 36, 8, OUT);
      k.cogu(132, 38, 7, VER);
      mir(88, (s, X) => {
        part(
          PAL,
          [
            C([
              [X(100), 34, 7],
              [X(118), 34, 6.6],
              [X(134), 26, 5],
              [X(142), 12, 3],
              [X(140), 2, 1.2]
            ])
          ],
          { dk: s > 0 ? 0.12 : 0 }
        );
        line(
          [
            [X(112), 29],
            [X(113), 39]
          ],
          PAL[2]
        );
        line(
          [
            [X(119), 29],
            [X(121), 38]
          ],
          PAL[2]
        );
        part(CAS, [
          P(
            [
              [X(104), 42],
              [X(124), 44],
              [X(110), 54]
            ],
            0.7,
            0
          )
        ]);
      });
      part(OSS, [
        E(88, 40, 18, 14),
        P(
          [
            [71, 42],
            [105, 42],
            [100, 60],
            [101, 74],
            [95, 80],
            [81, 80],
            [75, 74],
            [76, 60]
          ],
          1.08,
          0
        )
      ]);
      line(
        [
          [88, 42],
          [88, 64]
        ],
        OSS[2]
      );
      line(
        [
          [79, 58],
          [81, 70]
        ],
        OSS[2]
      );
      line(
        [
          [97, 58],
          [95, 70]
        ],
        OSS[2]
      );
      line(
        [
          [94, 28],
          [92, 34],
          [96, 39]
        ],
        OSS[1]
      );
      for (const s of [-1, 1]) {
        eye(88 + s * 5, 73, 2.2, 2.8, [O, O, O]);
        k.olho(88 + s * 10, 48, 5.4, 4.6, "l", 2.2);
        line(
          [
            [88 + s * 17, 39],
            [88 + s * 4, 45]
          ],
          OSS[1],
          3
        );
      }
      part(ACO, [
        C([
          [84, 79, 1.2],
          [83, 86, 1.3],
          [88, 89, 1.3],
          [93, 86, 1.3],
          [92, 79, 1.2]
        ])
      ]);
      k.leaves(
        [
          [82, 29, -6, -13, 4],
          [94, 29, 6, -13, 4],
          [88, 28, 0, -16, 4.4]
        ],
        MUS
      );
    }
  },
  corca: {
    file: "dama-corca",
    w: 160,
    h: 186,
    cx: 80,
    pad: { t: 8, l: 0, r: 0 },
    frames: { idle: { up: 0 }, up: { up: 1 } },
    draw(o, k, q, h) {
      const { part, E, C, P, line, set, mir, glow } = o,
        cx = 80;
      h.manto(cx, 112, 4, 14, 9, FL, PINH);
      part(CAS, [
        P(
          [
            [cx - 17, 76],
            [cx + 17, 76],
            [cx + 9, 102],
            [cx + 14, 120],
            [cx - 14, 120],
            [cx - 9, 102]
          ],
          1,
          -0.3
        )
      ]);
      k.oco(cx, 91, 8, 12, "r");
      k.costF(cx, 83, 9.5, 3, 7.5);
      k.leaves(
        [
          [cx - 10, 112, -6, 20, 6],
          [cx + 10, 112, 6, 20, 6],
          [cx, 112, 0, 24, 6.4]
        ],
        PINH
      );
      h.gola(cx, 78, 21, FL, PINH);
      mir(cx, (s, X) => {
        const u = q.up * 18;
        k.wood(
          [
            [X(cx + 20), 82, 4.6],
            [X(cx + 38 + q.up * 3), 98 - u * 0.7, 3.6],
            [X(cx + 52), 82 - u, 3]
          ],
          s > 0 ? 0.12 : 0,
          CAS
        );
        for (const [a, b] of [
          [-5, -10],
          [0, -12],
          [5, -10],
          [8, -4]
        ])
          part(CAS, [
            C([
              [X(cx + 52), 80 - u, 1.8],
              [X(cx + 52 + a), 80 + b - u, 0.9]
            ])
          ]);
        k.leaves(
          [
            [X(cx + 34), 94 - u * 0.6, s * 4, 28, 6],
            [X(cx + 26), 88, s * 2, 26, 6]
          ],
          FL
        );
        const y = 56 - u * 1.2,
          z = 1 + q.up * 0.35;
        for (let j = -10; j <= 10; j++)
          for (let i = -10; i <= 10; i++) {
            const d = (i * i + j * j) / z / z;
            if (d < 54) set(X(cx + 54) + i, y + j, d > 38 ? O : LUZ.r[0][d < 8 ? 2 : d < 24 ? 1 : 0]);
          }
        glow(X(cx + 54), y, 30, "#f07af0");
        for (let i = 0; i < 5; i++) {
          const a = i * 1.26 + s;
          part(FL, [E(X(cx + 54) + Math.cos(a) * 14 * z, y + Math.sin(a) * 8 * z, 2.2, 1.6)]);
        }
        k.wood(
          [
            [X(cx + 8), 36, 3],
            [X(cx + 17), 24, 2.4],
            [X(cx + 20), 8, 1.1]
          ],
          s > 0 ? 0.12 : 0
        );
        k.wood(
          [
            [X(cx + 17), 24, 2.1],
            [X(cx + 30), 16, 1.6],
            [X(cx + 34), 4, 0.9]
          ],
          s > 0 ? 0.12 : 0
        );
        k.wood(
          [
            [X(cx + 26), 18, 1.6],
            [X(cx + 40), 20, 0.9]
          ],
          s > 0 ? 0.12 : 0
        );
        for (const [a, b] of [
          [20, 8],
          [34, 4],
          [40, 20],
          [29, 16]
        ]) {
          for (let i = 0; i < 4; i++) part(FL, [E(X(cx + a) + [0, 3, 0, -3][i], b + [-3, 0, 3, 0][i], 1.9, 1.9)], { line: i < 1 });
          set(X(cx + a), b, AMB[5]);
        }
        k.leaf(X(cx + 10), 50, s * 25, -4, 5.4, CAS, s > 0 ? 0.6 : 0.95);
      });
      mir(cx, (s, X) =>
        part(
          PINH,
          [
            C([
              [X(cx + 9), 42, 6],
              [X(cx + 16), 58, 4.6],
              [X(cx + 16), 76, 3.6],
              [X(cx + 20), 92, 1]
            ])
          ],
          { dk: s > 0 ? 0.25 : 0 }
        )
      );
      part(OSS, [
        E(cx, 48, 13, 12),
        P(
          [
            [cx - 12, 50],
            [cx + 12, 50],
            [cx + 7, 66],
            [cx + 5, 78],
            [cx - 5, 78],
            [cx - 7, 66]
          ],
          1.1,
          0
        )
      ]);
      line(
        [
          [cx, 50],
          [cx, 68]
        ],
        OSS[2]
      );
      part([O, O, O, O, O, O], [E(cx, 75, 2.6, 1.8)], { line: false });
      for (const s of [-1, 1]) {
        k.olho(cx + s * 7, 54, 4.4, 4.4, "r", 2);
        line(
          [
            [cx + s * 12, 46],
            [cx + s * 4, 48]
          ],
          OSS[2],
          2
        );
        line(
          [
            [cx + s * 7, 60],
            [cx + s * 5, 66]
          ],
          FL[3]
        );
      }
      for (const a of [-10, -3.4, 3.4, 10]) {
        for (let i = 0; i < 4; i++) part(FL, [E(cx + a + [0, 2.6, 0, -2.6][i], 37 + [-2.6, 0, 2.6, 0][i], 1.9, 1.9)], { line: i < 1 });
        set(cx + a, 37, AMB[5]);
      }
    }
  },
  galhada: {
    file: "galhada",
    w: 176,
    h: 172,
    cx: 104,
    pad: { t: 8, l: 44, r: 10 },
    frames: { idle: {}, a: { step: 1 }, b: { step: 2 }, low: { head: -0.42 }, sleep: { sleep: true, head: -0.5 } },
    draw(o, k, q) {
      const { part, E, C, P, eye, line, set, glow, turn } = o;

      const A = q.step === 1 ? 7 : 0,
        F = q.step === 2 ? 7 : 0;
      k.perna(
        [
          [86, 112, 10],
          [92, 130 - F, 5],
          [84, 144 - F, 3.6],
          [84, 162 - F, 3.4]
        ],
        0.35
      );
      k.perna(
        [
          [140, 106, 12],
          [150, 126 - A, 5.4],
          [142, 144 - A, 3.8],
          [142, 162 - A, 3.4]
        ],
        0.35
      );
      k.leaf(158, 92, 14, 10, 5, MUS, 0.7);
      k.leaf(157, 88, 17, 3, 5, MUS, 0.9);
      part(CAS, [
        C([
          [78, 94, 24],
          [110, 92, 19],
          [142, 94, 20]
        ])
      ]);
      for (let y = 70; y < 118; y++) for (let x = 84; x < 136; x++) if (((x - 109) / 23) ** 2 + ((y - 98) / 14.5) ** 2 < 1) set(x, y, O);
      for (let y = 80; y < 114; y++)
        for (let x = 92; x < 128; x++) {
          const d = ((x - 108) / 14) ** 2 + ((y - 98) / 10.5) ** 2;
          if (d < 1) set(x, y, q.sleep ? (d < 0.4 ? "#1f6f86" : "#17404f") : LUZ.c[0][d < 0.22 ? 2 : d < 0.55 ? 1 : 0]);
        }
      if (!q.sleep) glow(108, 98, 58, "#5fe8e0");
      for (const x of [90, 99, 108, 117, 126])
        part(OSS, [
          C([
            [x + 3, 80, 2],
            [x - 2, 96, 2.1],
            [x + 3, 114, 1.4]
          ])
        ]);
      part(MUS, [E(96, 75, 24, 8), E(124, 74, 22, 9), E(148, 80, 13, 9)]);
      for (const [x, l] of [
        [90, 14],
        [101, 8],
        [113, 11],
        [131, 15],
        [143, 20],
        [151, 12]
      ])
        part(MUS, [
          C([
            [x, 80, 2.8],
            [x - 1, 80 + l, 1]
          ])
        ]);
      for (const [x, y, R] of [
        [108, 66, VER],
        [132, 64, ROX]
      ]) {
        part(OSS, [
          C([
            [x, y + 3, 2],
            [x, y + 9, 2.4]
          ])
        ]);
        part(R, [
          P(
            [
              [x - 9, y + 3],
              [x - 6, y - 4],
              [x, y - 6],
              [x + 6, y - 4],
              [x + 9, y + 3]
            ],
            1,
            -0.1
          )
        ]);
        set(x - 3, y - 1, R[5]);
        set(x + 3, y - 2, R[5]);
        set(x + 2, y + 1, R[5]);
      }
      k.perna(
        [
          [66, 110, 12],
          [60, 130 - A, 6],
          [66, 146 - A, 4.2],
          [64, 162 - A, 3.8]
        ],
        0
      );
      k.perna(
        [
          [152, 106, 13],
          [162, 126 - F, 6],
          [154, 146 - F, 4.2],
          [155, 162 - F, 3.8]
        ],
        0
      );
      turn(78, 88, q.head || 0, () => {
        part(CAS, [
          C([
            [76, 88, 20],
            [60, 72, 14],
            [50, 60, 10]
          ])
        ]);
        for (const [x, y, a, b, w] of [
          [74, 72, 22, 8, 7],
          [80, 86, 22, 12, 7],
          [76, 98, 18, 20, 7],
          [64, 100, 6, 26, 7],
          [62, 62, 20, 8, 6],
          [70, 82, 14, 20, 7],
          [56, 88, -4, 26, 7],
          [60, 76, 8, 24, 7],
          [50, 74, -6, 24, 6]
        ])
          k.leaf(x, y, a, b, w, MUS, 0.95);
        const gal = (m, d) => {
          const X = (v) => 46 + (v - 46) * m;
          const b = (p) => part(MAD, [C(p.map(([x, y, r]) => [X(x), y, r]))], { dk: d });
          b([
            [52, 46, 4.4],
            [64, 38, 4],
            [78, 28, 3.2],
            [86, 12, 2.2],
            [84, 3, 1.1]
          ]);
          b([
            [64, 38, 3.4],
            [68, 24, 2.6],
            [64, 10, 1.2]
          ]);
          b([
            [78, 28, 2.8],
            [94, 26, 2.2],
            [102, 16, 1]
          ]);
          b([
            [70, 34, 2.4],
            [84, 38, 1.2]
          ]);
          b([
            [52, 46, 3],
            [56, 30, 2],
            [53, 20, 0.9]
          ]);
        };
        gal(-0.82, 0.25);
        gal(1, 0);
        for (const [x, y, a, b] of [
          [86, 8, 8, 5],
          [102, 16, 7, 5],
          [64, 9, 6, 4],
          [12, 8, 7, 5],
          [30, 9, 6, 4],
          [3, 17, 3, 5],
          [86, 38, 5, 3]
        ])
          part(MUS, [E(x, y, a, b)]);
        for (const [x, y] of [
          [91, 11],
          [104, 20],
          [60, 12],
          [16, 12],
          [34, 12]
        ]) {
          part(ROX, [E(x, y, 2.6, 2.4)]);
          set(x, y, LUZ.r[0][2]);
          glow(x, y, 8, "#f07af0");
        }
        part(CAS, [
          P(
            [
              [54, 54],
              [72, 50],
              [62, 63]
            ],
            0.8,
            0
          )
        ]);
        part(CAS, [
          P(
            [
              [34, 54],
              [20, 48],
              [28, 61]
            ],
            0.8,
            0
          )
        ]);
        part(OSS, [
          E(44, 55, 13, 11),
          P(
            [
              [32, 56],
              [55, 56],
              [50, 74],
              [46, 90],
              [36, 90],
              [34, 74]
            ],
            1.1,
            0
          )
        ]);
        line(
          [
            [43, 62],
            [42, 82]
          ],
          OSS[2]
        );
        line(
          [
            [36, 66],
            [38, 80]
          ],
          OSS[2]
        );
        line(
          [
            [50, 64],
            [47, 80]
          ],
          OSS[2]
        );
        line(
          [
            [40, 47],
            [43, 53],
            [41, 57]
          ],
          OSS[1]
        );
        for (const x of [38, 43]) {
          set(x, 84, O);
          set(x, 85, O);
          set(x + 1, 85, O);
          set(x + 1, 86, O);
        }
        for (let i = 0; i < 4; i++)
          line(
            [
              [37 + i * 3, 89],
              [37 + i * 3, 92]
            ],
            OSS[5]
          );
        for (const x of [37, 51]) {
          for (let j = -5; j <= 5; j++) for (let i = -4; i <= 4; i++) if ((i / 4.4) ** 2 + (j / 4.6) ** 2 < 1) set(x + i, 59 + j, O);
          if (!q.sleep) {
            eye(x, 59, 2, 2.2, LUZ.c[0]);
            glow(x, 59, 18, "#5fe8e0");
          }
        }
        line(
          [
            [31, 52],
            [40, 56]
          ],
          OSS[1],
          2
        );
        line(
          [
            [57, 52],
            [48, 56]
          ],
          OSS[1],
          2
        );
      });
    }
  }
};
export const MOB_KINDS = Object.keys(ARTS);
export const mobSkin = (kind) => `animais/mob-${ARTS[kind].file}.png`;
export const mobFrames = (kind) => Object.keys(ARTS[kind].frames);
const made = new Map();
// uma cópia toda branca, para o piscar de quem levou o golpe
function whiteOf(c) {
  const o = mk(c.width, c.height);
  o.g.drawImage(c, 0, 0);
  o.g.globalCompositeOperation = "source-atop";
  o.g.fillStyle = "#fff";
  o.g.fillRect(0, 0, c.width, c.height);
  return o.c;
}
/** Uma pose pronta: { c, white, lights, ax } — `ax` = o meio dos pés na imagem. */
export function mobArt(kind, frame = "idle") {
  const A = ARTS[kind],
    name = A.frames[frame] ? frame : "idle",
    key = `${kind}|${name}`;
  if (made.has(key)) return made.get(key);
  const W = A.w + (A.pad.l || 0) + (A.pad.r || 0),
    H = A.h + (A.pad.t || 0);
  let { c, lights } = paint(
    A.w,
    A.h,
    (o) => {
      const k = kit(o);
      A.draw(o, k, A.frames[name], vest(o, k));
    },
    A.pad
  );
  const img = skinImg(mobSkin(kind));
  if (img) {
    const n = mobFrames(kind).indexOf(name),
      o = mk(W, H);
    o.g.imageSmoothingEnabled = false;
    o.g.drawImage(img, -n * W, 0);
    c = o.c;
  }
  const art = { c, white: whiteOf(c), lights, ax: A.cx + (A.pad.l || 0), name: key };
  made.set(key, art);
  return art;
}
/** Já está pronta? (a tela de carregar faz uma pose por vez) */
export const MOB_POSES = MOB_KINDS.flatMap((k) => mobFrames(k).map((f) => [k, f]));
/** Todas as poses lado a lado, para a pasta _originais. */
export function mobSheet(kind) {
  const L = mobFrames(kind).map((f) => mobArt(kind, f).c),
    { c, g } = mk(L[0].width * L.length, L[0].height);
  L.forEach((q, i) => g.drawImage(q, i * q.width, 0));
  return c;
}

/* ---------- totem da caçada: fica na madeireira, ao lado da saída ---------- */
export const TOTEM = { w: 40, h: 58 };
export const TOTEM_SKIN = "itens/totem-da-caca.png";
let totem = null;
export function totemArt() {
  if (!totem)
    totem = paint(TOTEM.w, TOTEM.h, (o) => {
      const { part, E, P, line, eye, glow, mir } = o,
        k = kit(o);
      part(ESC, [E(20, 54, 13, 3)], { line: false });
      k.wood(
        [
          [20, 55, 3.6],
          [20, 40, 3],
          [20, 26, 3]
        ],
        0,
        CAS
      );
      k.wood(
        [
          [13, 55, 2],
          [18, 50, 2]
        ],
        0.1,
        CAS
      );
      k.wood(
        [
          [27, 55, 2],
          [22, 50, 2]
        ],
        0.2,
        CAS
      );
      mir(20, (s, X) => {
        k.wood(
          [
            [X(24), 16, 2],
            [X(31), 11, 1.6],
            [X(34), 3, 0.9]
          ],
          s > 0 ? 0.15 : 0
        );
        k.wood(
          [
            [X(30), 12, 1.4],
            [X(38), 10, 0.8]
          ],
          s > 0 ? 0.15 : 0
        );
      });
      k.leaves(
        [
          [13, 27, -7, 8, 3.4],
          [27, 27, 7, 8, 3.4],
          [16, 29, -3, 11, 3.4],
          [24, 29, 3, 11, 3.4],
          [20, 29, 0, 12, 3.6]
        ],
        PINH
      );
      part(OSS, [
        E(20, 18, 7, 6),
        P(
          [
            [13.5, 19],
            [26.5, 19],
            [24, 27],
            [22.5, 33],
            [17.5, 33],
            [16, 27]
          ],
          1.1,
          0
        )
      ]);
      line(
        [
          [20, 20],
          [20, 29]
        ],
        OSS[2]
      );
      for (const x of [16.6, 23.4]) {
        part([O, O, O, O, O, O], [E(x, 20, 2, 2)], { line: false });
        eye(x, 20, 1.1, 1.1, LUZ.l[0]);
        glow(x, 20, 10, "#ffc043");
      }
      k.leaves(
        [
          [17, 13, -3, -6, 2.4],
          [23, 13, 3, -6, 2.4],
          [20, 12, 0, -8, 2.6]
        ],
        MUS
      );
    });
  return totem;
}
/** Desenha o totem com o pé no meio de baixo do quadradinho (x, y = canto dele, 32 × 32). */
export function drawTotem(g, x, y, t = 0) {
  const own = skinImg(TOTEM_SKIN),
    { c, lights } = totemArt();
  g.drawImage(own || c, Math.round(x + 16 - TOTEM.w / 2), Math.round(y + 30 - TOTEM.h));
  g.save();
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = 0.55 + Math.sin(t * 2.4) * 0.25;
  lights.forEach(([a, b, r, col]) => {
    const X = x + 16 - TOTEM.w / 2 + a,
      Y = y + 30 - TOTEM.h + b,
      q = g.createRadialGradient(X, Y, 0, X, Y, r);
    q.addColorStop(0, col + "88");
    q.addColorStop(1, col + "00");
    g.fillStyle = q;
    g.fillRect(X - r, Y - r, r * 2, r * 2);
  });
  g.restore();
}
