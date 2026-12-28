// =========================================================
// NOMES EDITÁVEIS (public/skins/nomes.json)
// Trocou um nome lá: muda no jogo (moradores, plantas, peixes,
// itens e orbes). Apagou a linha: volta o nome original.
// =========================================================
import { NAMES } from 'virtual:orbe-skins';
import { BASKET, WHISTLE, DUNG, CROPS, FISH, FRUITS, HUMUS, POTS, ORBS, TREE_NAMES, nameWoods } from '../modes/arvore/lib/garden.js';
import { BICHOS } from '../modes/arvore/lib/bichos.js';
import { MOBS } from '../modes/arvore/lib/hunt.js';
import { MINER, NPCS, RUBI, VENDOR, VILLAGE_SPOTS } from '../modes/arvore/components/villageWorld.js';

const N = NAMES && typeof NAMES === 'object' ? NAMES : {};
const pick = (group, id) => {
  const v = N[group] && N[group][id];
  return typeof v === 'string' && v.trim() ? v.trim() : null;
};

/** Nome de um item fixo (regador, vara de pesca, anel...). */
export const itemName = (id, fallback) => pick('itens', id) || fallback;

// aplica uma vez, quando o jogo carrega
Object.values(CROPS).forEach((c) => (c.name = pick('plantas', c.id) || c.name));
Object.values(FISH).forEach((f) => (f.name = pick('peixes', f.id) || f.name));
Object.values(BICHOS).forEach((b) => (b.name = pick('bichos', b.id) || b.name));
Object.values(ORBS).forEach((o) => (o.name = (o.ready && pick('orbes', o.id)) || o.name));
// árvores: o nome novo também vale para a madeira e a muda dela
Object.keys(TREE_NAMES).forEach((id) => {
  const v = pick('arvores', id);
  if (!v) return;
  TREE_NAMES[id] = v;
  nameWoods(id);
});
Object.values(POTS).forEach((p) => (p.name = pick('itens', p.id) || p.name));
[DUNG, BASKET, WHISTLE].forEach((q) => (q.name = pick('itens', q.id) || q.name));
Object.entries(MOBS).forEach(([id, m]) => (m.name = pick('cacada', id) || m.name));
HUMUS.name = pick('itens', HUMUS.id) || HUMUS.name;
Object.values(FRUITS).forEach((f) => (f.name = pick('itens', f.id) || f.name));
[...NPCS, MINER, RUBI].forEach((n) => (n.name = pick('moradores', n.id) || n.name));
{
  const v = pick('moradores', VENDOR.id);
  if (v) {
    VENDOR.name = v;
    const spot = VILLAGE_SPOTS.find((s) => s.id === 'vendor');
    if (spot) spot.label = `Falar com ${v}`;
  }
}
