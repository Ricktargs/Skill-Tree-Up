// Onde dá para pescar: em pé, em qualquer lugar perto da água (margem, trapiche, ponte ou uma parte mais alta).
import { GROUND } from "./pixelWorld.js";

export const REACH = 110; // distância da margem que ainda vale
const HIGH = 100; // altura acima do chão que ainda vale (ponte e varanda)
const EDGE = 130; // em cima da água, mas perto da margem: joga para o meio

export const canFishAt = (p, L) =>
  Boolean(L && p.where === "out" && !p.swim && !p.air && !p.climb && p.x > L.x0 - REACH && p.x < L.x1 + REACH && p.y > GROUND - HIGH && p.y < GROUND + 6);

/** Na beira do chão, com a água ao alcance da mão (encher o regador). */
export const atShore = (p, L) => canFishAt(p, L) && Math.abs(p.y - GROUND) < 6 && p.x > L.x0 - 70 && p.x < L.x1 + 70;

/** Para que lado o anzol vai: da margem, para a água; em cima dela, para onde está olhando. */
export function castDir(p, L) {
  if (L.sea) return p.x > L.x1 - 90 ? -1 : p.face || 1;
  if (p.x < L.x0 + EDGE) return 1;
  if (p.x > L.x1 - EDGE) return -1;
  return p.face || 1;
}
