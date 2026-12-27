// =========================================================
// AMETISTAS DAS SKILLS
// `g.skillGems` (na horta) = quantas ametistas já foram pagas pelas skills.
// settleGems compara com o que os personagens usam: cobra o que falta ou devolve
// o que sobra. Assim desfazer, refazer e excluir um personagem acertam a conta.
// =========================================================
import { loadGarden, saveGarden, spendItem, stockOf, storeItem } from '../modes/arvore/lib/garden.js';
import { investedIn } from './heroSkills.js';

const GEM = 'ore:ametista';
const paidOf = (g) => Math.max(0, Math.floor(+g.skillGems || 0));
const usedBy = (hero) => hero.chars.reduce((a, c) => a + investedIn(c), 0);

/** A horta com a conta acertada (não grava). */
export function settled(g, hero) {
  const diff = usedBy(hero) - paidOf(g);
  if (!diff) return g;
  if (diff < 0) return { ...storeItem(g, GEM, -diff), skillGems: paidOf(g) + diff };
  const n = Math.min(diff, stockOf(g, GEM));
  return { ...spendItem(g, GEM, n), skillGems: paidOf(g) + n };
}
const store = (g) => {
  saveGarden(g);
  window.dispatchEvent(new Event('orbe-garden-changed'));
};
export function settleGems(hero) {
  const g = loadGarden();
  const next = settled(g, hero);
  if (next !== g) store(next);
}
/** Ametistas livres (na bolsa ou no baú), já sem as que as skills ainda devem. */
export const freeGems = (hero) => {
  const g = loadGarden();
  return Math.max(0, stockOf(g, GEM) - Math.max(0, usedBy(hero) - paidOf(g)));
};
