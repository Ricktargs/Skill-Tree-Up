/* =========================================================
   LOJINHA DO SEU BARTOLOMEU: por dentro e quem atende
   O desenho de dentro fica em shops.js e o de fora em bartHouse.js.
========================================================= */
import { BOT, FLOOR1, IN_W, TILE, VH } from "./pixelWorld.js";

export const SHOP_BOUNDS = [34, 168];
export const SHOP_SPOTS = [
  { id: "shopexit", where: "shop", x: 50, y: FLOOR1, w: 32, label: "Sair da lojinha", act: "fromShop" },
  { id: "vendor", where: "shop", x: 160, y: FLOOR1, w: 30, label: "Falar com o Seu Bartolomeu", act: "trade" }
];
export const GRID_SHOP = { cols: IN_W / TILE, rows: (VH + BOT) / TILE, oy: 0 };

// o desenho das lojas por dentro fica em shops.js
export { buildShop, buildShopFront } from "./shops.js";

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

/* ---------------- quem atende ---------------- */
const npcHero = (cls, look) => ({ cls, looks2d: { [cls]: look }, stats: {}, customs: [] });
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
