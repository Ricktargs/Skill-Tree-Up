/* =========================================================
   VILA DENTRO DA ÁRVORE GIGANTE (no fim do mapa, à esquerda da casa)
   Por dentro do tronco oco: o chão de raízes tem o poço, a feira e a
   ferraria; nos galhos ficam as casas (e a lojinha), com escadas
   ligando os andares. Pelos buracos do tronco dá para ver o céu.
   (Antes era uma vila no chão — as peças de casa continuam as mesmas.)
   ---------------------------------------------------------
   Casas de enxaimel, taverna, poço, feira, tochas e bandeirinhas.
   No meio, uma árvore com a lojinha do Seu Bartolomeu (o vendedor
   porco): ele compra a colheita e vende sementes.
   Moradores: elfos, mago, guarda, arqueira e um fazendeiro.
========================================================= */
import { BOT, FLOOR1, GROUND, IN_W, PAD, PAL, TILE, VH, disc, px, rect, rng, shade } from "./pixelWorld.js";

export const VILLAGE_W = 1600;
export const VB = VH + BOT;
export const SHOP_TREE_X = 600;
export const FORGE_X = 1370; // ferraria do José
export const VILLAGE_BOUNDS = [40, VILLAGE_W - 40];
export const SHOP_BOUNDS = [34, 168];
export const GRID_VILLAGE = { cols: VILLAGE_W / TILE, rows: (PAD + VB) / TILE, oy: PAD };
export const GRID_SHOP = { cols: IN_W / TILE, rows: VB / TILE, oy: 0 };

// galhos (onde dá para andar): y = altura do piso
export const BRANCH_A = 128; // galhos de baixo
export const BRANCH_C = 64; // galho de cima, no meio
export const BRANCHES = [
  { x0: 64, x1: 600, y: BRANCH_A },
  { x0: 540, x1: 910, y: BRANCH_C },
  { x0: 975, x1: 1330, y: BRANCH_A }
];
// escadas: [x, de baixo, de cima]
export const LADDERS = [
  [244, GROUND, BRANCH_A],
  [568, BRANCH_A, BRANCH_C],
  [1000, GROUND, BRANCH_A]
];
export const SHOP_DOOR = { x: 448, y: BRANCH_A };

export const VILLAGE_SPOTS = [
  { id: "home", where: "village", x: VILLAGE_W - 60, y: GROUND, w: 40, label: "Voltar para casa", act: "toHome" },
  { id: "shopdoor", where: "village", x: SHOP_DOOR.x, y: SHOP_DOOR.y, w: 30, label: "Entrar na lojinha", act: "toShop" },
  ...LADDERS.flatMap(([x, y0, y1], i) => [
    { id: `lad${i}b`, where: "village", x, y: y0, w: 24, label: "Subir a escada", act: "ladder", to: `lad${i}t` },
    { id: `lad${i}t`, where: "village", x, y: y1, w: 24, label: "Descer a escada", act: "ladder", to: `lad${i}b` }
  ]),
  { id: "house1", where: "village", x: 145, y: BRANCH_A, w: 22, label: "Casa do Velho Fubá", act: "soon", what: "A casa do Velho Fubá" },
  { id: "house2", where: "village", x: 650, y: BRANCH_C, w: 22, label: "Casa da Velara", act: "soon", what: "A casa da Velara" },
  { id: "tavern", where: "village", x: 1090, y: BRANCH_A, w: 22, label: "Taverna do Galho", act: "soon", what: "A Taverna do Galho" },
  { id: "shopexit", where: "shop", x: 50, y: FLOOR1, w: 32, label: "Sair da loja", act: "fromShop" },
  { id: "vendor", where: "shop", x: 160, y: FLOOR1, w: 30, label: "Falar com o Seu Bartolomeu", act: "trade" },
  { id: "forgedoor", where: "village", x: FORGE_X + 14, y: GROUND, w: 30, label: "Entrar na ferraria", act: "toForge" },
  { id: "forgeexit", where: "forge", x: 50, y: FLOOR1, w: 32, label: "Sair da ferraria", act: "fromForge" },
  { id: "smith", where: "forge", x: 160, y: FLOOR1, w: 30, label: "Falar com o José", act: "smith" }
];

const WOOD = ["#5a3820", "#8a5a2e", "#a8743e", "#c48a52"];
const mk = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  return { c, g };
};

/* ---------------- peças ---------------- */
function cobble(g, x0, x1, r) {
  for (let x = x0; x < x1; x += 7) {
    for (let y = GROUND; y < GROUND + 6; y += 3) {
      const ox = (y / 3) % 2 ? 3 : 0;
      rect(g, x + ox, y, 6, 2, r() < 0.5 ? "#9ca3af" : "#a8a29e");
      px(g, x + ox, y, "#d6d3d1");
    }
  }
}
function torchPost(g, x, lights) {
  rect(g, x, GROUND - 34, 3, 34, WOOD[0]);
  rect(g, x - 3, GROUND - 38, 9, 4, "#374151");
  rect(g, x - 2, GROUND - 43, 7, 5, "#f59e0b");
  rect(g, x - 1, GROUND - 47, 5, 4, "#fbbf24");
  px(g, x + 1, GROUND - 48, "#fde68a");
  lights.push({ x: x + 1, y: GROUND - 43, r: 3, glow: 34 });
}
// casa de enxaimel (paredes claras com vigas de madeira e telhado)
function house(g, x, w, h, roof, lights, r, opt = {}) {
  const top = GROUND - h;
  // fundação de pedra
  rect(g, x - 2, GROUND - 8, w + 4, 8, "#78716c");
  for (let k = 0; k < w + 4; k += 6) rect(g, x - 2 + k, GROUND - 8 + ((k / 6) % 2) * 3, 5, 2, "#a8a29e");
  // parede
  rect(g, x, top, w, h - 8, "#efe4c8");
  for (let k = 0; k < 60; k++) px(g, x + r() * w, top + r() * (h - 8), "#e2d3b0");
  // vigas
  rect(g, x, top, w, 3, WOOD[0]);
  rect(g, x, top + Math.round((h - 8) / 2), w, 3, WOOD[0]);
  rect(g, x, GROUND - 11, w, 3, WOOD[0]);
  for (let k = 0; k <= w - 3; k += Math.round(w / 3)) rect(g, x + k, top, 3, h - 8, WOOD[0]);
  rect(g, x + w - 3, top, 3, h - 8, WOOD[0]);
  // diagonais
  for (let k = 0; k < (h - 8) / 2 - 3; k++) {
    px(g, x + 4 + k, top + 3 + k, WOOD[0]);
    px(g, x + w - 5 - k, top + 3 + k, WOOD[0]);
  }
  // janelas com venezianas
  const win = (wx, wy) => {
    rect(g, wx - 2, wy - 1, 16, 14, WOOD[0]);
    rect(g, wx, wy, 12, 12, "#2d3f5b");
    rect(g, wx + 5, wy, 2, 12, WOOD[0]);
    rect(g, wx, wy + 5, 12, 2, WOOD[0]);
    rect(g, wx - 6, wy, 4, 12, "#7c2d12");
    rect(g, wx + 14, wy, 4, 12, "#7c2d12");
    rect(g, wx - 1, wy + 12, 14, 2, WOOD[2]);
    lights.push({ x: wx, y: wy, w: 12, h: 12, glow: 18 });
    if (opt.flowers) for (let k = 0; k < 5; k++) disc(g, wx + 1 + k * 3, wy + 12, 1, ["#f472b6", "#facc15", "#f87171"][k % 3]);
  };
  win(x + 12, top + 10);
  if (w > 70) win(x + w - 26, top + 10);
  if (h > 80) win(x + Math.round(w / 2) - 6, top + Math.round((h - 8) / 2) + 8);
  // porta
  const dx = opt.doorX ?? x + Math.round(w / 2) - 9;
  rect(g, dx - 2, GROUND - 32, 22, 24, WOOD[0]);
  rect(g, dx, GROUND - 30, 18, 22, WOOD[2]);
  for (let k = 3; k < 18; k += 5) rect(g, dx + k, GROUND - 30, 1, 22, WOOD[1]);
  px(g, dx + 14, GROUND - 19, "#facc15");
  // telhado
  const over = 8;
  const rh = Math.round(w * 0.42);
  for (let y = 0; y < rh; y++) {
    const half = Math.round(((y + 1) / rh) * (w / 2 + over));
    rect(g, x + w / 2 - half, top - rh + y, half * 2, 1, (y % 4) === 3 ? shade(roof, -0.25) : y % 8 < 4 ? roof : shade(roof, 0.08));
  }
  rect(g, x - over, top - 1, w + over * 2, 2, shade(roof, -0.35));
  // chaminé
  if (opt.chimney) {
    rect(g, x + w - 22, top - rh - 6, 9, Math.round(rh * 0.6), "#78716c");
    rect(g, x + w - 23, top - rh - 8, 11, 3, "#57534e");
  }
  return { top, rh };
}
function well(g, x) {
  rect(g, x - 14, GROUND - 16, 29, 16, "#9ca3af");
  for (let y = 0; y < 16; y += 4) for (let k = (y / 4) % 2 ? 0 : 4; k < 29; k += 8) rect(g, x - 14 + k, GROUND - 16 + y, 7, 3, "#a8b0b9");
  rect(g, x - 15, GROUND - 18, 31, 3, "#6b7280");
  rect(g, x - 12, GROUND - 44, 3, 28, WOOD[0]);
  rect(g, x + 10, GROUND - 44, 3, 28, WOOD[0]);
  for (let y = 0; y < 10; y++) rect(g, x - 18 + Math.round(y * 0.4), GROUND - 54 + y, 37 - Math.round(y * 0.8), 1, y % 3 ? "#7c2d12" : "#9a3412");
  rect(g, x, GROUND - 44, 1, 14, "#374151");
  rect(g, x - 3, GROUND - 30, 7, 6, WOOD[1]);
}
function stall(g, x, P) {
  rect(g, x - 30, GROUND - 40, 3, 40, WOOD[0]);
  rect(g, x + 28, GROUND - 40, 3, 40, WOOD[0]);
  for (let k = 0; k < 62; k++) rect(g, x - 32 + k, GROUND - 46 + (k % 10 < 5 ? 0 : 1), 1, 8, Math.floor(k / 8) % 2 ? "#ffffff" : "#dc2626");
  for (let k = 0; k < 62; k += 8) rect(g, x - 32 + k, GROUND - 38, 8, 3, Math.floor(k / 8) % 2 ? "#e5e7eb" : "#b91c1c");
  rect(g, x - 28, GROUND - 16, 57, 4, WOOD[2]);
  rect(g, x - 26, GROUND - 12, 53, 12, WOOD[1]);
  // caixotes de verdura
  [[-24, "#f97316"], [-8, "#dc2626"], [8, "#eab308"]].forEach(([dx, col]) => {
    rect(g, x + dx, GROUND - 22, 14, 6, WOOD[3]);
    for (let k = 0; k < 4; k++) disc(g, x + dx + 2 + k * 3, GROUND - 23, 2, col);
  });
  disc(g, x + 18, GROUND - 24, 3, P.leaf[2]);
}
function bunting(g, x0, x1, y, r) {
  const cols = ["#dc2626", "#facc15", "#2563eb", "#16a34a", "#f472b6"];
  for (let x = x0; x < x1; x++) {
    const t = (x - x0) / (x1 - x0);
    px(g, x, y + Math.round(Math.sin(t * Math.PI) * 10), "#3f2a18");
  }
  for (let x = x0 + 6; x < x1 - 4; x += 10) {
    const t = (x - x0) / (x1 - x0);
    const yy = y + Math.round(Math.sin(t * Math.PI) * 10) + 1;
    const col = cols[Math.floor(r() * cols.length)];
    for (let k = 0; k < 5; k++) rect(g, x - 2 + Math.floor(k / 2), yy + k, 5 - k, 1, col);
  }
}
// árvore da lojinha (menor que a casa, com placa)
function shopTree(g, x, P, lights) {
  const BARK = ["#3d2412", "#4e2f17", "#6b4423", "#7d5130", "#946238"];
  for (let y = GROUND - 150; y < GROUND; y++) {
    const hw = Math.round(34 + Math.max(0, (y - (GROUND - 30)) / 30) ** 2 * 22);
    for (let k = -hw; k <= hw; k++) {
      const u = (k + hw) / (2 * hw);
      px(g, x + k, y, u < 0.1 ? BARK[0] : u < 0.3 ? BARK[3] : u < 0.45 ? BARK[4] : u < 0.85 ? BARK[3] : BARK[1]);
    }
  }
  for (let i = 0; i < 9; i++) {
    const cx = x - 90 + i * 22;
    disc(g, cx, GROUND - 176 + (i % 3) * 8, 34, P.leaf[0]);
  }
  for (let i = 0; i < 9; i++) disc(g, x - 90 + i * 22, GROUND - 182 + (i % 3) * 8, 28, P.leaf[1]);
  for (let i = 0; i < 6; i++) disc(g, x - 70 + i * 28, GROUND - 192 + (i % 2) * 6, 16, P.leaf[2]);
  if (P.snow) for (let i = 0; i < 9; i++) rect(g, x - 110 + i * 22, GROUND - 212 + (i % 3) * 8, 26, 3, "#ffffff");
  // porta
  for (let y = GROUND - 40; y < GROUND; y++) {
    const ar = y < GROUND - 26 ? Math.round(Math.sqrt(Math.max(0, 14 ** 2 - (GROUND - 26 - y) ** 2))) : 14;
    rect(g, x - ar, y, ar * 2 + 1, 1, y % 5 ? WOOD[2] : WOOD[1]);
  }
  px(g, x + 9, GROUND - 18, "#facc15");
  // placa: moeda e cenoura
  rect(g, x - 34, GROUND - 74, 68, 2, "#374151");
  rect(g, x - 28, GROUND - 72, 2, 6, "#374151");
  rect(g, x + 26, GROUND - 72, 2, 6, "#374151");
  rect(g, x - 32, GROUND - 66, 64, 20, WOOD[1]);
  rect(g, x - 31, GROUND - 65, 62, 18, WOOD[2]);
  disc(g, x - 14, GROUND - 56, 6, "#facc15");
  disc(g, x - 14, GROUND - 56, 4, "#eab308");
  px(g, x - 14, GROUND - 56, "#fde68a");
  [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, 3]].forEach(([dx, dy]) => px(g, x + 6 + dx, GROUND - 58 + dy, "#f97316"));
  [[1, -1], [2, -2], [0, -2]].forEach(([dx, dy]) => px(g, x + 6 + dx, GROUND - 58 + dy, "#22c55e"));
  // lanternas
  [-24, 24].forEach((dx) => {
    rect(g, x + dx - 2, GROUND - 46, 5, 7, "#1f2937");
    rect(g, x + dx - 1, GROUND - 45, 3, 5, "#fde68a");
    lights.push({ x: x + dx, y: GROUND - 43, r: 2, glow: 24 });
  });
}
function bushRow(g, x, P, r) {
  for (let k = 0; k < 4; k++) {
    disc(g, x + k * 9, GROUND - 6, 7, P.leaf[1]);
    disc(g, x + k * 9 - 2, GROUND - 9, 4, P.leaf[2]);
  }
  if (P.flower.length) for (let k = 0; k < 6; k++) px(g, x + r() * 30, GROUND - 6 - r() * 8, P.flower[k % P.flower.length]);
}

/* ---------------- a vila (dentro da árvore gigante) ---------------- */
const BARK_IN = ["#2a170b", "#3a2212", "#4a2c17", "#5a361c", "#6b4223"];
// desenha algo feito para o chão (GROUND) em cima de um galho
function onLevel(g, baseY, lights, fn) {
  const dy = baseY - GROUND;
  const n = lights.length;
  g.save();
  g.translate(0, dy);
  fn();
  g.restore();
  for (let i = n; i < lights.length; i++) lights[i] = { ...lights[i], y: lights[i].y + dy };
}
// parede de dentro do tronco: veios de madeira, anéis e musgo
function trunkWall(g, r, P) {
  const top = -PAD;
  for (let x = 0; x < VILLAGE_W; x++) {
    const band = Math.floor((x + Math.sin(x * 0.02) * 14) / 9) % 5;
    rect(g, x, top, 1, GROUND - top, [BARK_IN[2], BARK_IN[3], BARK_IN[2], BARK_IN[1], BARK_IN[3]][band]);
  }
  // veios compridos
  for (let i = 0; i < 260; i++) {
    const x = r() * VILLAGE_W;
    const y = top + r() * (GROUND - top);
    const len = 10 + r() * 40;
    rect(g, x, y, 1, len, r() < 0.5 ? BARK_IN[0] : BARK_IN[4]);
  }
  // nós da madeira (anéis)
  for (let i = 0; i < 14; i++) {
    const x = 60 + r() * (VILLAGE_W - 120);
    const y = top + 30 + r() * (GROUND - top - 80);
    for (let k = 3; k >= 1; k--) disc(g, x, y, k * 3, k % 2 ? BARK_IN[1] : BARK_IN[3]);
  }
  // musgo e cogumelos que brilham perto do chão
  for (let x = 0; x < VILLAGE_W; x += 2) if (r() < 0.5) rect(g, x, GROUND - 2 - Math.floor(r() * 5), 2, 2, P.leaf[0]);
  // sombra nas pontas (a curva do tronco)
  for (let k = 0; k < 40; k++) {
    const a = 0.5 - k / 80;
    g.fillStyle = `rgba(10,5,2,${a})`;
    g.fillRect(k, top, 1, GROUND - top);
    g.fillRect(VILLAGE_W - 1 - k, top, 1, GROUND - top);
  }
}
// buracos no tronco (janelas para o céu): apaga a parede ali
function knotHole(g, x, y, rx, ry) {
  // moldura de casca
  for (let k = 6; k >= 0; k--) {
    const col = k > 3 ? BARK_IN[0] : BARK_IN[4];
    for (let dy = -ry - k; dy <= ry + k; dy++) {
      const w = Math.round((rx + k) * Math.sqrt(Math.max(0, 1 - (dy / (ry + k)) ** 2)));
      rect(g, x - w, y + dy, w * 2 + 1, 1, col);
    }
  }
  g.save();
  g.globalCompositeOperation = "destination-out";
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)));
    g.fillRect(x - w, y + dy, w * 2 + 1, 1);
  }
  g.restore();
}
// galho grosso (piso), com folhinhas e lanterna pendurada
function branch(g, x0, x1, y, P, r, lights) {
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const th = 10 + Math.round(Math.sin(t * Math.PI) * 3);
    rect(g, x, y, 1, th, x % 11 === 0 ? BARK_IN[1] : BARK_IN[4]);
    rect(g, x, y, 1, 2, "#8a5a2e");
    rect(g, x, y + th - 2, 1, 2, BARK_IN[0]);
  }
  // pontas arredondadas
  disc(g, x0, y + 5, 6, BARK_IN[3]);
  disc(g, x1, y + 5, 6, BARK_IN[3]);
  // folhinhas penduradas
  for (let x = x0 + 8; x < x1 - 8; x += 10 + Math.floor(r() * 12)) {
    disc(g, x, y + 13, 3, P.leaf[1]);
    if (r() < 0.5) disc(g, x + 3, y + 16, 2, P.leaf[2]);
  }
  // lanterna embaixo do galho
  for (let x = x0 + 40; x < x1 - 30; x += 140) {
    rect(g, x, y + 12, 1, 10, "#1f2937");
    rect(g, x - 3, y + 22, 7, 8, "#1f2937");
    rect(g, x - 2, y + 23, 5, 6, "#fde68a");
    lights.push({ x, y: y + 26, r: 2, glow: 30 });
  }
  // grade de corda na beirada (só desenho)
  for (let x = x0 + 4; x < x1 - 4; x += 16) rect(g, x, y - 9, 2, 9, WOOD[1]);
  for (let x = x0 + 4; x < x1 - 4; x++) px(g, x, y - 8 + Math.round(Math.sin(((x - x0) % 16) / 16 * Math.PI) * 2), "#c9a26b");
}
// escada de madeira
function ladder(g, x, yTop, yBot) {
  rect(g, x - 9, yTop - 6, 3, yBot - yTop + 6, WOOD[0]);
  rect(g, x + 7, yTop - 6, 3, yBot - yTop + 6, WOOD[0]);
  for (let y = yTop - 2; y < yBot; y += 8) {
    rect(g, x - 7, y, 15, 2, WOOD[2]);
    px(g, x - 7, y + 2, WOOD[0]);
  }
}
// lojinha do Seu Bartolomeu: cabana redonda de feira, com teto de palha,
// toldo listrado rosa, plaquinha de porquinho e caixotes de verdura
function shopHut(g, x, P, lights) {
  const W2 = 40; // meia largura
  const H = 54;
  const top = GROUND - H;
  // paredes de tábuas (arredondadas em cima)
  for (let y = top; y < GROUND - 4; y++) {
    const dy = y - (top + W2 * 0.6);
    const hw = dy < 0 ? Math.round(Math.sqrt(Math.max(0, W2 * W2 - dy * dy * 2.2))) : W2;
    for (let k = -hw; k <= hw; k++) px(g, x + k, y, (k + 60) % 6 === 0 ? WOOD[0] : (k + 60) % 6 < 3 ? WOOD[2] : WOOD[1]);
  }
  // base de pedras
  rect(g, x - W2 - 2, GROUND - 5, W2 * 2 + 5, 5, "#78716c");
  for (let k = 0; k < W2 * 2 + 4; k += 6) rect(g, x - W2 - 1 + k, GROUND - 4, 4, 2, "#a8a29e");
  // teto de palha em cúpula
  for (let y = 0; y < 26; y++) {
    const hw = Math.round(Math.sqrt(Math.max(0, 1 - ((26 - y) / 26) ** 2)) * (W2 + 8));
    rect(g, x - hw, top - 16 + y, hw * 2 + 1, 1, y % 4 === 0 ? "#b7791f" : y % 4 === 2 ? "#e0b45c" : "#d69e2e");
  }
  for (let k = -W2 - 6; k <= W2 + 6; k += 3) px(g, x + k, top + 10, "#8a5a00");
  // chaminé torta
  rect(g, x + 16, top - 26, 7, 14, "#78716c");
  rect(g, x + 15, top - 28, 9, 3, "#57534e");
  // toldo listrado rosa e branco, com franjinha
  for (let k = -W2 - 4; k <= W2 + 4; k++) {
    const pink = Math.floor((k + 100) / 6) % 2 === 0;
    rect(g, x + k, GROUND - 38, 1, 7, pink ? "#f472b6" : "#fff1f7");
    if ((k + 100) % 6 < 3) px(g, x + k, GROUND - 31, pink ? "#db2777" : "#fbcfe8");
  }
  // porta redonda no meio
  for (let y = GROUND - 28; y < GROUND - 4; y++) {
    const w = y < GROUND - 20 ? Math.round(Math.sqrt(Math.max(0, 8 ** 2 - (GROUND - 20 - y) ** 2))) : 8;
    rect(g, x - w, y, w * 2 + 1, 1, y % 4 ? "#6b3d1a" : "#4e2a10");
  }
  px(g, x + 5, GROUND - 15, "#facc15");
  // janelas redondas acesas
  [-26, 26].forEach((dx) => {
    disc(g, x + dx, GROUND - 22, 6, WOOD[0]);
    disc(g, x + dx, GROUND - 22, 4, "#fde68a");
    rect(g, x + dx - 4, GROUND - 22, 9, 1, WOOD[0]);
    lights.push({ x: x + dx - 3, y: GROUND - 25, w: 7, h: 7, glow: 16 });
  });
  // plaquinha: cara de porquinho + moeda
  rect(g, x - 1, top - 2, 2, 8, "#374151");
  rect(g, x - 14, top + 6, 28, 14, WOOD[1]);
  rect(g, x - 13, top + 7, 26, 12, WOOD[3]);
  disc(g, x - 4, top + 13, 5, "#f9a8d4");
  rect(g, x - 6, top + 13, 5, 3, "#f472b6");
  px(g, x - 5, top + 14, "#9d174d");
  px(g, x - 3, top + 14, "#9d174d");
  px(g, x - 7, top + 11, "#111827");
  px(g, x - 1, top + 11, "#111827");
  disc(g, x + 7, top + 13, 4, "#facc15");
  px(g, x + 7, top + 13, "#fde68a");
  // caixotes de verdura dos lados
  [[-W2 - 16, "#f97316"], [W2 + 4, "#dc2626"]].forEach(([dx, col]) => {
    rect(g, x + dx, GROUND - 10, 14, 10, WOOD[1]);
    rect(g, x + dx, GROUND - 7, 14, 1, WOOD[0]);
    for (let k = 0; k < 4; k++) disc(g, x + dx + 2 + k * 3, GROUND - 11, 2, col);
  });
  disc(g, x - W2 - 6, GROUND - 13, 2, P.leaf[2]);
}

export function buildVillage(season) {
  const P = PAL[season];
  const { c, g } = mk(VILLAGE_W, PAD + VB);
  g.translate(0, PAD);
  const r = rng(808);
  const lights = [];
  // o tronco oco por dentro, com buracos para o céu
  trunkWall(g, r, P);
  knotHole(g, 330, -60, 70, 46);
  knotHole(g, 760, -110, 50, 34);
  knotHole(g, 1210, -50, 80, 50);
  knotHole(g, 1500, 70, 34, 44);
  // chão: raízes e terra
  for (let x = 0; x < VILLAGE_W; x++) {
    rect(g, x, GROUND, 1, VB - GROUND, "#4a2c17");
    rect(g, x, GROUND, 1, 3, P.leaf[0]);
    for (let y = GROUND + 6; y < VB; y += 3) if (r() < 0.07) px(g, x, y, r() < 0.5 ? "#2a170b" : "#6b4223");
  }
  // raízes grossas saindo do chão
  for (let i = 0; i < 10; i++) {
    const x = 40 + i * 160 + r() * 60;
    for (let k = 0; k < 40; k++) rect(g, x + k, GROUND - Math.round(Math.sin((k / 40) * Math.PI) * 7), 1, Math.round(Math.sin((k / 40) * Math.PI) * 7) + 2, BARK_IN[3]);
  }
  cobble(g, 120, VILLAGE_W - 120, r);
  // galhos (pisos) e escadas
  BRANCHES.forEach((B) => branch(g, B.x0, B.x1, B.y, P, r, lights));
  LADDERS.forEach(([x, y0, y1]) => ladder(g, x, y1, y0));
  // casas nos galhos de baixo (esquerda)
  onLevel(g, BRANCH_A, lights, () => {
    house(g, 100, 90, 70, "#9a3412", lights, r, { chimney: true, flowers: true, doorX: 136 });
    house(g, 290, 84, 64, "#7c2d12", lights, r, { flowers: true });
    shopHut(g, SHOP_DOOR.x, P, lights);
  });
  // galho de cima (meio)
  onLevel(g, BRANCH_C, lights, () => {
    house(g, 610, 80, 56, "#1e40af", lights, r, { flowers: true, doorX: 641 });
    house(g, 760, 96, 60, "#854d0e", lights, r, { chimney: true });
  });
  // galhos de baixo (direita): a taverna
  onLevel(g, BRANCH_A, lights, () => {
    house(g, 1030, 120, 76, "#7f1d1d", lights, r, { chimney: true, flowers: true, doorX: 1081 });
    rect(g, 1150, GROUND - 60, 2, 14, "#374151");
    rect(g, 1140, GROUND - 48, 24, 16, WOOD[1]);
    rect(g, 1145, GROUND - 45, 9, 10, "#facc15");
    rect(g, 1154, GROUND - 43, 3, 5, "#facc15");
    house(g, 1190, 96, 64, "#854d0e", lights, r, {});
  });
  // no chão: poço, feira e ferraria
  well(g, 760);
  stall(g, 880, P);
  forgeHouse(g, FORGE_X, P, lights);
  [140, 420, 700, 1180, 1480].forEach((x) => torchPost(g, x, lights));
  bunting(g, 600, 900, GROUND - 92, r);
  bushRow(g, 300, P, r);
  bushRow(g, 1450, P, r);
  // cogumelos que brilham
  for (let i = 0; i < 18; i++) {
    const x = 30 + r() * (VILLAGE_W - 60);
    rect(g, x, GROUND - 4, 1, 4, "#e5e7eb");
    rect(g, x - 2, GROUND - 6, 5, 2, "#38bdf8");
    lights.push({ x, y: GROUND - 5, r: 1, glow: 10 });
  }
  // saída para casa: um arco de luz no fim do tronco
  const ex = VILLAGE_W - 60;
  g.save();
  g.globalCompositeOperation = "destination-out";
  for (let y = GROUND - 56; y < GROUND; y++) {
    const w = y < GROUND - 36 ? Math.round(Math.sqrt(Math.max(0, 22 ** 2 - (GROUND - 36 - y) ** 2))) : 22;
    g.fillRect(ex - w, y, w * 2 + 1, 1);
  }
  g.restore();
  for (let y = GROUND - 60; y < GROUND; y++) {
    const w = y < GROUND - 36 ? Math.round(Math.sqrt(Math.max(0, 26 ** 2 - (GROUND - 36 - y) ** 2))) : 26;
    px(g, ex - w, y, BARK_IN[0]);
    px(g, ex + w, y, BARK_IN[0]);
  }
  // placa "→ casa"
  const sx = VILLAGE_W - 110;
  rect(g, sx, GROUND - 26, 3, 26, WOOD[0]);
  rect(g, sx - 10, GROUND - 34, 26, 10, WOOD[2]);
  for (let k = 0; k < 4; k++) px(g, sx + 16 + k, GROUND - 30 + (k > 1 ? 3 - k : k) - 1, WOOD[2]);
  disc(g, sx + 2, GROUND - 30, 3, "#166534");
  if (P.snow) for (let x = 0; x < VILLAGE_W; x += 2) px(g, x, GROUND, "#ffffff");
  return { c, lights };
}

// ferraria: base de pedra, parte de cima de tábuas, chaminé grande e a forja acesa na janela
function forgeHouse(g, x, P, lights) {
  const L = x - 52;
  const R = x + 52;
  const H = 70;
  // base de pedra
  for (let y = GROUND - 30; y < GROUND; y++) {
    for (let xx = L; xx <= R; xx++) {
      const row = Math.floor((GROUND - y) / 6);
      const off = row % 2 ? 4 : 0;
      const mortar = (GROUND - y) % 6 === 0 || (xx + off) % 12 === 0;
      px(g, xx, y, mortar ? "#4b5563" : (xx + row) % 5 === 0 ? "#9ca3af" : "#6b7280");
    }
  }
  // parede de tábuas em cima
  for (let xx = L; xx <= R; xx++) rect(g, xx, GROUND - H, 1, H - 30, (xx - L) % 8 === 0 ? WOOD[0] : (xx - L) % 8 < 3 ? WOOD[2] : WOOD[1]);
  rect(g, L - 2, GROUND - H, R - L + 5, 3, "#3d2412");
  rect(g, L - 2, GROUND - 31, R - L + 5, 2, "#3d2412");
  // telhado escuro de ardósia
  for (let k = 0; k < 30; k++) {
    const half = 60 - Math.round(k * 1.9);
    rect(g, x - half, GROUND - H - k, half * 2, 1, k % 4 === 0 ? "#1f2937" : "#374151");
  }
  if (P.snow) for (let k = 0; k < 30; k++) rect(g, x - (60 - Math.round(k * 1.9)), GROUND - H - k - 1, 3, 1, "#f4f9fc");
  // chaminé de pedra
  rect(g, x + 22, GROUND - H - 44, 16, 34, "#6b7280");
  for (let y = GROUND - H - 44; y < GROUND - H - 10; y += 5) rect(g, x + 22, y, 16, 1, "#4b5563");
  rect(g, x + 20, GROUND - H - 47, 20, 4, "#4b5563");
  // janela da forja (fogo)
  rect(g, x - 40, GROUND - 26, 22, 16, "#1f2937");
  rect(g, x - 38, GROUND - 24, 18, 12, "#f97316");
  rect(g, x - 36, GROUND - 20, 14, 6, "#fbbf24");
  rect(g, x - 33, GROUND - 17, 8, 3, "#fef08a");
  lights.push({ x: x - 38, y: GROUND - 24, w: 18, h: 12, glow: 30 });
  // porta
  const dx = x + 14;
  rect(g, dx - 10, GROUND - 28, 21, 28, "#1f2937");
  rect(g, dx - 9, GROUND - 27, 19, 27, WOOD[1]);
  for (let k = 0; k < 4; k++) rect(g, dx - 9 + k * 5, GROUND - 27, 1, 27, WOOD[0]);
  rect(g, dx - 9, GROUND - 20, 19, 2, "#4b5563");
  rect(g, dx - 9, GROUND - 9, 19, 2, "#4b5563");
  px(g, dx + 6, GROUND - 14, "#facc15");
  // placa: martelo e bigorna
  rect(g, x - 14, GROUND - 58, 30, 14, WOOD[2]);
  rect(g, x - 14, GROUND - 58, 30, 1, WOOD[3]);
  rect(g, x - 8, GROUND - 50, 16, 3, "#374151");
  rect(g, x - 4, GROUND - 47, 8, 2, "#374151");
  rect(g, x - 6, GROUND - 45, 12, 1, "#374151");
  rect(g, x + 4, GROUND - 56, 2, 6, WOOD[0]);
  rect(g, x + 1, GROUND - 57, 8, 3, "#9ca3af");
  // bigorna e barril de água do lado de fora
  rect(g, R + 6, GROUND - 10, 16, 4, "#374151");
  rect(g, R + 10, GROUND - 6, 8, 6, "#1f2937");
  rect(g, R + 2, GROUND - 10, 4, 2, "#374151");
  rect(g, L - 16, GROUND - 14, 12, 14, WOOD[1]);
  rect(g, L - 16, GROUND - 11, 12, 1, "#4b5563");
  rect(g, L - 16, GROUND - 5, 12, 1, "#4b5563");
  rect(g, L - 15, GROUND - 14, 10, 2, "#38bdf8");
}

export function villageSolid() {
  const G = GRID_VILLAGE;
  const grid = new Uint8Array(G.cols * G.rows);
  const row = (y) => Math.floor((y + G.oy) / TILE);
  for (let r = row(GROUND); r < G.rows; r++) for (let c = 0; c < G.cols; c++) grid[r * G.cols + c] = 1;
  // os galhos são piso
  BRANCHES.forEach((B) => {
    for (let r = row(B.y); r < row(B.y + 8); r++) for (let c = Math.floor(B.x0 / TILE); c <= Math.floor(B.x1 / TILE); c++) grid[r * G.cols + c] = 1;
  });
  return grid;
}

/* ---------------- dentro da lojinha ---------------- */
export function buildShop(season) {
  const P = PAL[season];
  const { c, g } = mk(IN_W, VB);
  const r = rng(909);
  const lights = [];
  rect(g, 0, 0, IN_W, VB, "#3d2412");
  for (let y = 40; y < FLOOR1; y++) {
    const inset = y < 90 ? Math.round(((90 - y) / 50) ** 2 * 140) : 0;
    for (let x = 22 + inset; x < IN_W - 22 - inset; x++) {
      const ring = Math.round(Math.hypot((x - 220) * 0.8, (y - 130) * 1.1)) % 14 === 0;
      px(g, x, y, ring ? "#c99258" : (x - 22) % 26 === 0 ? "#a56c3b" : "#b67a45");
    }
  }
  rect(g, 0, FLOOR1, IN_W, VB - FLOOR1, WOOD[1]);
  rect(g, 0, FLOOR1, IN_W, 1, WOOD[3]);
  for (let x = 6; x < IN_W; x += 18) rect(g, x, FLOOR1 + 1, 1, VB - FLOOR1, WOOD[0]);
  // porta de saída
  for (let y = FLOOR1 - 46; y < FLOOR1; y++) {
    const ar = y < FLOOR1 - 31 ? Math.round(Math.sqrt(Math.max(0, 15 ** 2 - (FLOOR1 - 31 - y) ** 2))) : 15;
    rect(g, 50 - ar, y, ar * 2 + 1, 1, y % 6 ? WOOD[2] : WOOD[1]);
  }
  px(g, 59, FLOOR1 - 22, "#facc15");
  // prateleiras atrás do balcão com potes, sacos de semente e verduras
  for (let s = 0; s < 3; s++) {
    const y = 96 + s * 30;
    rect(g, 196, y, 200, 3, WOOD[0]);
    for (let x = 202; x < 390; x += 13) {
      const kind = Math.floor(r() * 4);
      if (kind === 0) {
        rect(g, x, y - 12, 9, 12, "#d6c7a1");
        rect(g, x + 1, y - 14, 7, 2, "#a8825a");
        disc(g, x + 4, y - 6, 2, ["#f97316", "#dc2626", "#eab308", "#16a34a"][Math.floor(r() * 4)]);
      } else if (kind === 1) {
        rect(g, x, y - 11, 9, 11, "#9ca3af");
        rect(g, x + 1, y - 10, 7, 8, ["#fca5a5", "#fde68a", "#bbf7d0"][Math.floor(r() * 3)]);
        rect(g, x + 2, y - 13, 5, 2, "#6b7280");
      } else if (kind === 2) {
        for (let k = 0; k < 3; k++) disc(g, x + 2 + k * 3, y - 3, 2, ["#f97316", "#dc2626", "#be185d"][Math.floor(r() * 3)]);
      } else {
        rect(g, x + 2, y - 14, 4, 14, "#eab308");
        rect(g, x + 1, y - 16, 6, 3, "#fde68a");
      }
    }
  }
  // cestos no chão
  [[300, "#f97316"], [338, "#dc2626"], [376, "#eab308"]].forEach(([x, col]) => {
    rect(g, x, FLOOR1 - 14, 26, 14, "#a16207");
    for (let k = 0; k < 26; k += 4) rect(g, x + k, FLOOR1 - 14, 2, 14, "#854d0e");
    for (let k = 0; k < 6; k++) disc(g, x + 3 + k * 4, FLOOR1 - 15, 2, col);
  });
  // estandarte com moeda
  rect(g, 120, 60, 30, 2, WOOD[0]);
  rect(g, 123, 62, 24, 30, "#166534");
  for (let k = 0; k < 6; k++) rect(g, 123 + k * 2, 92 + k, 24 - k * 4, 1, "#166534");
  disc(g, 135, 76, 7, "#facc15");
  disc(g, 135, 76, 5, "#eab308");
  // lustre de velas
  rect(g, 260, 40, 1, 20, "#374151");
  rect(g, 248, 60, 25, 2, "#374151");
  [-11, 0, 11].forEach((dx) => {
    rect(g, 260 + dx - 1, 55, 3, 5, "#f5e6c8");
    px(g, 260 + dx, 54, "#fde047");
    lights.push({ x: 260 + dx, y: 54, r: 1, glow: 34 });
  });
  void P;
  return { c, lights };
}
// balcão (desenhado por cima do vendedor)
export function buildShopFront() {
  const { c, g } = mk(IN_W, VB);
  const x = 176;
  rect(g, x, FLOOR1 - 28, 150, 28, WOOD[1]);
  rect(g, x - 3, FLOOR1 - 31, 156, 4, WOOD[2]);
  rect(g, x - 3, FLOOR1 - 31, 156, 1, WOOD[3]);
  for (let k = 8; k < 150; k += 24) rect(g, x + k, FLOOR1 - 26, 16, 20, WOOD[0]);
  for (let k = 8; k < 150; k += 24) rect(g, x + k + 1, FLOOR1 - 25, 14, 18, "#7a4a22");
  // balança e moedas no balcão
  rect(g, x + 100, FLOOR1 - 44, 2, 13, "#9ca3af");
  rect(g, x + 90, FLOOR1 - 44, 22, 2, "#9ca3af");
  rect(g, x + 88, FLOOR1 - 40, 7, 2, "#d4a017");
  rect(g, x + 107, FLOOR1 - 38, 7, 2, "#d4a017");
  [0, 3, 6].forEach((k) => rect(g, x + 30 + k, FLOOR1 - 33 - (k % 2), 3, 2, "#facc15"));
  return c;
}
export function shopSolid() {
  const G = GRID_SHOP;
  const grid = new Uint8Array(G.cols * G.rows);
  for (let r = Math.floor(FLOOR1 / TILE); r < G.rows; r++) for (let c = 0; c < G.cols; c++) grid[r * G.cols + c] = 1;
  for (let r = 0; r < G.rows; r++) {
    for (let c = 0; c < 6; c++) grid[r * G.cols + c] = 1;
    for (let c = 44; c < G.cols; c++) grid[r * G.cols + c] = 1;
  }
  return grid;
}

/* ---------------- dentro da ferraria ---------------- */
export function buildForge(season) {
  const { c, g } = mk(IN_W, VB);
  const r = rng(707);
  const lights = [];
  rect(g, 0, 0, IN_W, VB, "#1f2937");
  // paredes de pedra
  for (let y = 40; y < FLOOR1; y++) {
    for (let x = 22; x < IN_W - 22; x++) {
      const row = Math.floor(y / 8);
      const off = row % 2 ? 6 : 0;
      const mortar = y % 8 === 0 || (x + off) % 16 === 0;
      px(g, x, y, mortar ? "#374151" : (x * 7 + row * 13) % 11 === 0 ? "#6b7280" : "#4b5563");
    }
  }
  // vigas do teto
  for (let x = 30; x < IN_W - 30; x += 60) rect(g, x, 40, 6, FLOOR1 - 40, "#3d2412");
  rect(g, 22, 40, IN_W - 44, 6, "#3d2412");
  // chão de tábuas
  rect(g, 0, FLOOR1, IN_W, VB - FLOOR1, WOOD[0]);
  rect(g, 0, FLOOR1, IN_W, 1, WOOD[2]);
  for (let x = 6; x < IN_W; x += 18) rect(g, x, FLOOR1 + 1, 1, VB - FLOOR1, "#3d2412");
  // porta de saída
  for (let y = FLOOR1 - 46; y < FLOOR1; y++) {
    const ar = y < FLOOR1 - 31 ? Math.round(Math.sqrt(Math.max(0, 15 ** 2 - (FLOOR1 - 31 - y) ** 2))) : 15;
    rect(g, 50 - ar, y, ar * 2 + 1, 1, y % 6 ? WOOD[2] : WOOD[1]);
  }
  px(g, 59, FLOOR1 - 22, "#facc15");
  // a forja (fogo aceso) no fundo
  const fx = 320;
  rect(g, fx - 40, FLOOR1 - 70, 80, 70, "#6b7280");
  for (let y = FLOOR1 - 70; y < FLOOR1; y += 6) rect(g, fx - 40, y, 80, 1, "#4b5563");
  rect(g, fx - 26, FLOOR1 - 40, 52, 30, "#111827");
  rect(g, fx - 22, FLOOR1 - 24, 44, 14, "#f97316");
  rect(g, fx - 18, FLOOR1 - 20, 36, 8, "#fbbf24");
  for (let k = 0; k < 10; k++) rect(g, fx - 20 + r() * 38, FLOOR1 - 16 - r() * 6, 2, 2, "#fef08a");
  rect(g, fx - 12, FLOOR1 - 150, 24, 80, "#4b5563");
  lights.push({ x: fx - 22, y: FLOOR1 - 24, w: 44, h: 14, glow: 60 });
  // ferramentas penduradas: picaretas, machados, martelos e espadas
  rect(g, 120, 70, 120, 3, WOOD[0]);
  [[130, "pick"], [152, "axe"], [174, "ham"], [196, "pick"], [218, "sword"]].forEach(([x, kind]) => {
    rect(g, x, 73, 2, 30, WOOD[2]);
    if (kind === "pick") rect(g, x - 7, 73, 16, 3, "#cbd5e1");
    if (kind === "axe") rect(g, x + 2, 74, 6, 8, "#cbd5e1");
    if (kind === "ham") rect(g, x - 4, 73, 10, 6, "#6b7280");
    if (kind === "sword") {
      rect(g, x, 60, 2, 26, "#e5e7eb");
      rect(g, x - 4, 86, 10, 2, "#facc15");
    }
  });
  // barris de minério
  [[90, "#ea580c"], [116, "#e2e8f0"], [142, "#111827"]].forEach(([x, col]) => {
    rect(g, x, FLOOR1 - 18, 20, 18, WOOD[1]);
    rect(g, x, FLOOR1 - 14, 20, 1, "#374151");
    rect(g, x, FLOOR1 - 6, 20, 1, "#374151");
    for (let k = 0; k < 5; k++) disc(g, x + 3 + k * 3.5, FLOOR1 - 19, 2, col);
  });
  // tocha
  rect(g, 250, 96, 3, 12, WOOD[0]);
  rect(g, 249, 90, 5, 6, "#f59e0b");
  lights.push({ x: 251, y: 92, r: 2, glow: 36 });
  void season;
  return { c, lights };
}
// balcão da ferraria (por cima do José): bancada com bigorna e martelo
export function buildForgeFront() {
  const { c, g } = mk(IN_W, VB);
  const x = 176;
  rect(g, x, FLOOR1 - 28, 150, 28, "#4b5563");
  for (let y = FLOOR1 - 28; y < FLOOR1; y += 7) rect(g, x, y, 150, 1, "#374151");
  rect(g, x - 3, FLOOR1 - 31, 156, 4, WOOD[1]);
  rect(g, x - 3, FLOOR1 - 31, 156, 1, WOOD[3]);
  // bigorna
  rect(g, x + 92, FLOOR1 - 40, 26, 5, "#374151");
  rect(g, x + 86, FLOOR1 - 40, 8, 3, "#374151");
  rect(g, x + 98, FLOOR1 - 35, 12, 4, "#1f2937");
  rect(g, x + 92, FLOOR1 - 41, 26, 1, "#6b7280");
  // martelo
  rect(g, x + 40, FLOOR1 - 34, 18, 2, WOOD[2]);
  rect(g, x + 56, FLOOR1 - 37, 5, 7, "#6b7280");
  return c;
}

/* ---------------- moradores ---------------- */
const npcHero = (cls, look) => ({ cls, looks2d: { [cls]: look }, stats: {}, customs: [] });
export const NPCS = [
  {
    id: "fuba",
    name: "Velho Fubá",
    hero: npcHero("archer", { hat: null, headgear: false, item: false, hair: "#d1d5db", hairStyle: "careca", beard: "curta", outfit: "#65a30d", outfit2: "#3f6212", shirt: "#fef3c7", pants: "#713f12" }),
    x0: 90,
    x1: 280,
    speed: 18,
    lines: ["Plante na chuva que a terra agradece!", "Batata-doce é paciente, mas vale a pena.", "No meu tempo o trigo era desse tamanho!"]
  },
  {
    id: "velara",
    name: "Velara",
    hero: npcHero("elf", { hair: "#fef3c7", outfit: "#0f766e", outfit2: "#134e4a" }),
    x0: 300,
    x1: 480,
    speed: 22,
    lines: ["As árvores daqui cantam à noite, sabia?", "Que bom te ver pela vila!", "Dizem que o sapo do seu lago é mágico."]
  },
  {
    id: "nilson",
    name: "Mestre Nilson",
    hero: npcHero("wizard", { outfit: "#1e3a8a", outfit2: "#172554", trim: "#93c5fd", hair: "#9ca3af" }),
    x0: 700,
    x1: 820,
    speed: 12,
    lines: ["Um bom hábito vale mais que mil feitiços.", "O poço guarda segredos... e água, claro.", "Hmm, cheiro de chuva no ar."]
  },
  {
    id: "elina",
    name: "Elina",
    hero: npcHero("archer", { hair: "#7c2d12", hairStyle: "rabo", outfit: "#7f1d1d", outfit2: "#450a0a", blush: true, eyes: "cilios", mouth: "leve" }),
    x0: 830,
    x1: 960,
    speed: 26,
    lines: ["Os tomates da feira acabaram cedo hoje!", "O Seu Bartolomeu paga bem por arroz.", "Vou treinar minha mira no bosque."]
  },
  {
    id: "thalion",
    name: "Thalion",
    hero: npcHero("elf", { hair: "#1f2937", hairStyle: "curto", mouth: "leve", eyes: "grande", blush: false, hat: null, headgear: false, outfit: "#4338ca", outfit2: "#312e81" }),
    x0: 980,
    x1: 1130,
    speed: 20,
    lines: ["A taverna tem a melhor sopa de cenoura.", "Já visitou a feira hoje?", "O outono aqui é o mais bonito do reino."]
  },
  {
    id: "bruno",
    name: "Guarda Bruno",
    hero: npcHero("warrior", { outfit: "#334155", trim: "#e5e7eb" }),
    x0: 1200,
    x1: 1480,
    speed: 16,
    lines: ["Tudo em ordem na vila!", "Cuidado com os patos do lago.", "Passe bem, viajante."]
  }
];
// Alberto, o Anfíbio: o Homem Sapo que troca os tickets do Videogame por moedas
export const FROG = {
  id: "alberto",
  name: "Alberto, o Anfíbio",
  hero: npcHero("wizard", {
    skin: "#7cc05a",
    hat: null,
    headgear: false,
    item: false,
    ears: "sapo",
    mouth: "sapo",
    eyes: "pequeno",
    hairStyle: "careca",
    beard: "nenhuma",
    outfit: "#6d28d9",
    outfit2: "#4c1d95",
    shirt: "#fef3c7",
    pants: "#365314",
    shoes: "#3f6212",
    trim: "#facc15",
    blush: false
  }),
  x0: 510,
  x1: 680,
  speed: 10,
  lines: ["Croac! Trouxe tickets do Videogame?", "10 tickets, 1 moeda. Negócio limpo, croac!", "Eu sou Alberto, o Anfíbio. Pulo de alegria com tickets!"]
};
NPCS.push(FROG);
// José, o ferreiro mineiro (humano, um pouco menor)
export const SMITH = {
  id: "jose",
  name: "José",
  x: 260,
  small: true,
  hero: npcHero("archer", {
    hat: "capacete-mineiro",
    headgear: true,
    item: false,
    hair: "#3f2a1a",
    hairStyle: "curto",
    beard: "bigode",
    skin: "#e0a77a",
    outfit: "#78350f",
    outfit2: "#451a03",
    shirt: "#9ca3af",
    pants: "#1e3a8a",
    shoes: "#3f2a1a",
    trim: "#facc15"
  }),
  lines: ["Ô trem bão! Trouxe minério?", "Pedra boa é pedra quebrada, uai.", "Com cobre e moedas eu deixo sua picareta tinindo!"]
};
export const VENDOR = {
  id: "bartolomeu",
  name: "Seu Bartolomeu",
  x: 260,
  hero: npcHero("warrior", {
    skin: "#f6a5b0",
    hat: null,
    headgear: false,
    item: false,
    ears: "porco",
    mouth: "focinho",
    eyes: "pequeno",
    hairStyle: "careca",
    beard: "nenhuma",
    outfit: "#7c4a22",
    outfit2: "#5a3820",
    shirt: "#e8dcc0",
    pants: "#3b2416",
    trim: "#d4a017",
    blush: true
  }),
  lines: ["Oinc! Bem-vindo à lojinha!", "Verdura fresquinha? Eu compro!", "Sementes boas, preço justo. Oinc!"]
};
