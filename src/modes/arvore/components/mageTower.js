/* =========================================================
   TORRE DO MESTRE NILSON (no alto da copa da vila)
   Por fora: torre fina de pedra com telhado de chapéu de mago.
   Por dentro: caldeirão borbulhando, estantes, poções e estrelas.
   De dia ele passeia pela vila; à noite fica ao lado do caldeirão.
========================================================= */
import { beam, lamp, moss, post, vine, wall } from "./entrances.js";
import { STONE, WOOD } from "./mineEntrance.js";
import { FLOOR1, IN_W, PAL, VH, BOT, disc, px, rect, rng } from "./pixelWorld.js";
import { exitDoor, floor, glow, mk, planks, porthole, shelf } from "./shops.js";
import { hash } from "./villageTree.js";

const F = FLOOR1;
const VB = VH + BOT;
export const CAULDRON_X = 292;
const HAT = ["#a56be0", "#7c42bd", "#552a8c", "#351a5e"];
const star = (g, x, y, c = "#fde68a") => {
  rect(g, x - 1, y, 3, 1, c);
  rect(g, x, y - 1, 1, 3, c);
};
const moon = (g, x, y, R) => {
  for (let j = -R; j <= R; j++)
    for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R + 1 && (i - R * 0.55) ** 2 + (j + R * 0.2) ** 2 > (R * 0.85) ** 2) px(g, x + i, y + j, i < -R * 0.4 ? "#fff7c2" : "#fcd34d");
};

/* ---------- por fora ---------- */
export function drawMageTower(g, cx, y, P, lights, r) {
  const w = 38;
  // corpo de pedra, abrindo no alto
  wall(g, cx - w / 2, cx + w / 2, y, () => 66, r);
  g.fillStyle = "rgba(70, 40, 120, 0.2)";
  g.fillRect(cx - w / 2, y - 66, w + 1, 66);
  g.fillStyle = "rgba(20, 10, 40, 0.28)";
  g.fillRect(cx + 9, y - 66, 10, 66);
  for (let k = 0; k < 6; k++) rect(g, cx - w / 2 - k, y - 66 - k, w + 1 + k * 2, 1, WOOD[k === 5 ? 4 : k % 2 ? 2 : 1]);
  wall(g, cx - 25, cx + 25, y - 72, () => 30, r);
  g.fillStyle = "rgba(70, 40, 120, 0.2)";
  g.fillRect(cx - 25, y - 102, 51, 30);
  [cx - 26, cx + 21].forEach((x) => post(g, x, y - 72, 5, 30));
  beam(g, cx - 29, y - 75, 58, 4);
  // janelas em arco, com luz roxa
  const win = (x, base, hw, h) => {
    for (let j = 0; j < h; j++) {
      const at = (R) => (j < R ? Math.round(Math.sqrt(Math.max(0, R * R - (R - j) ** 2))) : R);
      rect(g, x - at(hw), base - h + j, at(hw) * 2 + 1, 1, WOOD[0]);
      if (j > 0 && j < h - 1) rect(g, x - Math.max(0, at(hw) - 1), base - h + j, Math.max(0, at(hw) - 1) * 2 + 1, 1, j < h / 2 ? "#e9c8ff" : "#c084fc");
    }
    rect(g, x, base - h + 1, 1, h - 2, WOOD[0]);
    rect(g, x - hw, base - Math.round(h / 2), hw * 2 + 1, 1, WOOD[0]);
    lights.push({ x, y: base - h / 2, r: 1, glow: 18 });
  };
  win(cx - 11, y - 79, 5, 17);
  win(cx + 11, y - 79, 5, 17);
  // telhado: chapéu de mago com a ponta caída
  const H = 64;
  for (let j = 0; j < H; j++) {
    const k = j / H;
    const half = Math.round(33 * k ** 1.25) + 1;
    const bend = Math.round((1 - k) ** 3 * 15);
    for (let i = -half; i <= half; i++) {
      const row = Math.floor(j / 4);
      const u = i / half;
      let q = u < -0.35 ? 0 : u < 0.35 ? 1 : 2;
      if ((i + row * 3 + 900) % 6 === 0 || j % 4 === 3) q += 1;
      px(g, cx + bend + i, y - 102 - H + j, i === -half || i === half ? "#24103f" : HAT[Math.min(3, q)]);
    }
  }
  rect(g, cx - 37, y - 103, 75, 4, "#24103f");
  rect(g, cx - 36, y - 103, 73, 2, HAT[0]);
  rect(g, cx - 27, y - 109, 55, 3, "#ca8a04");
  rect(g, cx - 27, y - 109, 55, 1, "#fde047");
  [[-10, -124], [8, -118], [4, -138], [-3, -114], [16, -112]].forEach(([a, b]) => star(g, cx + a, y + b));
  moon(g, cx + 17, y - 169, 5);
  lights.push({ x: cx + 16, y: y - 169, r: 1, glow: 22 });
  // porta redonda com lua, escadinha e lampiões
  for (let j = 0; j < 40; j++) {
    const at = (R) => (j < R ? Math.round(Math.sqrt(Math.max(0, R * R - (R - j) ** 2))) : R);
    const a = at(12);
    rect(g, cx - a, y - 40 + j, a * 2 + 1, 1, "#1d1b22");
    if (j > 0) for (let i = -a + 1; i < a; i++) if (Math.abs(i) > at(12) - 4 || j < 3) px(g, cx + i, y - 40 + j, STONE[3][(j + (i < 0 ? 0 : 3)) % 6 === 0 ? 0 : i < 0 ? 4 : 2]);
    if (j > 3) {
      const b = Math.min(8, Math.round(Math.sqrt(Math.max(0, 81 - Math.max(0, 12 - j) ** 2))));
      for (let i = -b; i <= b; i++) px(g, cx + i, y - 40 + j, Math.abs(i) === b ? "#24103f" : i % 4 === 0 ? HAT[3] : i > 3 ? HAT[2] : HAT[1]);
    }
  }
  moon(g, cx - 1, y - 27, 3);
  disc(g, cx + 5, y - 16, 1, "#fde047");
  rect(g, cx - 14, y - 2, 29, 2, STONE[0][3]);
  lamp(g, cx - 16, y - 34, lights);
  lamp(g, cx + 16, y - 34, lights);
  moss(g, cx - 18, P.snow ? cx + 18 : cx - 9, y, () => 66, P, r);
  vine(g, cx - 17, y - 64, 40, P, 2, "#c084fc");
  vine(g, cx + 18, y - 70, 24, P, 5, "#c084fc");
}

/** Caldeirão de ferro em cima da lenha; `brew` = cor da poção e do brilho dela. */
export function paintCauldron(g, X, brew = ["#22c55e", "#bbf7d0"]) {
  [[-15, 0], [-4, 1], [7, 0]].forEach(([d, k]) => {
    rect(g, X + d, F - 4 - k, 12, 4, WOOD[1]);
    rect(g, X + d, F - 4 - k, 12, 1, WOOD[3]);
    rect(g, X + d + 11, F - 4 - k, 1, 4, "#e2bb80");
  });
  for (let j = 0; j < 25; j++) {
    const w = Math.round(20 * Math.sqrt(1 - ((j - 9) / 17) ** 2 * 0.95));
    for (let i = -w; i <= w; i++) {
      const u = i / w;
      px(g, X + i, F - 33 + j, Math.abs(i) === w || j === 24 ? "#0b0a12" : u < -0.55 ? "#4a4d63" : u < -0.1 ? "#33354a" : u < 0.5 ? "#232436" : "#181827");
    }
  }
  rect(g, X - 21, F - 36, 43, 4, "#0b0a12");
  rect(g, X - 20, F - 35, 41, 2, "#565a74");
  rect(g, X - 17, F - 35, 35, 2, brew[0]);
  rect(g, X - 13, F - 35, 20, 1, brew[1]);
  rect(g, X - 12, F - 25, 3, 9, "#6b7089");
  [X - 23, X + 21].forEach((x) => {
    rect(g, x, F - 30, 3, 6, "#565a74");
    rect(g, x + 1, F - 28, 1, 2, "#0b0a12");
  });
  [X - 14, X + 11].forEach((x) => rect(g, x, F - 9, 4, 7, "#0b0a12"));
}

/* ---------- por dentro ---------- */
export function buildMage(season) {
  const P = PAL[season];
  const { c, g } = mk();
  const r = rng(515);
  const lights = [];
  const A = 22;
  const B = IN_W - 22;
  rect(g, 0, 0, IN_W, VB, "#120b1f");
  wall(g, A, B - 1, F, () => F - 40, r);
  g.fillStyle = "rgba(40, 20, 78, 0.52)";
  g.fillRect(A, 40, B - A, F - 40);
  // teto de noite pintada, em cúpula
  for (let y = 40; y < 92; y++) {
    const d = Math.round(((92 - y) / 52) ** 2 * 96);
    rect(g, A, y, d, 1, "#120b1f");
    rect(g, B - d, y, d, 1, "#120b1f");
    const a = A + d;
    const b = B - d;
    if (y < 74) for (let x = a; x < b; x++) px(g, x, y, y > 70 ? WOOD[y === 71 ? 4 : 1] : hash(x >> 1, y >> 1, 3) > 0.988 ? "#fef3c7" : y < 54 ? "#1a1140" : hash(x, y, 4) < ((y - 54) / 16) * 0.6 ? "#2f1f66" : "#241853");
    [a, b - 4].forEach((x) => {
      rect(g, x, y, 4, 1, WOOD[2]);
      px(g, x + 1, y, WOOD[4]);
      px(g, x, y, WOOD[0]);
    });
  }
  moon(g, 226, 56, 8);
  [[160, 60], [180, 50], [205, 64], [262, 52], [284, 63], [305, 56], [146, 66]].forEach(([x, y]) => star(g, x, y));
  // constelação ligada
  [[262, 52, 284, 63], [284, 63, 305, 56]].forEach(([a, b, d, e]) => { for (let k = 3; k < d - a - 2; k += 3) px(g, a + k, Math.round(b + ((e - b) * k) / (d - a)), "#8b7fd0"); });
  porthole(g, 104, 112, 17, P, lights);

  // estante alta de livros e poções
  rect(g, 150, 88, 92, F - 88, "#321d12");
  [112, 138, 164, 190].forEach((y, i) => shelf(g, 154, 238, y, 70 + i * 5, i % 2 ? [2, 2, 5, 0] : [5, 5, 5, 2]));
  [148, 238].forEach((x) => post(g, x, F, 6, F - 86));
  beam(g, 143, 82, 106, 6);
  // crânio e vela em cima
  rect(g, 162, 74, 9, 6, "#efe6d2");
  rect(g, 164, 80, 5, 2, "#d6c9ad");
  px(g, 164, 77, "#1d1b22");
  px(g, 168, 77, "#1d1b22");
  rect(g, 222, 74, 4, 8, "#f5ead0");
  rect(g, 223, 70, 2, 4, "#fde047");
  lights.push({ x: 223, y: 71, r: 1, glow: 28 });

  // mapa do céu na parede
  rect(g, 256, 88, 70, 42, WOOD[0]);
  rect(g, 257, 89, 68, 40, "#e8d6a8");
  rect(g, 259, 91, 64, 36, "#1c2350");
  for (let a = 0; a < 80; a++) [15, 10].forEach((R) => px(g, Math.round(291 + Math.cos((a / 80) * 6.283) * R * 1.7), Math.round(109 + Math.sin((a / 80) * 6.283) * R), "#5a66b0"));
  disc(g, 291, 109, 4, "#facc15");
  disc(g, 308, 103, 2, "#60a5fa");
  disc(g, 275, 101, 2, "#f472b6");
  disc(g, 281, 122, 1, "#a3e635");
  // ervas e cristais pendurados
  [[338, "#8b5cf6", "#ddd6fe"], [350, "#0891b2", "#a5f3fc"], [362, "#be185d", "#fbcfe8"]].forEach(([x, a, b], i) => {
    rect(g, x, 72, 1, 14 + i * 5, "#8b95a5");
    const y = 86 + i * 5;
    for (let k = 0; k < 12; k++) {
      const w = k < 3 ? k : Math.max(0, 3 - Math.floor((k - 3) / 3));
      for (let d = -w; d <= w; d++) px(g, x + d, y + k, d < 0 ? b : a);
    }
    lights.push({ x, y: y + 4, r: 1, glow: 12 });
  });

  // mesa de estudo com livro aberto, bola de cristal e pena
  const mx = 344;
  rect(g, mx, F - 28, 62, 5, WOOD[3]);
  rect(g, mx, F - 28, 62, 1, "#e2bb80");
  rect(g, mx, F - 24, 62, 1, WOOD[0]);
  [mx + 3, mx + 53].forEach((x) => post(g, x, F, 6, 23));
  planks(g, mx + 12, F - 23, mx + 50, F - 12, WOOD, 11, 9);
  rect(g, mx + 29, F - 17, 4, 2, "#facc15");
  rect(g, mx + 6, F - 32, 11, 4, "#f5ead0");
  rect(g, mx + 18, F - 32, 11, 4, "#fff7e3");
  rect(g, mx + 5, F - 29, 25, 1, "#7c2d12");
  [0, 2].forEach((k) => [8, 20].forEach((a) => rect(g, mx + a, F - 31 + k, 7, 1, "#a89878")));
  rect(g, mx + 38, F - 31, 12, 3, "#92660a");
  disc(g, mx + 44, F - 38, 7, "#3b2a72");
  disc(g, mx + 44, F - 38, 6, "#7c6be0");
  disc(g, mx + 42, F - 40, 3, "#b7a9ff");
  px(g, mx + 41, F - 42, "#ffffff");
  lights.push({ x: mx + 44, y: F - 38, r: 2, glow: 24 });
  rect(g, mx + 54, F - 35, 3, 7, "#1d3a5f");
  for (let k = 0; k < 9; k++) px(g, mx + 56 + (k >> 1), F - 36 - k, k % 2 ? "#ffffff" : "#cbd5e1");
  // vassoura encostada
  for (let k = 0; k < 44; k++) rect(g, 132 + Math.round(k * 0.16), F - 14 - k, 2, 1, k % 7 ? "#a8743e" : "#6b4423");
  for (let k = 0; k < 14; k++) rect(g, 130 - (k >> 2), F - 14 + k, 6 + (k >> 1), 1, k % 3 ? "#d9a441" : "#a8742a");

  // brilho do caldeirão na parede e lareira de brasas embaixo dele
  g.save();
  g.beginPath();
  g.rect(A, 74, B - A, F - 74);
  g.clip();
  glow(g, CAULDRON_X, F - 40, 74, "120, 255, 150", 0.045);
  g.restore();
  exitDoor(g);
  floor(g, ["#2a1a2c", "#432b3c", "#5a3b48", "#714c55", "#97706e"], 23);
  // tapete de estrelas
  rect(g, 150, F - 1, 106, 3, HAT[2]);
  rect(g, 150, F - 1, 106, 1, HAT[0]);
  for (let x = 156; x < 254; x += 10) rect(g, x, F, 3, 1, "#fde047");
  const X = CAULDRON_X;
  paintCauldron(g, X);
  lights.push({ x: X, y: F - 36, r: 1, glow: 52 });
  // gato dormindo no tapete
  const q = 222;
  disc(g, q, F - 5, 5, "#1b1626");
  rect(g, q - 9, F - 6, 13, 6, "#1b1626");
  rect(g, q - 8, F - 6, 9, 1, "#3a3150");
  rect(g, q + 1, F - 12, 2, 3, "#1b1626");
  rect(g, q + 4, F - 12, 2, 3, "#1b1626");
  px(g, q + 1, F - 5, "#8b7fd0");
  px(g, q + 4, F - 5, "#8b7fd0");
  px(g, q + 3, F - 4, "#f9a8d4");
  rect(g, q - 13, F - 2, 6, 2, "#1b1626");
  return { c, lights };
}

/** Caldeirão vivo: bolhas, vapor e chamas (por quadro). */
export function drawCauldron(g, ox, t, at = CAULDRON_X, brew = ["#22c55e", "#bbf7d0"]) {
  const X = at + ox;
  for (let i = -13; i <= 13; i++) {
    const h = 3 + Math.round(2.5 + 2.5 * Math.sin(t * 11 + i * 1.3) * Math.cos(t * 6 - i));
    for (let k = 0; k < h; k++) px(g, X + i, F - 4 - k, k > h - 2 ? "#ea580c" : k > 2 ? "#fbbf24" : "#fff3b0");
  }
  for (let i = 0; i < 6; i++) {
    const k = (t * (0.7 + (i % 3) * 0.2) + i * 0.29) % 1;
    const x = X - 14 + ((i * 11) % 29);
    if (k < 0.75) {
      const R = k < 0.35 ? 1 : 2;
      disc(g, x, F - 36 - Math.round(k * 3), R, brew[0]);
      px(g, x - 1, F - 37 - Math.round(k * 3), brew[1]);
    } else [[-3, -5], [0, -7], [3, -5]].forEach(([a, b]) => px(g, x + a, F - 36 + b, brew[1]));
  }
  for (let i = 0; i < 16; i++) {
    const k = (t * 0.17 + i / 16) % 1;
    const x = X + Math.sin(t * 0.9 + i * 2.1 + k * 4) * (4 + k * 13);
    const s = 2 + Math.round(k * 5);
    g.fillStyle = `rgba(${i % 3 ? "134, 239, 172" : "196, 150, 255"}, ${((1 - k) * 0.42).toFixed(2)})`;
    g.fillRect(Math.round(x - s / 2), Math.round(F - 40 - k * 72), s, s);
    if (i % 4 === 0) star(g, Math.round(x + 5), Math.round(F - 44 - k * 80), k < 0.6 ? "#fef08a" : "#a78bfa");
  }
}
