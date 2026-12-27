// =========================================================
// DESFAZER A TROCA DE MOEDAS POR DIAMANTE
// Os diamantes ficam no perfil (que o Ctrl+Z global devolve) e as moedas, na horta
// (que fica fora do histórico). Sem isto, desfazer tirava o diamante e não devolvia
// as moedas. Compara o registro de diamantes antes e depois: troca que sumiu devolve
// as moedas; troca que voltou (Ctrl+Y) cobra de novo.
// =========================================================
import { loadGarden, saveGarden } from '../modes/arvore/lib/garden.js';

export const COINS_PER_DIAMOND = 500;

/** Moedas a devolver (positivo) ou a cobrar (negativo). */
export function exchangeCoins(before, after) {
  const ids = (list) => new Set((list || []).map((e) => e.id));
  const [had, has] = [ids(before), ids(after)];
  const sum = (list, other) => (list || []).reduce((a, e) => (e.source === 'exchange' && !other.has(e.id) ? a + (e.amount || 0) : a), 0);
  return (sum(before, has) - sum(after, had)) * COINS_PER_DIAMOND;
}

export function settleExchange(before, after) {
  const diff = exchangeCoins(before, after);
  if (!diff) return;
  const g = loadGarden();
  saveGarden({ ...g, coins: Math.max(0, (g.coins || 0) + diff) });
  window.dispatchEvent(new Event('orbe-garden-changed'));
}
