// =========================================================
// BICHOS DA ÁGUA: peixes brasileiros, sapos, rãs, caranguejo e mariscos.
// Só os desenhos, em pontos: { w, h, get(x, y) }. Todos olham para a direita.
// paleta = [contorno, sombra, meio, luz, brilho]
// =========================================================
const grid = () => {
  const at = new Map();
  const put = (x, y, c) => c && at.set(`${Math.round(x)},${Math.round(y)}`, c);
  const has = (x, y) => at.has(`${Math.round(x)},${Math.round(y)}`);
  const done = () => {
    const p = [...at.keys()].map((k) => k.split(",").map(Number));
    const [x0, y0] = [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1]))];
    const [x1, y1] = [Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];
    return { w: x1 - x0 + 1, h: y1 - y0 + 1, x0, y0, get: (x, y) => at.get(`${x + x0},${y + y0}`) || null };
  };
  return { put, has, done };
};
const curve = (pts, u) => {
  let k = 1;
  while (k < pts.length - 1 && u > pts[k][0]) k++;
  const [[a, p], [b, q]] = [pts[k - 1], pts[k]];
  const s = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return p + (q - p) * s * s * (3 - 2 * s);
};

/* ---------------- peixes ---------------- */
// top e bot = altura do corpo do rabo (0) ao focinho (1) · fins = [começo, fim, altura, lado, inclinação]
export const FISH_ART = {
  neon: {
    len: 15, top: [[0, 1], [0.6, 3], [1, 1]], bot: [[0, 1], [0.55, 3], [1, 1]], tail: ["fork", 4, 3], fin: "#c7dbe8",
    pal: ["#14243f", "#33527c", "#7fa3bd", "#c4dae6", "#f4fbff"], fins: [[0.45, 0.65, 3, -1, 1], [0.3, 0.55, 2, 1, 1]],
    skin: (u, v) => (v > -0.45 && v < 0.05 ? (v < -0.2 ? "#7df9ff" : "#12b5e8") : v >= 0.05 && u < 0.62 ? (v < 0.5 ? "#f0364a" : "#c01f38") : 0)
  },
  bagre: {
    len: 23, top: [[0, 1.5], [0.45, 3], [0.8, 4], [1, 2]], bot: [[0, 1.5], [0.5, 3.5], [0.85, 3.4], [1, 1.4]], tail: ["fork", 6, 4], fin: "#8a7862",
    pal: ["#2b211a", "#544536", "#7d6a54", "#ab9678", "#eadfc6"], fins: [[0.55, 0.7, 5, -1, 1.2], [0.14, 0.34, 2, -1, 1], [0.2, 0.42, 2, 1, 1]],
    skin: (u, v, i, j) => (v < 0.1 && (i * 7 + j * 5) % 13 === 0 ? "#44372b" : 0), scales: false, whisk: "#2b211a"
  },
  traira: {
    len: 24, top: [[0, 2], [0.4, 3.6], [0.8, 3.4], [1, 1.2]], bot: [[0, 2], [0.45, 3.8], [0.8, 3.2], [1, 1.6]], tail: ["round", 5, 4], fin: "#a08a5a",
    pal: ["#262113", "#4a4224", "#776a3a", "#a99a5e", "#e6dcb0"], fins: [[0.4, 0.62, 5, -1, 0.4], [0.14, 0.28, 3, 1, 0.8], [0.42, 0.52, 3, 1, 0.8]],
    skin: (u, v, i, j) => ((i + Math.abs(j)) % 6 < 2 && v < 0.45 ? "#4f4626" : 0), teeth: true, finDots: true
  },
  piranha: {
    len: 17, top: [[0, 1.5], [0.3, 4.6], [0.62, 6], [0.88, 4.4], [1, 1.6]], bot: [[0, 1.5], [0.35, 5], [0.65, 6.2], [0.9, 4.6], [1, 2.4]], tail: ["fork", 5, 5], fin: "#3f4f63",
    pal: ["#141c28", "#33455c", "#5d7590", "#9db4c6", "#e9f1f5"], fins: [[0.35, 0.62, 3, -1, 0.8], [0.12, 0.5, 3, 1, 1, "#d7263d"]],
    skin: (u, v, i, j) => (v > 0.12 && u > 0.22 ? (v > 0.62 ? "#c51f31" : (i + j) % 4 ? "#f04438" : "#ff7a59") : v < 0 && (i * 3 + j * 5) % 7 === 0 ? "#d6e6f0" : 0), teeth: true, eye: "#ffb020"
  },
  acara: {
    len: 15, top: [[0, 1.5], [0.4, 6], [0.65, 6.4], [0.9, 3], [1, 1]], bot: [[0, 1.5], [0.4, 6], [0.65, 6], [0.9, 2.8], [1, 1]], tail: ["fan", 6, 5], fin: "#dfe3d8",
    pal: ["#2a2c33", "#8f98a3", "#c9d0d4", "#edf1ef", "#ffffff"], fins: [[0.1, 0.62, 10, -1, 1.1], [0.1, 0.58, 10, 1, 1.1]],
    skin: (u, v) => ((u > 0.2 && u < 0.29) || (u > 0.5 && u < 0.6) || (u > 0.82 && u < 0.88) ? "#23252c" : v < -0.55 && u > 0.6 ? "#e8b23c" : 0), finBars: true, scales: false, eye: "#e23b3b"
  },
  tucunare: {
    len: 26, top: [[0, 2], [0.4, 4.6], [0.72, 5], [0.9, 3.4], [1, 1.2]], bot: [[0, 2], [0.4, 4.4], [0.75, 4.8], [1, 2]], tail: ["fan", 6, 5], fin: "#e2803a",
    pal: ["#2c2a0c", "#7d7a16", "#c9b51f", "#f2dd4e", "#fff6bd"], fins: [[0.5, 0.78, 4, -1, 0.2, "#93a83a"], [0.2, 0.46, 5, -1, 0.7, "#5b9a8f"], [0.16, 0.34, 4, 1, 0.9], [0.55, 0.66, 4, 1, 1]],
    skin: (u, v) => ([0.3, 0.5, 0.7].some((q) => Math.abs(u - q) < 0.035) && v < 0.35 ? "#33310f" : v > 0.35 && u > 0.6 ? "#f0913a" : 0), spot: true, eye: "#e23b3b"
  },
  dourado: {
    len: 26, top: [[0, 1.8], [0.4, 4], [0.7, 4.6], [0.9, 3.4], [1, 1.2]], bot: [[0, 1.8], [0.4, 4.2], [0.72, 4.6], [0.92, 3.2], [1, 1.6]], tail: ["fork", 7, 6], fin: "#f0641e",
    pal: ["#4a2706", "#b86a08", "#f0a412", "#ffd23f", "#fff3b0"], fins: [[0.42, 0.6, 5, -1, 0.8], [0.12, 0.38, 4, 1, 0.9], [0.5, 0.62, 3, 1, 1]],
    skin: (u, v, i, j) => (v > -0.7 && v < 0.6 && u < 0.72 && (j & 1) === 0 && i % 4 !== 0 ? "#c97c0c" : 0), scales: false, midTail: "#3a2408"
  },
  pintado: {
    len: 31, top: [[0, 1.5], [0.4, 3.4], [0.66, 4], [0.86, 2.4], [1, 1.2]], bot: [[0, 1.5], [0.45, 3.2], [0.7, 3], [1, 1]], tail: ["fork", 7, 5], fin: "#9aa3ab",
    pal: ["#22262c", "#56606b", "#8d99a4", "#c6d0d6", "#f7faf9"], fins: [[0.46, 0.6, 5, -1, 1], [0.16, 0.28, 2, -1, 1], [0.2, 0.36, 3, 1, 1], [0.6, 0.72, 3, 1, 1.2]],
    skin: (u, v, i, j) => (v < 0.4 && ((i % 4 === 0 && (j + 8) % 3 === 0) || (i % 4 === 2 && (j + 8) % 3 === 1)) ? "#14171c" : 0), scales: false, whisk: "#22262c", finDots: true
  },
  poraque: {
    len: 38, top: [[0, 0.8], [0.3, 2], [0.8, 2.8], [0.94, 2.8], [1, 1.4]], bot: [[0, 0.8], [0.3, 2.4], [0.8, 3], [0.94, 2.6], [1, 1.4]], tail: null, fin: "#6c4f6e",
    pal: ["#17141f", "#352e44", "#574c69", "#7d7090", "#f0a04a"], fins: [[0.04, 0.78, 2, 1, 0]],
    skin: (u, v, i) => (v > 0.45 && u > 0.7 ? "#f28c38" : v < -0.1 && i % 9 === 4 ? "#ffe44d" : 0), scales: false, wave: true, spark: true, eye: "#ffe44d"
  },
  pirarucu: {
    len: 38, top: [[0, 2.4], [0.3, 4.4], [0.65, 5], [0.86, 3], [1, 1]], bot: [[0, 2.4], [0.3, 4.4], [0.65, 4.6], [0.88, 3], [1, 1.8]], tail: ["round", 5, 5], fin: "#8e2f2c",
    pal: ["#141d1c", "#2f4644", "#56756e", "#9db5a4", "#e9eed8"], fins: [[0.06, 0.36, 4, -1, 0.3], [0.06, 0.34, 4, 1, 0.3], [0.52, 0.6, 3, 1, 1]],
    skin: (u, v, i, j) => (u < 0.8 && (i + (j & 1) * 2) % 4 === 0 ? (u < 0.5 ? "#e0342f" : v < 0 ? "#2f4644" : "#c94f45") : u < 0.34 && v > -0.4 && (i + (j & 1) * 2) % 4 === 1 ? "#a32623" : 0), scales: false
  }
};
/** Peixe parado (frame 0) ou batendo o rabo (1 a 3). */
export function paintFish(id, frame = 0) {
  const F = FISH_ART[id];
  const G = grid();
  const [out, dark, mid, light, belly] = F.pal;
  const beat = [0, 1, 0, -1][frame];
  const wave = (i) => (F.wave ? Math.round(Math.sin(i * 0.24 + frame * 1.57) * 2.2 * (1 - i / F.len)) : 0);
  const T = (i) => Math.round(curve(F.top, i / F.len));
  const B = (i) => Math.round(curve(F.bot, i / F.len));
  if (F.tail) {
    const [kind, long, wide] = F.tail;
    for (let k = 0; k <= long; k++) {
      const s = Math.round(T(0) + (wide - T(0)) * (kind === "round" ? Math.sin((k / long) * 1.9) : k / long));
      const bend = Math.round((k / long) ** 1.5 * beat * 2);
      const hole = kind === "fork" ? Math.round((k - long * 0.45) * 1.15) : kind === "fan" && k === long ? wide - 3 : -1;
      for (let j = -s; j <= s; j++) {
        if (Math.abs(j) < hole) continue;
        const rim = Math.abs(j) === s || k === long || (hole > 0 && Math.abs(j) === hole);
        G.put(-k, j + bend, rim ? out : F.midTail && Math.abs(j) <= 1 ? F.midTail : F.finBars && k % 3 === 0 ? dark : F.finDots && (k * 3 + j) % 4 === 0 ? out : (j + 20) % 3 === 0 ? dark : F.fin);
      }
    }
  }
  F.fins.forEach(([a, b, h, side, lean, color]) => {
    const [i0, i1] = [Math.round(a * F.len), Math.round(b * F.len)];
    const n = i1 - i0;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      const rise = Math.max(1, Math.round(h * (lean > 0.5 ? Math.sin(Math.min(1, u * 1.1 + 0.12) * Math.PI) ** 0.7 * 0.6 + u * (1 - u) * 1.6 : Math.sin((u * 0.8 + 0.12) * Math.PI) ** 0.5)));
      const y = side < 0 ? -T(i0 + k) : B(i0 + k);
      for (let q = 0; q <= rise; q++) {
        const rim = q === rise || k === 0 || k === n;
        const [X, Y] = [i0 + k - Math.round(q * lean * 0.8), y + side * q + wave(i0 + k)];
        G.put(X, Y, rim ? out : F.finBars && q % 4 === 3 ? dark : F.finDots && (k + q * 2) % 4 === 0 ? out : k % 3 === 0 ? dark : color || F.fin);
        if (lean > 0.8 && !G.has(X - 1, Y)) G.put(X - 1, Y, out);
      }
    }
  });
  for (let i = 0; i <= F.len; i++) {
    const [t, b, w] = [T(i), B(i), wave(i)];
    for (let j = -t; j <= b; j++) {
      const v = j < 0 ? j / t : j / b;
      let col = v < -0.55 ? dark : v < 0.05 ? mid : v < 0.55 ? light : belly;
      if (F.scales !== false && v > -0.55 && v < 0.4 && i < F.len * 0.7 && (i + (j & 1)) % 3 === 0) col = v < 0.05 ? light : mid;
      if (i < F.len * 0.96) col = F.skin(i / F.len, v, i, j) || col;
      if (j === -t || j === b || i === F.len || (i === 0 && !F.tail)) col = out;
      G.put(i, j + w, col);
    }
  }
  const at = (u) => Math.round(F.len * u);
  if (F.spot) [[-1, -1], [0, -1], [-1, 0], [0, 0]].forEach(([x, y]) => G.put(at(-0.08) + x, y, "#1c1a08"));
  // guelra, nadadeira do lado, boca e olho
  const gx = at(0.72);
  const gh = Math.max(1, Math.round((T(gx) + B(gx)) * 0.24));
  for (let j = -gh; j <= gh; j++) G.put(gx - (Math.abs(j) === gh ? 0 : 1), j, dark);
  if (F.len > 16) [[0, 1, 4], [0, 2, 4], [0, 3, 2]].forEach(([, y, n], r) => { for (let k = 0; k < n; k++) G.put(gx - 3 - k, y + (frame % 2), k === n - 1 || r === 2 ? out : F.fin); });
  const ex = at(F.len > 30 ? 0.88 : 0.84);
  const ey = -Math.max(1, Math.round(T(ex) * 0.35));
  const small = F.len < 16 || F.len > 30;
  if (small) [[0, 0, "#0b1220"], [-1, 0, F.eye || "#ffffff"], [0, -1, F.eye || "#ffffff"], [-1, -1, "#ffffff"]].forEach(([x, y, c]) => G.put(ex + x, ey + y, c));
  else {
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) G.put(ex + x, ey + y, F.eye || "#ffffff");
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([x, y]) => G.put(ex + x - 0, ey + y - 1 + 0, "#0b1220"));
    G.put(ex, ey - 1, "#ffffff");
  }
  for (let k = 0; k < Math.max(2, at(0.12)); k++) G.put(F.len - k, 1 + (k > 1 ? 1 : 0), out);
  if (F.teeth) [1, 3].forEach((k) => G.put(F.len - k, 2 + (k > 1 ? 1 : 0), "#ffffff"));
  if (F.whisk) {
    for (let k = 0; k < 9; k++) G.put(F.len - 1 + Math.round(k * 0.35), 2 + Math.round(k * 0.75), F.whisk);
    for (let k = 0; k < 7; k++) G.put(F.len + k, -1 - Math.round(Math.sin(k * 0.6) * 2), F.whisk);
    for (let k = 0; k < 5; k++) G.put(F.len - 5 + Math.round(k * 0.2), B(at(0.86)) + k, F.whisk);
  }
  if (F.spark) [[10, -7], [11, -8], [11, -6], [12, -7], [26, -7], [25, -6], [27, -6], [26, -5], [18, 7], [19, 8], [17, 8]].forEach(([x, y]) => G.put(x, y, "#fff27a"));
  return G.done();
}

/* ---------------- peças redondas com luz de cima, à esquerda ---------------- */
function blob(G, cx, cy, rx, ry, pal, { rot = 0, skin, rim = true } = {}) {
  const R = Math.ceil(Math.max(rx, ry)) + 1;
  const [s, c] = [Math.sin(rot), Math.cos(rot)];
  const inside = (x, y) => ((x * c + y * s) / rx) ** 2 + ((-x * s + y * c) / ry) ** 2 <= 1;
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const l = -(x / R) * 0.35 - (y / R) * 0.95;
      const base = l > 0.42 ? pal[3] : l > -0.18 ? pal[2] : pal[1];
      G.put(cx + x, cy + y, edge && rim ? pal[0] : (skin && skin(x, y, l)) || base);
    }
}
const line = (G, pts, c, w = 1) =>
  pts.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = pts[i];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) for (let q = 0; q < w; q++) G.put(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n + q, c);
  });

/* ---------------- sapos e rãs ---------------- */
// size = tamanho do corpo (as rãs são menores que todos os sapos) · leg = grossura da coxa · slim = rã (corpo comprido e focinho fino)
const wart = (c, d) => (x, y) => ((x * 5 + y * 7 + 70) % 11 === 0 ? c : (x * 5 + y * 7 + 70) % 11 === 5 ? d : 0);
export const FROG_ART = {
  cururu: { size: 1.12, pal: ["#2c1c0c", "#6a4a24", "#96703c", "#c09a5e", "#efe0b4"], skin: wart("#5a3c1a", "#dcb878"), eye: "#e8b23c", gland: "#7a552a", croak: "#f3e6bd" },
  intanha: { size: 1.18, wide: true, pal: ["#1f2a10", "#3f6a22", "#64a033", "#98cc50", "#f0e3a8"], skin: (x, y) => (Math.sin(x * 0.9 + 1) + Math.cos(y * 1.1 + x * 0.3) > 0.95 ? "#7a3f1c" : 0), eye: "#f0a030", horns: true, croak: "#f6ecb8" },
  garimpeiro: { size: 0.98, pal: ["#07101f", "#12285c", "#1f55c4", "#3f86f0", "#2a6ae0"], skin: (x, y, l) => (l > 0.12 ? (Math.abs(x - 1) < 2 && y > -3 ? "#0c1220" : "#ffd21f") : (x + y * 2 + 30) % 7 === 0 ? "#0c1836" : 0), eye: "#0b1220", croak: "#4f95f5" },
  pingo: { size: 0.94, pal: ["#7a3a04", "#e08a0a", "#ffb81c", "#ffdc4a", "#fff0a0"], skin: () => 0, eye: "#0b0f18", black: true, croak: "#fff0a0" },
  barriga: { size: 1, pal: ["#0d1510", "#1c3324", "#2f5a3a", "#4b8a55", "#e2322e"], skin: (x, y, l) => (l < -0.3 ? ((x + 20) % 5 === 0 ? "#140c0c" : "#e2322e") : wart("#8fce5a", "#12221a")(x, y)), eye: "#d8d8c0", feet: "#e2322e", croak: "#f0554a" },
  manteiga: { size: 0.74, slim: true, pal: ["#26280f", "#5c6426", "#8c9a3c", "#bccb66", "#f7f3cf"], skin: (x, y) => (y === -2 || y === 1 ? "#6d7a2a" : (x * 3 + y * 4 + 60) % 13 === 0 ? "#2c3012" : 0), eye: "#e0b040", bars: "#3a4016", croak: "#fbf8dc" },
  pimenta: { size: 0.8, slim: true, pal: ["#2a0f0c", "#74301f", "#a94c2e", "#d27a4c", "#f6d9b0"], skin: (x, y) => ((x + 30) % 6 < 2 && y < 1 ? "#5e2418" : 0), eye: "#f0c040", bars: "#4a1a12", groin: "#e2322e", croak: "#f8e2c0" }
};
/** pose: "sit" (parado), "croak" (papo cheio) ou "jump" (no ar). */
export function paintFrog(id, pose = "sit") {
  const F = FROG_ART[id];
  const G = grid();
  const S = F.size;
  const k = (v) => v * S;
  const pal = F.pal;
  const [out, dark, mid, light, belly] = pal;
  const foot = F.feet || mid;
  const air = pose === "jump";
  const bars = F.bars ? (x) => ((x + 20) % 4 === 0 ? F.bars : 0) : F.skin;
  const slim = F.slim ? 1 : 0;
  const toes = (x, y, c, n = 3) => { for (let q = 0; q < n; q++) { G.put(x + q * 2, y, c); G.put(x + q * 2 - 1, y, c); G.put(x + q * 2, y + 1, out); G.put(x + q * 2 + 1, y, q === n - 1 ? out : c); } };
  if (air) {
    line(G, [[k(-5), k(-3)], [k(-11), k(-1)], [k(-15), k(3)]], out, 4);
    line(G, [[k(-5), k(-2.4)], [k(-11), k(-0.4)], [k(-15), k(3.4)]], mid, 2);
    toes(k(-19), k(4), foot);
    blob(G, k(-6), k(-2.5), k(4.4), k(2.8), pal, { rot: 0.3, skin: bars });
    line(G, [[k(4), k(-3)], [k(8), k(0)]], out, 3);
    line(G, [[k(4), k(-2.4)], [k(8), k(0.6)]], light, 1);
    toes(k(8), k(1), foot, 2);
  } else {
    // pata da frente do outro lado
    line(G, [[k(5.4), k(-4)], [k(6.6), 0]], out, 2);
  }
  const by = air ? -5 : -5.2;
  blob(G, k(-1), k(by), k(7.4 + slim), k(F.wide ? 5.4 : 4.8 - slim * 0.5), pal, { rot: air ? -0.18 : -0.34, skin: F.skin });
  // barriga clara
  if (!F.black || pose === "croak") for (let x = -3; x <= 6; x++) for (let y = 0; y < 2; y++) if (!air || x < 5) G.put(k(x), k(-1.9) + y, F.feet && (x + 9) % 4 === 0 ? out : belly);
  if (!air) for (let x = -3; x <= 6; x++) G.put(k(x), k(-1.9) + 2, out);
  // cabeça
  const hy = air ? -7.6 : -8;
  blob(G, k(5.4 + slim * 0.6), k(hy), k(4.8 + slim * 0.5), k(F.wide ? 4 : 3.5 - slim * 0.3), pal, { rot: slim ? 0.12 : 0, skin: F.wide ? F.skin : (x, y, l) => (l > 0 ? F.skin(x, y, l) : 0) });
  const mx = Math.round(k(10 + slim));
  // papo
  if (pose === "croak") blob(G, k(8.4), k(-3.6), 4.3, 4.3, [out, belly, F.croak, "#ffffff", "#ffffff"]);
  else for (let x = 0; x < 6; x++) G.put(k(9) - x, k(hy + 2), x > 4 ? 0 : belly);
  for (let x = 0; x < k(6); x++) G.put(mx - 1 - x, k(hy + 0.9) + (x > k(4) ? -1 : 0), out);
  G.put(mx - 1, k(hy) - 1, out); // narina
  if (F.gland) blob(G, k(1.4), k(hy + 0.6), 3, 1.8, [out, F.gland, F.gland, light, light], { rot: 0.4 });
  if (slim) line(G, [[k(-6), k(by - 1)], [k(1), k(hy + 0.2)]], light);
  // olho saltado
  const [ex, ey] = [Math.round(k(5)), Math.round(k(hy - 2.8))];
  blob(G, ex, ey, 2.9, 2.9, [out, F.eye, F.eye, F.eye, F.eye]);
  [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([x, y]) => G.put(ex + x, ey + y, "#0b0f18"));
  G.put(ex, ey, "#ffffff");
  // chifrinho em cima do olho
  if (F.horns) [[-1, -3, dark], [0, -3, mid], [1, -3, out], [-2, -3, out], [-1, -4, light], [-2, -4, out], [0, -4, out], [-2, -5, out], [-1, -5, dark], [-2, -6, out]].forEach(([x, y, c]) => G.put(ex + x, ey + y, c));
  if (!air) {
    // coxa dobrada, canela e pé
    if (F.groin) blob(G, k(-3), k(-2.6), 3, 2, [out, F.groin, F.groin, F.groin, F.groin]);
    blob(G, k(-5.2), k(-3.4), k(4.6 + slim * 0.6), k(3.1), pal, { rot: -0.45, skin: bars });
    line(G, [[k(-8.6), -1], [k(-2), -1]], out, 2);
    line(G, [[k(-8.4), -1], [k(-2.4), -1]], foot);
    toes(k(-3), 0, foot);
    // pata da frente
    line(G, [[k(2.4), k(-4.4)], [k(3.4), -1]], out, 3);
    line(G, [[k(2.8), k(-4)], [k(3.6), -1]], F.wide || !F.feet ? light : mid, 2);
    toes(k(3), 0, foot);
  }
  return G.done();
}

/* ---------------- caranguejo ---------------- */
export function paintCrab(frame = 0) {
  const G = grid();
  const P = ["#4a0f0a", "#a32a1a", "#dc4a2a", "#f58450", "#ffd0a0"];
  const step = [0, 1, 0, -1][frame];
  [-1, 1].forEach((s) => {
    [[6, 1, 11, -1, 13, 4], [6, 3, 10, 2, 12, 6], [5, 4, 8, 5, 9, 8]].forEach(([a, b, c, d, e, f], i) => {
      const m = (i % 2 ? step : -step) * s;
      line(G, [[a * s, b], [c * s + m, d], [e * s + m, f]], P[0], 2);
      line(G, [[a * s, b], [c * s + m, d], [e * s + m, f - 1]], P[2]);
    });
    line(G, [[6 * s, -1], [9 * s, -4]], P[0], 3);
    line(G, [[6 * s, 0], [9 * s, -3]], P[2]);
    // pinça aberta (a da direita é maior)
    const r = s > 0 ? 3.9 : 3.1;
    const [x, y] = [10 * s, -7];
    blob(G, x, y, r, r + 0.4, P);
    for (let k = 0; k <= r + 1; k++) { G.put(x - s * 0, y - k, null); }
    for (let k = 0; k < 4; k++) for (let q = 0; q <= (k > 1 ? 1 : 0); q++) G.put(x + (q ? -s : 0), y - k - 1, k === 3 ? P[4] : P[0]);
  });
  blob(G, 0, 1, 8.4, 5.4, P, { skin: (x, y, l) => (l > 0.3 && (x + 20) % 5 === 0 ? "#ffb27a" : (x === -3 || x === 3) && y > -1 && y < 2 ? P[1] : 0) });
  [-1, 1].forEach((s) => {
    line(G, [[3 * s, -4], [3 * s, -7]], P[0]);
    [[0, 0, "#0b0f18"], [1, 0, "#0b0f18"], [0, 1, "#0b0f18"], [1, 1, "#0b0f18"], [0, 0, "#ffffff"]].forEach(([x, y, c]) => G.put(3 * s + x - (s < 0 ? 1 : 0), -9 + y, c));
  });
  line(G, [[-2, 4], [2, 4]], P[0]);
  return G.done();
}

/* ---------------- siri: achatado, com pontas dos lados, pinças finas e patas de remo ---------------- */
export function paintSiri(frame = 0) {
  const G = grid();
  const P = ["#1a2a30", "#3f6464", "#6d9484", "#a3c0a0", "#e3ecc8"];
  const B = ["#14264e", "#2456a8", "#3f86dc", "#8cc0f5", "#e8f4ff"]; // azul das pinças e das patas
  const step = [0, 1, 0, -1][frame];
  [-1, 1].forEach((s) => {
    // patas finas
    [[8, 2, 13, 1, 15, 4], [7, 3, 12, 4, 13, 7]].forEach(([a, b, c, d, e, h], i) => {
      const k = (i % 2 ? step : -step) * s;
      line(G, [[a * s, b], [c * s + k, d], [e * s + k, h]], B[0], 2);
      line(G, [[a * s, b], [c * s + k, d], [e * s + k, h - 1]], B[2]);
    });
    // última pata: o remo
    line(G, [[5 * s, 4], [8 * s, 7]], B[0], 2);
    blob(G, 10 * s, 8 + step * s, 3.2, 2, B, { rot: 0.6 * s });
    // braço comprido e pinça fina, com as pontas avermelhadas
    line(G, [[8 * s, -1], [13 * s, -3], [12 * s, -6]], B[0], 3);
    line(G, [[8 * s, 0], [13 * s, -2], [12 * s, -5]], B[2]);
    blob(G, 11 * s, -8, 2.6, 3.2, B, { rot: -0.35 * s });
    line(G, [[10 * s, -10], [7 * s, -14]], B[0], 2);
    line(G, [[10 * s, -10], [8 * s, -13]], B[3]);
    line(G, [[12 * s, -10], [10 * s, -15]], B[0], 2);
    line(G, [[12 * s, -10], [11 * s, -14]], B[2]);
    G.put(7 * s, -14, "#e2574a");
    G.put(10 * s, -15, "#e2574a");
  });
  // casco largo com uma ponta comprida de cada lado e serrinha na frente
  for (let y = -4; y <= 5; y++) {
    const w = y <= 0 ? 10 - Math.round((y / 4) ** 2 * 4) : 10 - Math.round(y * 1.15);
    for (let x = -w; x <= w; x++) {
      const rim = Math.abs(x) === w || y === -4 || y === 5;
      const l = -y * 0.16 - x * 0.03;
      const spot = (x * 3 + y * 5 + 60) % 13 === 0;
      G.put(x, y, rim ? P[0] : spot ? P[4] : l > 0.35 ? P[3] : l > -0.3 ? P[2] : P[1]);
    }
  }
  [-1, 1].forEach((s) => {
    [[11, 0, P[2]], [12, 0, P[4]], [13, 0, P[0]], [11, -1, P[0]], [12, -1, P[0]], [11, 1, P[0]], [12, 1, P[0]]].forEach(([x, y, c]) => G.put(x * s, y, c));
    [5, 7].forEach((x) => G.put(x * s, x === 5 ? -5 : -4, P[0]));
    // olhos curtos
    [[2, -5, P[0]], [2, -6, "#0b0f18"], [3, -6, "#0b0f18"], [2, -7, "#ffffff"], [3, -7, "#0b0f18"]].forEach(([x, y, c]) => G.put(x * s, y, c));
  });
  line(G, [[-4, 2], [-2, 3], [2, 3], [4, 2]], P[1]);
  line(G, [[-2, 0], [2, 0]], P[1]);
  return G.done();
}

/* ---------------- mariscos: 8 vieiras, cada uma com o seu desenho ---------------- */
const mix = (a, b, k) => {
  const [p, q] = [a, b].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, "0")).join("");
};
const speck = (x, y, s = 0) => {
  const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.7) * 43758.5453;
  return v - Math.floor(v);
};
// out = contorno · ear = orelhinhas · at(d, raio, x, y) = cor (d: 0 na dobradiça, 1 na beirada; raio: -5 a 5)
export const SHELLS = {
  coral: { out: "#7a3024", ear: "#e08a78", at: (d, r, x, y) => (d < 0.3 ? "#f7d3ac" : d < 0.52 ? (speck(r, Math.round(d * 12)) > 0.55 ? "#e8923a" : "#f6bd8c") : [0.62, 0.8, 0.95].some((q) => Math.abs(d - q) < 0.045) ? "#d9634a" : (r + 20) % 3 === 0 ? "#e98a7a" : "#f3b0a6") },
  lilas: { out: "#54344f", ear: "#c39ab8", at: (d, r, x, y) => (d < 0.25 ? "#a9688f" : Math.abs(d - 0.72) < 0.05 ? "#ecdcea" : speck(x, y, 2) > 0.93 ? "#e6d8c0" : d > 0.88 ? "#a87ba8" : (r + 20) % 2 ? "#c79cc4" : "#b983ad") },
  manchada: { out: "#4a1c1a", ear: "#a8574a", at: (d, r) => (d < 0.2 ? "#ecc9b4" : speck(Math.floor((r + 20) / 1.6), Math.floor(d * 7), 5) > 0.56 ? "#74302c" : speck(r, Math.floor(d * 9), 9) > 0.62 ? "#f0d3c2" : "#cf8a78") },
  listrada: { out: "#4c4438", ear: "#cfc6b4", at: (d, r) => ((r + 20) % 2 ? (d < 0.22 ? "#c98a6a" : d > 0.9 ? "#8a7f70" : "#6f675c") : d < 0.28 ? "#e59a6a" : d < 0.55 ? "#f2c65a" : d > 0.9 ? "#e8b9b0" : "#f6ecd0") },
  creme: { out: "#8a6a44", ear: "#ecd6b2", at: (d) => (d < 0.2 ? "#e3b98c" : Math.abs(d - 0.6) < 0.04 || Math.abs(d - 0.84) < 0.04 ? "#ecd8b6" : "#fbf0da") },
  tigrada: { out: "#6e2408", ear: "#c9652c", at: (d, r) => (d < 0.18 ? "#8a4a22" : [0.34, 0.54, 0.74, 0.93].some((q) => Math.abs(d + Math.abs(r) * 0.008 - q) < 0.062) ? "#dd5a1c" : (r + 20) % 4 === 0 ? "#f0a060" : "#fde3bd") },
  turquesa: { out: "#0f4a4c", ear: "#4fb0a8", at: (d, r, x, y) => (d < 0.22 ? "#d9e6cf" : speck(Math.floor(x / 2), y, 4) > 0.9 ? "#e8b878" : Math.abs(d - 0.7) < 0.05 ? "#8fdccf" : d > 0.88 ? "#2a8f90" : "#4dbdb4") },
  azulada: { out: "#26303f", ear: "#a99a80", at: (d, r) => (d < 0.26 ? "#d3b98c" : [0.42, 0.63, 0.84].some((q) => Math.abs(d - q) < 0.045) ? "#c9bfa8" : (r + 20) % 2 ? "#6f8cab" : "#587395") }
};
/** Vieira vista de cima. Com `frame` (0–3), o pezinho aparece embaixo, puxando a concha. */
export function paintShell(id, frame = null) {
  const G = grid();
  const S = SHELLS[id];
  const hinge = 13;
  const half = 0.86; // abertura do leque para cada lado
  const ribs = 9;
  if (frame !== null) {
    const reach = [0, 1, 2, 1][frame];
    for (let x = -5; x <= 6 + reach; x++) for (let y = 0; y < 3; y++) G.put(x, hinge + y, y === 2 || x === -5 || x === 6 + reach ? "#8a5a4a" : y ? "#e2ac94" : "#f6d3bf");
  }
  // orelhinhas da base: a da direita é um pouco maior
  for (let y = 8; y <= hinge; y++)
    for (let x = -8; x <= 9; x++) {
      const [a, b] = [-7 + (y < 10 ? 1 : 0), 8 - (y < 10 ? 1 : 0)];
      if (x < a || x > b) continue;
      const rim = x === a || x === b || y === 8 || y === hinge;
      G.put(x, y, rim ? S.out : (x + 20) % 2 ? mix(S.ear, S.out, 0.28) : y < 11 ? mix(S.ear, "#ffffff", 0.25) : S.ear);
    }
  const place = (x, y) => {
    const dy = hinge - y;
    const a = Math.atan2(x, dy) / half;
    if (dy < 0 || Math.abs(a) > 1) return null;
    const wave = Math.cos(a * Math.PI * ribs) * 0.45; // beirada em gominhos
    const k = Math.hypot(x / (13.2 + wave), (y + 0.4) / (12.8 + wave));
    if (k > 1) return null;
    // distância da dobradiça até a beirada, nesta direção
    const [ux, uy] = [Math.sin(a * half), -Math.cos(a * half)];
    let far = 0;
    while (Math.hypot((ux * far) / 13.2, (hinge + uy * far + 0.4) / 12.8) <= 1 || far < 2) far += 0.5;
    return { a, d: Math.hypot(x, dy) / far };
  };
  for (let y = -14; y <= hinge; y++)
    for (let x = -14; x <= 14; x++) {
      const q = place(x, y);
      if (!q) continue;
      const rim = !place(x - 1, y) || !place(x + 1, y) || !place(x, y - 1) || (y < hinge && !place(x, y + 1));
      if (rim) {
        G.put(x, y, S.out);
        continue;
      }
      const u = (q.a * ribs) / 2;
      const r = Math.round(u);
      const off = u - r; // -0,5 a 0,5 dentro do gomo
      let c = S.at(q.d, r, x, y);
      if (q.d > 0.24 && off > 0.2) c = mix(c, S.out, 0.46); // vinco entre os gomos
      else if (q.d > 0.3 && off < -0.12) c = mix(c, "#ffffff", 0.3);
      // luz no alto à esquerda, sombra à direita e embaixo
      const l = -x * 0.022 - y * 0.012;
      c = l > 0 ? mix(c, "#ffffff", Math.min(0.28, l)) : mix(c, S.out, Math.min(0.3, -l * 1.1));
      G.put(x, y, c);
    }
  return G.done();
}
