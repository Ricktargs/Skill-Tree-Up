/* =========================================================
   VILA FOLHAVERDE: lojas por dentro e moradores
   O desenho da vila na árvore gigante fica em giantVillage.js e o
   mapa (andares, pontes, caminhos) em villageLayout.js.
========================================================= */
import { BOT, FLOOR1, GROUND, IN_W, TILE, VH } from "./pixelWorld.js";
import { HUT_DOOR } from "./alchemyHouse.js";
import { FORGE_X, RIDE_SPOTS, VILLAGE_W } from "./villageLayout.js";

export const SHOP_BOUNDS = [34, 168];
export const GRID_SHOP = { cols: IN_W / TILE, rows: (VH + BOT) / TILE, oy: 0 };
export const SHOP_DOOR = { x: 432, y: 68 };
export const MAGE_DOOR = { x: 700, y: -560 };
export const MAGE_BOUNDS = [32, 408];
export const MAGE_SPOT = { x: 252, y: FLOOR1 }; // onde o Mestre Nilson fica à noite, ao lado do caldeirão

const home = (id, x, y, label, what) => ({ id, where: "village", x, y, w: 18, label, act: "soon", what });
export const VILLAGE_SPOTS = [
  { id: "home", where: "village", x: VILLAGE_W - 60, y: GROUND, w: 40, label: "Voltar para casa", act: "toHome" },
  { id: "shopdoor", where: "village", x: SHOP_DOOR.x, y: SHOP_DOOR.y, w: 30, label: "Entrar na lojinha", act: "toShop" },
  { id: "forgedoor", where: "village", x: FORGE_X + 14, y: GROUND, w: 30, label: "Entrar na couraria", act: "toForge" },
  ...RIDE_SPOTS,
  home("house1", 176, 68, "Casa do Velho Fubá", "A casa do Velho Fubá"),
  home("house2", 190, -92, "Casa da Velara", "A casa da Velara"),
  home("tavern", 1180, 36, "Taverna do Galho", "A Taverna do Galho"),
  home("tower", 1130, -120, "Observatório da vila", "O observatório da vila"),
  home("house3", 456, -248, "Casa do Thalion", "A casa do Thalion"),
  home("house4", 1050, -276, "Casa da Elina", "A casa da Elina"),
  home("fada1", 772, -244, "Casinha da Florina", "A casinha da Florina"),
  home("fada2", 772, -84, "Casinha da Melissa", "A casinha da Melissa"),
  home("fada3", 772, 60, "Casinha do Zéfiro", "A casinha do Zéfiro"),
  home("watch", 176, -336, "Torre de vigia", "A torre de vigia"),
  { id: "magedoor", where: "village", x: MAGE_DOOR.x, y: MAGE_DOOR.y, w: 24, label: "Entrar na torre do mago", act: "toMage" },
  { id: "shopexit", where: "shop", x: 50, y: FLOOR1, w: 32, label: "Sair da loja", act: "fromShop" },
  { id: "vendor", where: "shop", x: 160, y: FLOOR1, w: 30, label: "Falar com o Seu Bartolomeu", act: "trade" },
  { id: "forgeexit", where: "forge", x: 50, y: FLOOR1, w: 32, label: "Sair da couraria", act: "fromForge" },
  { id: "mageexit", where: "mage", x: 50, y: FLOOR1, w: 32, label: "Sair da torre", act: "fromMage" },
  { id: "cauldron", where: "mage", x: 296, y: FLOOR1, w: 34, label: "Olhar o caldeirão", act: "cauldron" },
  { id: "alchemydoor", where: "village", x: HUT_DOOR.x, y: HUT_DOOR.y, w: 24, label: "Entrar na casa do Traceiro", act: "toAlchemy" },
  { id: "alchemyexit", where: "alchemy", x: 50, y: FLOOR1, w: 32, label: "Sair da casa", act: "fromAlchemy" },
  { id: "alchemist", where: "alchemy", x: 160, y: FLOOR1, w: 30, label: "Falar com o Traceiro", act: "alchemist" },
  { id: "smith", where: "forge", x: 160, y: FLOOR1, w: 30, label: "Falar com o José", act: "smith" }
];

// o desenho das lojas por dentro fica em shops.js
export { buildMage, drawCauldron } from "./mageTower.js";
export { buildShop, buildShopFront } from "./shops.js";
export { buildTannery, buildTanneryFront } from "./leatherShop.js";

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
    x1: 376,
    y: 68,
    speed: 18,
    lines: ["Plante na chuva que a terra agradece!", "A gente rega os vasos da vila todo dia. Pode colher, viu?", "Vaso vazio? De 12 em 12 horas a gente planta de novo!", "Batata-doce é paciente, mas vale a pena.", "No meu tempo o trigo era desse tamanho!"]
  },
  {
    id: "velara",
    name: "Velara",
    hero: npcHero("elf", { hair: "#fef3c7", outfit: "#0f766e", outfit2: "#134e4a" }),
    x0: 300,
    x1: 446,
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
    stay: true, // de plantão na torre da direita
    name: "Elina",
    hero: npcHero("archer", { hair: "#7c2d12", hairStyle: "rabo", outfit: "#7f1d1d", outfit2: "#450a0a", blush: true, eyes: "cilios", mouth: "leve" }),
    x0: 1010,
    x1: 1200,
    y: -120,
    speed: 26,
    lines: ["Os tomates da feira acabaram cedo hoje!", "Reguei as jardineiras agorinha, olha que lindas!", "O Seu Bartolomeu paga bem por batata.", "Eu cuido da torre daqui, e a Joice cuida da de lá!"]
  },
  {
    id: "thalion",
    name: "Thalion",
    hero: npcHero("elf", { hair: "#1f2937", hairStyle: "curto", mouth: "leve", eyes: "grande", blush: false, hat: null, headgear: false, outfit: "#4338ca", outfit2: "#312e81" }),
    x0: 1004,
    x1: 1110,
    y: 36,
    speed: 20,
    lines: ["A taverna tem a melhor sopa de cenoura.", "Já visitou a feira hoje?", "O outono aqui é o mais bonito do reino."]
  },
  {
    id: "bruno",
    stay: true, // de guarda: ronda o chão da vila de ponta a ponta
    name: "Guarda Bruno",
    hero: npcHero("warrior", { outfit: "#334155", trim: "#e5e7eb" }),
    x0: 150,
    x1: 1320,
    speed: 24,
    lines: ["Tudo em ordem na vila!", "Cuidado com os patos do lago.", "Passe bem, viajante."]
  }
];
// Arqueira Joice: ruiva, com a roupa de arqueiro; fica de plantão na torre de vigia
NPCS.push({
  id: "joice",
  stay: true, // não larga o posto
  name: "Arqueira Joice",
  hero: npcHero("archer", { hair: "#d9531e", hairStyle: "longo", eyes: "cilios", mouth: "leve", blush: true }),
  x0: 130,
  x1: 264,
  y: -336,
  speed: 24,
  lines: ["De plantão na torre: daqui de cima eu vejo a vila inteira!", "Meu cabelo é da cor do outono, não é?", "Se aparecer perigo, eu aviso com uma flecha no ar!", "Olho firme, mão leve e respira. Pronto, na mosca!"]
});
// as 3 fadas: moram nas casinhas de cogumelo, nos andares do tronco, e passeiam flutuando;
// metade do tempo voam pela vila toda (npcWalk.js)
NPCS.push(
  {
    id: "florina",
    name: "Florina",
    hero: npcHero("fairy", { hair: "#fb923c", hairStyle: "longo", outfit: "#16a34a", outfit2: "#166534", eye: "#15803d", skin: "#d9f0fb", wings: "#c9f7d2" }),
    x0: 650,
    x1: 800,
    y: -244,
    speed: 22, flies: true,
    lines: ["Psiu! Cuidado para não pisar nas flores!", "Minha casinha era um cogumelo. Bom, ainda é!", "Eu sopro o pólen de flor em flor, e a vila fica colorida."]
  },
  {
    id: "melissa",
    name: "Melissa",
    hero: npcHero("fairy", { hair: "#5b21b6", hairStyle: "rabo", skin: "#c4e2f7", outfit: "#eab308", outfit2: "#a16207", eye: "#92400e", wings: "#fdeaa8" }),
    x0: 660,
    x1: 800,
    y: -84,
    speed: 26, flies: true,
    lines: ["As abelhas me contaram que você vinha!", "Bater asa cansa, viu? Dez batidas e já quero mel.", "De noite as luzinhas da vila parecem estrelas."]
  },
  {
    id: "zefiro",
    name: "Zéfiro",
    hero: npcHero("fairy", { hair: "#e2e8f0", hairStyle: "curto", hat: null, headgear: false, eyes: "grande", mouth: "leve", blush: false, outfit: "#2563eb", outfit2: "#1e3a8a", eye: "#1d4ed8", wings: "#bfe3ff" }),
    x0: 650,
    x1: 800,
    y: 60,
    speed: 24, flies: true,
    lines: ["O vento hoje está ótimo para voar!", "Fada não entra na água: asa molhada não bate.", "Eu levo recado de andar em andar, rapidinho!"]
  }
);
// Alberto, o Anfíbio: o Homem Sapo que troca os tickets do Videogame por moedas
export const FROG = {
  id: "alberto",
  stay: true, // não sai passeando: quem tem tickets precisa achar ele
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
// José, o coureiro mineiro (humano, um pouco menor): costura e aumenta a mochila
export const LEATHER = {
  id: "jose",
  name: "José",
  x: 260,
  small: true,
  hero: npcHero("archer", {
    headgear: false,
    item: false,
    hair: "#3f2a1a",
    hairStyle: "curto",
    beard: "bigode",
    skin: "#e0a77a",
    cut: "couro",
    chest: "alca",
    outfit: "#a5623a",
    outfit2: "#5a2f18",
    shirt: "#efe0bd",
    pants: "#4a3526",
    shoes: "#2f1d11",
    trim: "#f2c14e"
  }),
  lines: ["Ô trem bão! Bora aumentar essa mochila?", "Couro bom é couro bem curtido, uai.", "Com linha encerada, a costura não abre nunca!"]
};
// Tião: anda pela mina e bate a picareta na parede
export const MINER = {
  id: "tiao",
  name: "Tião",
  hero: npcHero("miner", { eye: "#0b0b0d", hair: "#5b3216", beard: "curta", beardMouth: false, skin: "#f3cba8", outfit: "#b45309", outfit2: "#7c2d12", shirt: "#e5e7eb" }),
  speed: 30,
  lines: ["Bate, bate, e a montanha responde!", "Nessa parede ainda tem coisa boa, eu sinto.", "Picareta ruim cansa o braço. A Rubi vende umas de dar gosto!", "De manhã nasce minério novo, pode reparar."]
};
// Rubi: a mineira da lojinha na parede de pedra, perto da saída da mina
export const RUBI = {
  id: "rubi",
  name: "Rubi",
  hero: npcHero("miner", { eye: "#2fb765", skin: "#7b4a2d", hair: "#b91c1c", hairStyle: "longo", beard: "nenhuma", eyes: "cilios", mouth: "leve", blush: true, item: false, outfit: "#7e22ce", outfit2: "#581c87", shirt: "#fef3c7" }),
  lines: ["Pode olhar à vontade! Minério e picareta é comigo.", "Essa de ametista corta pedra feito manteiga!", "Trouxe minério? Eu compro na hora."]
};
// Traceiro, o alquimista: mago de roupa preta que mora na árvore da vila e vende ametistas (alchemyHouse.js)
export const ALCHEMIST = {
  id: "traceiro",
  name: "Traceiro, o Alquimista",
  hero: npcHero("wizard", { item: false, outfit: "#23212b", outfit2: "#121118", trim: "#a855f7", shirt: "#3a3645", pants: "#17161d", shoes: "#0e0d12", hair: "#3b3340", beard: "curta", eye: "#7c2fe0", skin: "#e8bd95" }),
  lines: ["Ametista fresquinha, recém-cristalizada!", "Uma pitada de sálvia, duas de paciência...", "Se explodir, foi de propósito.", "Cada erva daqui tem um segredo. Eu só conto a metade!"]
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
