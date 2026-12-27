// =========================================================
// PLANTAS DA VILA: os vasos dos moradores e as árvores do chão.
// (x, y) = o chão, no meio. Os andares estão em villageLayout.js.
// As regras (regar, plantar de novo) ficam em garden.js.
// =========================================================
const F = 196; // chão da vila
export const TOWN_POTS = [
  ["pote", 240, 68], ["pote", 357, 68],
  ["jardineira", 718, 60],
  ["jardineira", 950, 36, 1040], ["pote", 1092, 36], // a jardineira saiu da porta do Traceiro: o 4º número guarda o nome antigo dela
  ["jardineira", 322, -92], ["pote", 428, -92],
  ["jardineira", 720, -84],
  ["jardineira", 1040, -120],
  ["pote", 406, -248], ["pote", 720, -244],
  ["pote", 962, -276], ["jardineira", 1136, -276],
  ["pote", 236, -336], ["pote", 660, -420],
  ["pote", 440, F], ["pote", 985, F]
].map(([kind, x, y, was = x]) => ({ id: `vila:${was}:${y}`, kind, where: "village", town: true, x, y }));

/** Árvores plantadas no chão da vila: dão fruta ou flor como as do caminho. */
export const TOWN_TREES = [[200, "mangueira"], [392, "ipe"], [1262, "jabuticabeira"]].map(([x, type]) => ({ id: `vila:${x}`, x, type }));
