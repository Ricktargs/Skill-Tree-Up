/* =========================================================
   BICHOS DA ÁGUA que vão para a mochila sem ser peixe:
   caranguejo, siri e mariscos (andam na rede da pesca) e os
   sapos e rãs do lago (item "bicho:<id>").
   weight = chance relativa de aparecer · art = desenho em waterLife.js
========================================================= */
const COLOR = { Comum: "#9ca3af", Incomum: "#22c55e", Rara: "#3b82f6", Épico: "#a855f7" };
const list = (group, icon, rows) => rows.map(([id, art, name, rarity, sell, weight]) => [id, { id, art, name, icon, group, rarity, color: COLOR[rarity], sell, weight }]);
export const BICHOS = Object.fromEntries([
  ...list("casca", "🦀", [
    ["caranguejo", "caranguejo", "Caranguejo", "Comum", 12, 60],
    ["siri", "siri", "Siri-azul", "Incomum", 18, 40]
  ]),
  ...list("marisco", "🐚", [
    ["marisco-creme", "creme", "Marisco creme", "Comum", 8, 24],
    ["marisco-listrada", "listrada", "Marisco listrado", "Comum", 8, 22],
    ["marisco-coral", "coral", "Marisco coral", "Comum", 10, 18],
    ["marisco-manchada", "manchada", "Marisco manchado", "Incomum", 12, 12],
    ["marisco-lilas", "lilas", "Marisco lilás", "Incomum", 14, 10],
    ["marisco-tigrada", "tigrada", "Marisco tigrado", "Incomum", 16, 8],
    ["marisco-azulada", "azulada", "Marisco azulado", "Rara", 24, 4],
    ["marisco-turquesa", "turquesa", "Marisco turquesa", "Rara", 30, 2]
  ]),
  ...list("sapo", "🐸", [
    ["sapo-cururu", "cururu", "Sapo-cururu", "Comum", 8, 30],
    ["ra-manteiga", "manteiga", "Rã-manteiga", "Comum", 10, 26],
    ["ra-pimenta", "pimenta", "Rã-pimenta", "Incomum", 14, 16],
    ["sapo-barriga", "barriga", "Sapinho-de-barriga-vermelha", "Incomum", 20, 12],
    ["sapo-intanha", "intanha", "Sapo-intanha", "Rara", 26, 8],
    ["sapo-garimpeiro", "garimpeiro", "Sapo-garimpeiro", "Épico", 45, 4],
    ["sapo-pingo", "pingo", "Sapinho-pingo-de-ouro", "Épico", 55, 3]
  ])
]);
export const BICHO_IDS = Object.keys(BICHOS);
export const groupOf = (group) => BICHO_IDS.filter((id) => BICHOS[id].group === group);

export function pickBicho(group, rand = Math.random) {
  const ids = groupOf(group);
  let r = rand() * ids.reduce((a, id) => a + BICHOS[id].weight, 0);
  return ids.find((id) => (r -= BICHOS[id].weight) <= 0) || ids[0];
}
