/* =========================================================
   VILA FOLHAVERDE: lojas por dentro e moradores
   O desenho da vila na árvore gigante fica em giantVillage.js e o
   mapa (andares, pontes, caminhos) em villageLayout.js.
========================================================= */
import { FLOOR1, GROUND, IN_W, TILE } from "./pixelWorld.js";
import { FORGE_X, RIDE_SPOTS, VB, VILLAGE_W } from "./villageLayout.js";

export const SHOP_BOUNDS = [34, 168];
export const GRID_SHOP = { cols: IN_W / TILE, rows: VB / TILE, oy: 0 };
export const SHOP_DOOR = { x: 432, y: 68 };
export const MAGE_DOOR = { x: 700, y: -560 };
export const MAGE_BOUNDS = [32, 408];
export const MAGE_SPOT = { x: 252, y: FLOOR1 }; // onde o Mestre Nilson fica à noite, ao lado do caldeirão

const home = (id, x, y, label, what) => ({ id, where: "village", x, y, w: 18, label, act: "soon", what });
export const VILLAGE_SPOTS = [
  { id: "home", where: "village", x: VILLAGE_W - 60, y: GROUND, w: 40, label: "Voltar para casa", act: "toHome" },
  { id: "shopdoor", where: "village", x: SHOP_DOOR.x, y: SHOP_DOOR.y, w: 30, label: "Entrar na lojinha", act: "toShop" },
  { id: "forgedoor", where: "village", x: FORGE_X + 14, y: GROUND, w: 30, label: "Entrar na ferraria", act: "toForge" },
  ...RIDE_SPOTS,
  home("house1", 176, 68, "Casa do Velho Fubá", "A casa do Velho Fubá"),
  home("house2", 190, -92, "Casa da Velara", "A casa da Velara"),
  home("tavern", 1180, 36, "Taverna do Galho", "A Taverna do Galho"),
  home("tower", 1130, -120, "Observatório da vila", "O observatório da vila"),
  home("house3", 456, -248, "Casa do Thalion", "A casa do Thalion"),
  home("house4", 1050, -276, "Casa da Elina", "A casa da Elina"),
  home("watch", 176, -336, "Torre de vigia", "A torre de vigia"),
  { id: "magedoor", where: "village", x: MAGE_DOOR.x, y: MAGE_DOOR.y, w: 24, label: "Entrar na torre do mago", act: "toMage" },
  { id: "shopexit", where: "shop", x: 50, y: FLOOR1, w: 32, label: "Sair da loja", act: "fromShop" },
  { id: "vendor", where: "shop", x: 160, y: FLOOR1, w: 30, label: "Falar com o Seu Bartolomeu", act: "trade" },
  { id: "forgeexit", where: "forge", x: 50, y: FLOOR1, w: 32, label: "Sair da ferraria", act: "fromForge" },
  { id: "mageexit", where: "mage", x: 50, y: FLOOR1, w: 32, label: "Sair da torre", act: "fromMage" },
  { id: "cauldron", where: "mage", x: 296, y: FLOOR1, w: 34, label: "Olhar o caldeirão", act: "cauldron" },
  { id: "smith", where: "forge", x: 160, y: FLOOR1, w: 30, label: "Falar com o José", act: "smith" }
];

// o desenho das lojas por dentro fica em shops.js
export { buildMage, drawCauldron } from "./mageTower.js";
export { buildForge, buildForgeFront, buildShop, buildShopFront } from "./shops.js";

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

/** Torre do mago: só o chão e as paredes, dá para andar de ponta a ponta. */
export function mageSolid() {
  const G = GRID_SHOP;
  const grid = new Uint8Array(G.cols * G.rows);
  const floor = Math.floor(FLOOR1 / TILE);
  for (let r = 0; r < G.rows; r++) for (let c = 0; c < G.cols; c++) if (r >= floor || c < 6 || c >= G.cols - 6) grid[r * G.cols + c] = 1;
  return grid;
}

/* ---------------- moradores ---------------- */
const npcHero = (cls, look) => ({ cls, looks2d: { [cls]: look }, stats: {}, customs: [] });
export const NPCS = [
  {
    id: "fuba",
    name: "Velho Fubá",
    hero: npcHero("archer", { hat: null, headgear: false, item: false, hair: "#d1d5db", hairStyle: "careca", beard: "curta", outfit: "#65a30d", outfit2: "#3f6212", shirt: "#fef3c7", pants: "#713f12" }),
    x0: 212,
    x1: 262,
    y: 68,
    speed: 18,
    lines: ["Plante na chuva que a terra agradece!", "Batata-doce é paciente, mas vale a pena.", "No meu tempo o trigo era desse tamanho!"]
  },
  {
    id: "velara",
    name: "Velara",
    hero: npcHero("elf", { hair: "#fef3c7", outfit: "#0f766e", outfit2: "#134e4a" }),
    x0: 306,
    x1: 356,
    y: -92,
    speed: 22,
    lines: ["As árvores daqui cantam à noite, sabia?", "Que bom te ver pela vila!", "Dizem que o sapo do seu lago é mágico."]
  },
  {
    id: "nilson",
    name: "Mestre Nilson",
    hero: npcHero("wizard", { outfit: "#1e3a8a", outfit2: "#172554", trim: "#93c5fd", hair: "#9ca3af" }),
    x0: 340,
    x1: 1060,
    speed: 18,
    lines: ["Um bom hábito vale mais que mil feitiços.", "O poço guarda segredos... e água, claro.", "Hmm, cheiro de chuva no ar."]
  },
  {
    id: "elina",
    name: "Elina",
    hero: npcHero("archer", { hair: "#7c2d12", hairStyle: "rabo", outfit: "#7f1d1d", outfit2: "#450a0a", blush: true, eyes: "cilios", mouth: "leve" }),
    x0: 1080,
    x1: 1160,
    y: -276,
    speed: 26,
    lines: ["Os tomates da feira acabaram cedo hoje!", "O Seu Bartolomeu paga bem por arroz.", "Vou treinar minha mira no bosque."]
  },
  {
    id: "thalion",
    name: "Thalion",
    hero: npcHero("elf", { hair: "#1f2937", hairStyle: "curto", mouth: "leve", eyes: "grande", blush: false, hat: null, headgear: false, outfit: "#4338ca", outfit2: "#312e81" }),
    x0: 1000,
    x1: 1100,
    y: 36,
    speed: 20,
    lines: ["A taverna tem a melhor sopa de cenoura.", "Já visitou a feira hoje?", "O outono aqui é o mais bonito do reino."]
  },
  {
    id: "bruno",
    name: "Guarda Bruno",
    hero: npcHero("warrior", { outfit: "#334155", trim: "#e5e7eb" }),
    x0: 1210,
    x1: 1320,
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
  x0: 150,
  x1: 300,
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
