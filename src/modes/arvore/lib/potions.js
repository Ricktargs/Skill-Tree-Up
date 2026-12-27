/*
 * Poções: o Traceiro vende prontas (3 estrelas) e o caldeirão do porão de casa faz.
 * A receita tem de 3 a 5 coisas diferentes: `items` (plantas picadas na cozinha e essências) e `dyes` (corantes, 1 de cada).
 * Só os dados e as contas; comprar, fazer e beber ficam em garden.js.
 */
const MIN = 60000;
// quanto dura cada frasco, pelas estrelas dele
export const STAR_MS = { 1: 3 * MIN, 2: 6 * MIN, 3: 10 * MIN };
export const POTION_MS = STAR_MS[3];
export const POTION_MAX = 30 * MIN; // bebendo várias seguidas, soma até aqui

export const POTIONS = {
  velocidade: { id: "velocidade", name: "Poção de velocidade", icon: "🧪", price: 80, items: { "prep:capim": 3, "essence:cana": 2 }, dyes: ["ciano"], note: "anda e nada 40% mais rápido", color: "#22b8f0" },
  salto: { id: "salto", name: "Poção de salto", icon: "🧪", price: 80, items: { "prep:pitanga": 3, "prep:cana": 2, "essence:melao": 2 }, dyes: ["verde"], note: "pula bem mais alto", color: "#4cc22c" },
  sorte: { id: "sorte", name: "Poção de sorte", icon: "🧪", price: 100, items: { "prep:samambaia": 3, "essence:trigo": 2, "essence:jabuticaba": 2 }, dyes: ["amarelo", "laranja"], note: "mais itens em dobro, ametistas e peixes raros", color: "#f2b01e" },
  flutuacao: { id: "flutuacao", name: "Poção de flutuação", icon: "🧪", price: 60, items: { "prep:dente-de-leao": 3, "prep:maca": 2, "essence:batatinha": 2 }, dyes: ["rosa", "branco"], note: "segure o pulo no ar para flutuar", color: "#f07bd0" },
  forca: { id: "forca", name: "Poção de força", icon: "🧪", price: 100, items: { "prep:batata": 2, "prep:laranjinha": 2, "essence:jerimum": 2, "essence:pinho-bravo": 1 }, dyes: ["laranja"], note: "20% mais força: menos golpes em minérios e árvores", color: "#ee6a1f" },
  // `heal` = age na hora e não tem tempo; a vida chega junto com as batalhas
  regeneracao: { id: "regeneracao", name: "Poção de regeneração", icon: "🧪", price: 120, items: { "prep:amora": 3, "prep:melancia": 2, "essence:tomate": 2 }, dyes: ["vermelho", "rosa"], note: "recupera 30% da vida nas batalhas (em breve)", color: "#e2304c", heal: 0.3 }
};
export const POTION_IDS = Object.keys(POTIONS);
/** Saquinho de bombas: também sai do caldeirão. No lugar das estrelas, dá certo com 1, 2 ou 3 saquinhos. */
export const BOMB_ID = "bomb:saquinho";
export const BOMB = { id: "bomba", name: "Saquinho de bombas", icon: null, items: { "ore:carvao": 3, "craft:polvora": 2, "craft:papel": 1, "essence:cana": 2 }, dyes: ["preto"], note: "jogue longe: na mina, quebra todos os minérios em volta", color: "#4b5563" };
/** Tudo o que o caldeirão sabe fazer. */
export const RECIPES = { ...POTIONS, bomba: BOMB };
export const RECIPE_IDS = Object.keys(RECIPES);
/** Item da bolsa: `potion:salto` tem 3 estrelas; `potion:salto:1` e `:2`, menos. */
export const potionItem = (id, stars = 3) => `potion:${id}${stars < 3 ? `:${stars}` : ""}`;
/** Só o desenho, sem estrelas: para receitas (as estrelas só se sabe quando fica pronta). */
export const potionPlain = (id) => `potion:${id}:0`;
/** O desenho da receita (a poção sem estrelas ou o saquinho). */
export const recipeItem = (id) => (id === BOMB.id ? BOMB_ID : potionPlain(id));
export const starsOf = (item) => { const n = +String(item).split(":")[2]; return n === 1 || n === 2 ? n : 3; };
export const POTION_ITEMS = POTION_IDS.flatMap((id) => [3, 2, 1].map((n) => potionItem(id, n)));
/** Vender uma poção na lojinha paga 1/4 do preço (menos que comprar os matos dela), e menos ainda com menos estrelas. */
export const potionSell = (id, stars = 3) => Math.floor((POTIONS[id].price / 4) * (stars / 3));
/** Quanto uma poção de cura recupera, pelas estrelas. */
export const healOf = (id, stars = 3) => (POTIONS[id].heal * stars) / 3;

/** Chances no caldeirão com a skill Alquimia no nível `n` (1 a 10): errar, e 1, 2 ou 3 estrelas. No 10 nunca erra. */
export function brewOdds(n) {
  const k = Math.min(1, Math.max(0, (n - 1) / 9));
  const fail = 0.45 * (1 - k);
  const good = 1 - fail;
  return { fail, 1: good * 0.7 * (1 - k), 2: good * (0.25 + 0.05 * k), 3: good * (0.05 + 0.65 * k) };
}
/** Sorteia uma poção: 0 = deu errado; 1, 2 ou 3 = estrelas. */
export function rollBrew(n, rnd = Math.random) {
  const o = brewOdds(n);
  let r = rnd() - o.fail;
  if (r < 0) return 0;
  for (const s of [1, 2]) if ((r -= o[s]) < 0) return s;
  return 3;
}

/** Efeitos que ainda valem agora: { salto: fim em ms }. */
export const activeFx = (fx, now = Date.now()) => Object.fromEntries(POTION_IDS.filter((id) => fx && fx[id] > now && !POTIONS[id].heal).map((id) => [id, Math.min(fx[id], now + POTION_MAX)]));

/** As skills do personagem somadas às poções que ele bebeu (`ids` = efeitos ligados). */
export function withPotions(perks, ids) {
  const on = (id) => ids.includes(id);
  return {
    ...perks,
    speed: perks.speed + (on("velocidade") ? 0.4 : 0),
    swim: perks.swim + (on("velocidade") ? 0.4 : 0),
    jump: perks.jump * (on("salto") ? 1.35 : 1),
    leap: on("salto") ? 1.35 : 1, // batida de asas da Fada, que não pula
    extra: perks.extra + (on("sorte") ? 0.2 : 0),
    gem: perks.gem + (on("sorte") ? 0.05 : 0),
    fish: perks.fish + (on("sorte") ? 0.5 : 0),
    hits: perks.hits * (on("forca") ? 0.8 : 1),
    attack: perks.attack * (on("forca") ? 1.2 : 1),
    float: on("flutuacao")
  };
}
