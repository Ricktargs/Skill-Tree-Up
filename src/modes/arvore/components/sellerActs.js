/* =========================================================
   O QUE O SEU BARTOLOMEU ESTÁ FAZENDO QUANDO VOCÊ CHEGA
   Lanche: come escondido no meio da loja; quando vê você, engole
     tudo, corre e pula para trás do balcão.
   Malabarismo com a verdura: leva um susto, cai quase tudo e o
     último tomate ele pega com a boca.
   Cochilo no balcão: a bolha do nariz estoura e ele acorda.
   Aqui ficam só o tempo de cada coisa e os desenhos soltos; quem
   move o personagem é o PixelSanctuary.jsx.
========================================================= */
import { iconGrid } from "./iconArt.js";
import { FLOOR1, px, rect } from "./pixelWorld.js";

const STEP = 18; // o degrau atrás do balcão
const EAT_X = 136;
const JUMP_X = 158;
const HEAD = 34; // da sola até a boca dele
const VEG = ["crop:cenoura", "crop:jerimum", "crop:tomate"];
const LAP = 1.35; // uma volta completa de cada verdura
const FALLS = [0.45, 0.7, 1.15]; // quando cada uma chega embaixo (a última, na boca)
const BITE = 0.62;
const BITES = 4;

export const ACTS = ["eat", "juggle", "nap"];
// quanto dura cada parte até ele ver você; se você chamar, ele vê na hora
const UNTIL = { eat: BITE * BITES + 0.1, juggle: LAP * 2, nap: 3.2 };
const SCARE = 0.6;

/** `home` = o lugar dele atrás do balcão. */
export const newAct = (kind, home) => ({ kind, home, mode: "busy", t: 0, n: 0, x: kind === "eat" ? EAT_X : home, up: kind === "eat" ? -STEP : 0, dir: kind === "nap" ? -1 : 1, moving: false, seen: false });
/** Próxima cena, sem repetir a última; a primeira de todas é a do lanche. */
export const nextAct = (last, random = Math.random) => {
  if (!last) return "eat";
  const rest = ACTS.filter((k) => k !== last);
  return rest[Math.floor(random() * rest.length)];
};
const go = (s, mode) => Object.assign(s, { mode, t: 0, n: 0, moving: false });
/** Devolve o nome do que aconteceu neste instante ("bite", "throw", "alert", "ready"...) ou null. */
export function stepAct(s, dt) {
  s.t += dt;
  if (s.mode === "sell") return null;
  if (s.mode === "busy") {
    if (s.seen || s.t >= UNTIL[s.kind]) {
      s.was = s.t; // o que estava no ar continua de onde parou
      s.bites = s.n;
      go(s, "alert");
      s.dir = -1;
      return "alert";
    }
    if (s.kind === "eat" && s.t >= 0.35 + s.n * BITE) {
      s.n++;
      return "bite";
    }
    if (s.kind === "juggle" && s.t >= (s.n * LAP) / 3) {
      s.n++;
      return "throw";
    }
    return null;
  }
  if (s.mode === "alert") {
    if (s.kind === "nap") s.up = Math.sin(Math.min(1, s.t / 0.4) * Math.PI) * 14; // pula de susto
    if (s.t < SCARE) return null;
    s.up = s.kind === "eat" ? -STEP : 0;
    go(s, { eat: "gulp", juggle: "fall", nap: "wake" }[s.kind]);
    return s.kind === "eat" ? "gulp" : null;
  }
  if (s.mode === "fall") {
    if (s.n < FALLS.length && s.t >= FALLS[s.n]) {
      s.n++;
      return s.n === FALLS.length ? "catch" : "drop";
    }
    if (s.t < FALLS[2] + 0.75) return null;
  } else if (s.mode === "wake") {
    if (s.t < 0.5) return null;
  } else if (s.mode === "gulp") {
    if (s.t < 0.75) return null;
    go(s, "run");
    s.dir = 1;
    return null;
  } else if (s.mode === "run") {
    s.moving = true;
    s.x = Math.min(JUMP_X, s.x + dt * 62);
    if (s.x < JUMP_X) return null;
    go(s, "hop");
    return "jump";
  } else if (s.mode === "hop") {
    const k = Math.min(1, s.t / 0.8);
    s.x = JUMP_X + (s.home - JUMP_X) * k;
    s.up = -STEP * (1 - k) + Math.sin(k * Math.PI) * 58;
    if (k < 1) return null;
    s.x = s.home;
    s.up = 0;
    go(s, "land");
    s.dir = -1;
    return "land";
  } else if (s.t < 0.45) return null; // "land"
  go(s, "sell");
  return "ready";
}
/** Inclinação (graus) e achatamento do corpo: { turn, sx, sy }. */
/** Quanto a cabeça e o corpo abaixam, em quadradinhos (de meio em meio: o desenho nunca perde a nitidez). */
export function bodyOf(s) {
  const half = (v) => Math.round(v * 2) / 2;
  if (s.mode === "busy" && s.kind === "eat") return { head: Math.sin(s.t * 13) > 0 ? 0.5 : 0, body: 0 };
  if (s.mode === "busy" && s.kind === "nap") {
    // respira fundo e a cabeça vai caindo; de repente endireita
    const nod = (s.t % 1.6) / 1.6;
    return { head: half(nod < 0.85 ? nod * 3 : (1 - nod) * 17), body: Math.sin(s.t * 3.9) > 0 ? 0.5 : 0 };
  }
  if (s.mode === "gulp") {
    const k = Math.sin(Math.min(1, s.t / 0.6) * Math.PI); // o bolo desce
    return { head: half(k * 1.5), body: half(k * 0.5) };
  }
  if (s.mode === "land") {
    const k = Math.max(0, 1 - s.t / 0.3);
    return { head: half(k * 3), body: half(k * 2) };
  }
  return { head: 0, body: 0 };
}
export const eyesShut = (s) => s.mode === "busy" && (s.kind === "nap" || (s.kind === "eat" && s.n > 0 && (s.t - 0.35 - (s.n - 1) * BITE) < 0.42));

/* ---------------- desenhos ---------------- */
// o item pela metade do tamanho, com a base em y
const minis = new Map();
function mini(g, id, x, y) {
  if (!minis.has(id)) {
    const { size, cells } = iconGrid(id);
    const at = new Map(cells.map(([a, b, col]) => [b * size + a, col]));
    const out = [];
    for (let b = 0; b < size; b += 2)
      for (let a = 0; a < size; a += 2) {
        const four = [at.get(b * size + a), at.get(b * size + a + 1), at.get((b + 1) * size + a), at.get((b + 1) * size + a + 1)].filter(Boolean);
        if (four.length > 1) out.push([a / 2, b / 2, four.find((q, i) => four.indexOf(q) !== i) || four[0]]);
      }
    const low = Math.max(...out.map((q) => q[1]));
    minis.set(id, out.map(([a, b, col]) => [a, b - low - 1, col]));
  }
  minis.get(id).forEach(([a, b, col]) => px(g, x + a, y + b, col));
}
function alertMark(g, x, y, k) {
  const X = Math.round(x);
  const Y = Math.round(y) + Math.round(Math.max(0, 1 - k * 6) * 6 - Math.max(0, Math.sin(Math.min(1, k * 4) * Math.PI)) * 4);
  rect(g, X - 4, Y - 18, 8, 19, "#24160d");
  rect(g, X - 3, Y - 17, 6, 11, "#facc15");
  rect(g, X - 3, Y - 17, 2, 11, "#fff3a3");
  rect(g, X - 3, Y - 4, 6, 4, "#facc15");
  rect(g, X - 3, Y - 4, 2, 4, "#fff3a3");
}
// fatia de melancia, com `bites` mordidas a menos (a ponta virada para `dir`)
function slice(g, x, y, bites, dir) {
  const W = 22;
  for (let j = 0; j < 11; j++) {
    const w = Math.round((W / 2) * Math.sqrt(1 - (j / 11) ** 2));
    for (let i = -w; i <= w; i++) {
      const at = dir > 0 ? i + 11 : 11 - i; // 0 = do lado da boca
      const eaten = bites * 4.6 + (j % 4 === 1 ? 1 : 0) - (j > 7 ? 3 : 0);
      if (at < eaten) continue;
      const edge = Math.hypot(i, j) > 9.4;
      const col = edge || j === 10 ? "#166534" : Math.hypot(i, j) > 7.8 ? "#d9f7c8" : (i * 3 + j * 5 + 60) % 11 === 0 && j > 1 ? "#3b0f12" : j < 2 ? "#ff8a92" : "#ef4452";
      px(g, x + i, y + j, col);
    }
  }
}
const crumbs = (g, x, y, k, a, b) => {
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < 6; i++) rect(g, Math.round(x + Math.cos(i * 1.1) * k * 15), Math.round(y + Math.sin(i * 1.7) * 5 + k * k * 18), 2, 2, i % 2 ? a : b);
};
// lugar de cada verdura em relação aos pés: vai por cima, de uma mão à outra, e volta por baixo
const orbit = (k) => {
  const over = k < 0.72;
  const u = over ? k / 0.72 : (k - 0.72) / 0.28;
  return over ? [-15 + 30 * u, -26 - Math.sin(u * Math.PI) * 46] : [15 - 30 * u, -26 + Math.sin(u * Math.PI) * 5];
};
function juggling(g, x, y, s) {
  const inAir = s.mode === "busy" ? s.t : s.was;
  VEG.forEach((id, i) => {
    let [a, b] = orbit((inAir / LAP + i / 3) % 1);
    if (s.mode === "alert") b -= Math.sin(Math.min(1, s.t / SCARE) * Math.PI * 0.5) * 16;
    if (s.mode === "fall") {
      if (s.t >= FALLS[i]) return;
      const k = s.t / FALLS[i];
      const last = i === 2;
      const to = last ? [3, -HEAD + 6] : [i ? 24 : -22, 6];
      a += (to[0] - a) * k;
      b = b - 16 + (to[1] - b + 16) * k * k - (last ? Math.sin(k * Math.PI) * 26 : 0);
    }
    mini(g, id, Math.round(x + a) - 6, Math.round(y + b) + 6);
  });
  if (s.mode === "fall") crumbs(g, x, y - HEAD, (s.t - FALLS[2]) / 0.6, "#ef4444", "#fca5a5");
}
const zee = (g, x, y, n) => {
  rect(g, x - 1, y - 1, n + 2, n + 2, "#24324f");
  rect(g, x, y, n, 1, "#ffffff");
  rect(g, x, y + n - 1, n, 1, "#ffffff");
  for (let k = 1; k < n - 1; k++) px(g, x + n - 1 - k, y + k, "#ffffff");
};
/** `x`, `y` = os pés dele. Desenhar antes do balcão: o que cai some atrás dele. */
export function drawAct(g, x, y, s) {
  if (s.mode === "sell") return;
  const X = Math.round(x);
  const Y = Math.round(y);
  if (s.kind === "juggle") juggling(g, X, Y, s);
  if (s.kind === "eat" && ["busy", "alert", "gulp"].includes(s.mode)) {
    const bites = s.mode === "busy" ? s.n : s.bites;
    const since = s.mode === "busy" ? s.t - 0.35 - (s.n - 1) * BITE : 1;
    const near = s.mode === "busy" && since < 0.18 && s.n ? 3 : 0; // leva à boca
    if (s.mode === "gulp") {
      // o resto da fatia sobe e entra inteiro na boca
      const k = Math.min(1, s.t / 0.35);
      if (k < 1 && bites < BITES) slice(g, Math.round(X + s.dir * (15 - k * 10)), Math.round(Y - 26 - Math.sin(k * Math.PI) * 18), bites + k * (BITES - bites), s.dir);
      crumbs(g, X + s.dir * 6, Y - HEAD + 8, (s.t - 0.35) / 0.4, "#ef4452", "#ffb3b8");
    } else if (bites < BITES) slice(g, X + s.dir * (15 - near), Y - 27 - near, bites, s.dir);
    if (s.mode === "busy" && s.n) crumbs(g, X + s.dir * 9, Y - HEAD + 8, since / 0.5, "#ef4452", "#3b0f12");
  }
  if (s.kind === "nap" && s.mode === "busy") {
    // bolha do nariz e os "Z" subindo
    const R = Math.round(2 + (0.5 + 0.5 * Math.sin(s.t * 3.9 - 1.5)) * 4);
    const [bx, by] = [X + s.dir * (9 + R), Y - 25];
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const d = Math.hypot(i, j);
      if (d <= R + 0.3) px(g, bx + i, by + j, d > R - 0.8 ? "#ffffff" : "rgba(173, 220, 250, 0.7)");
    }
    px(g, bx - 1, by - Math.ceil(R / 2), "#ffffff");
    for (let i = 0; i < 3; i++) {
      const k = (s.t / 2.4 + i / 3) % 1;
      zee(g, Math.round(X + 13 + k * 14 + Math.sin(k * 7) * 2), Math.round(Y - 46 - k * 26), 3 + Math.floor(k * 4));
    }
  }
  if (s.kind === "nap" && s.mode === "alert" && s.t < 0.22)
    for (let i = 0; i < 8; i++) rect(g, Math.round(X + s.dir * 13 + Math.cos(i * 0.785) * (4 + s.t * 34)), Math.round(Y - 25 + Math.sin(i * 0.785) * (4 + s.t * 34)), 1, 1, "#ffffff");
  if (s.mode === "alert") alertMark(g, X, Y - 54, s.t);
  if (s.mode === "run" && s.t < 0.35) for (let i = 0; i < 3; i++) rect(g, Math.round(X - 14 - i * 6 - s.t * 12), Y - 3 - i * 2, 3, 2, "#d6be9e");
  if (s.mode === "land" && s.t < 0.4) [-1, 1].forEach((q) => { for (let i = 0; i < 3; i++) rect(g, Math.round(X + q * (8 + i * 5 + s.t * 24)), FLOOR1 - 36 - i * 2 - Math.round(s.t * 10), 3, 2, "#e8d6bb"); });
}
export const READY = {
  eat: "Oinc! Glup... Eu? Comendo? Imagina! Bem-vindo à lojinha!",
  juggle: "Oinc! Nham... Visita! Bem-vindo à lojinha!",
  nap: "Oinc?! Eu não estava dormindo, só descansando os olhos!"
};
