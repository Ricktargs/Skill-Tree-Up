/*
 * Poções e bombas que o jogador já tinha: o alquimista e o caldeirão saíram do jogo, mas elas ainda servem e dá para vender.
 * Só os dados e as contas; beber e vender ficam em garden.js.
 */
const MIN = 60000;
// quanto dura cada frasco, pelas estrelas dele
export const STAR_MS = { 1: 3 * MIN, 2: 6 * MIN, 3: 10 * MIN };
export const POTION_MS = STAR_MS[3];
export const POTION_MAX = 30 * MIN; // bebendo várias seguidas, soma até aqui

export const POTIONS = {
  velocidade: { id: "velocidade", name: "Poção de velocidade", icon: "🧪", price: 80, note: "anda e nada 40% mais rápido", color: "#22b8f0" },
  salto: { id: "salto", name: "Poção de salto", icon: "🧪", price: 80, note: "pula bem mais alto", color: "#4cc22c" },
  sorte: { id: "sorte", name: "Poção de sorte", icon: "🧪", price: 100, note: "mais itens em dobro e peixes raros", color: "#f2b01e" },
  flutuacao: { id: "flutuacao", name: "Poção de flutuação", icon: "🧪", price: 60, note: "segure o pulo no ar para flutuar", color: "#f07bd0" },
  forca: { id: "forca", name: "Poção de força", icon: "🧪", price: 100, note: "20% mais força: menos golpes para cortar árvores", color: "#ee6a1f" },
  // `heal` = age na hora e não tem tempo; a vida chega junto com as batalhas
  regeneracao: { id: "regeneracao", name: "Poção de regeneração", icon: "🧪", price: 120, note: "recupera 30% da vida nas batalhas (em breve)", color: "#e2304c", heal: 0.3 }
};
export const POTION_IDS = Object.keys(POTIONS);
/** Saquinho de bombas. */
export const BOMB_ID = "bomb:saquinho";
export const BOMB = { id: "bomba", name: "Saquinho de bombas", icon: null, note: "jogue longe: só faz barulho e fumaça", color: "#4b5563" };
/** Item da bolsa: `potion:salto` tem 3 estrelas; `potion:salto:1` e `:2`, menos. */
export const potionItem = (id, stars = 3) => `potion:${id}${stars < 3 ? `:${stars}` : ""}`;
/** Só o desenho, sem estrelas. */
export const potionPlain = (id) => `potion:${id}:0`;
export const starsOf = (item) => { const n = +String(item).split(":")[2]; return n === 1 || n === 2 ? n : 3; };
export const POTION_ITEMS = POTION_IDS.flatMap((id) => [3, 2, 1].map((n) => potionItem(id, n)));
/** Vender uma poção na lojinha paga 1/4 do preço (menos que comprar os matos dela), e menos ainda com menos estrelas. */
export const potionSell = (id, stars = 3) => Math.floor((POTIONS[id].price / 4) * (stars / 3));
/** Quanto uma poção de cura recupera, pelas estrelas. */
export const healOf = (id, stars = 3) => (POTIONS[id].heal * stars) / 3;


/** Efeitos que ainda valem agora: { salto: fim em ms }. */
export const activeFx = (fx, now = Date.now()) => Object.fromEntries(POTION_IDS.filter((id) => fx && fx[id] > now && !POTIONS[id].heal).map((id) => [id, Math.min(fx[id], now + POTION_MAX)]));

/** O que as poções bebidas mudam no personagem (`ids` = efeitos ligados). Sem nenhuma, todos são iguais. */
export function perksWith(ids) {
  const on = (id) => ids.includes(id);
  const fast = on("velocidade") ? 1.4 : 1;
  return {
    speed: fast,
    swim: fast,
    jump: on("salto") ? 1.35 : 1,
    leap: on("salto") ? 1.35 : 1, // batida de asas da Fada, que não pula
    wings: 10, // batidas de asa da Fada antes de precisar pousar
    extra: on("sorte") ? 0.2 : 0, // chance de vir 1 item a mais
    fish: on("sorte") ? 1.5 : 1, // peixes raros
    hits: on("forca") ? 0.8 : 1,
    float: on("flutuacao")
  };
}
/** Golpes para cortar algo que pede `n` (nunca menos de 2). */
export const hitsWith = (n, perks) => Math.max(2, Math.round(n * perks.hits));
