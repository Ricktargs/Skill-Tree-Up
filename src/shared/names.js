// =========================================================
// NOMES EDITÁVEIS (public/skins/nomes.json)
// Trocou um nome lá: muda no jogo (moradores, plantas, peixes,
// itens e orbes). Apagou a linha: volta o nome original.
// =========================================================
import { NAMES } from 'virtual:orbe-skins';
import { APPLE, CROPS, FISH, ORBS } from '../modes/arvore/lib/garden.js';
import { NPCS, VENDOR, VILLAGE_SPOTS } from '../modes/arvore/components/villageWorld.js';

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
Object.values(ORBS).forEach((o) => (o.name = (o.ready && pick('orbes', o.id)) || o.name));
APPLE.name = pick('itens', 'maca') || APPLE.name;
NPCS.forEach((n) => (n.name = pick('moradores', n.id) || n.name));
{
  const v = pick('moradores', VENDOR.id);
  if (v) {
    VENDOR.name = v;
    const spot = VILLAGE_SPOTS.find((s) => s.id === 'vendor');
    if (spot) spot.label = `Falar com ${v}`;
  }
}
