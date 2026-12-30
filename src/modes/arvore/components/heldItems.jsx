/* =========================================================
   ITEM NA MÃO DO PERSONAGEM (Santuário)
   Desenho em pixels na grade do personagem (mesma do Hero2D),
   preso na mão direita. A arma da classe é a do próprio desenho.
========================================================= */
import HdImage from "../../../atualizacao2_0/HdImage.jsx";
import { plainId } from "../lib/garden.js";
import { drawItem, hasPixelIcon, iconUrl } from "./pixelIcons.jsx";
import { HAND_SKIN, hasSkin, itemSkinPath, skinUrl } from "../../../shared/skins.js";

// ponto onde a mão segura (a mão direita do desenho fica em c 29–30, r 31–32)
const HAND = { c: 30, r: 32 };

// Mesmo desenho do inventário. `grip` = o quadradinho que fica dentro da mão, `k` = tamanho.
const HOLD = {
  scythe: { art: "scythe", grip: [11, 16], k: 0.8, flip: true },
  rod: { art: "rodBare", grip: [6, 18], k: 0.9 },
  can: { art: "can", grip: [12, 6], k: 0.55, flip: true } // bico para a frente
};
/** Desenho para a pasta _originais (itens/mao-*.png). */
export const drawHandTool = (g, id) => drawItem(g, HOLD[id].art);
export const handToolSize = () => [24, 24];
// `better`: o regador de um nível melhor ("can:3")
function toolArt(id, better) {
  const { art: base, grip, k, flip } = HOLD[id];
  const art = better || base;
  const hand = better ? null : HAND_SKIN[id];
  // imagem da pasta: a da mão, a do inventário ou (sem elas) o desenho
  const own = hand && hasSkin(hand) ? hand : hasSkin(itemSkinPath(better || id)) ? itemSkinPath(better || id) : null;
  const at = { x: HAND.c - grip[0] * k, y: HAND.r - grip[1] * k, width: 24 * k, height: 24 * k, transform: flip ? `translate(${HAND.c * 2} 0) scale(-1 1)` : undefined };
  return (
    <>
      <HdImage href={own ? skinUrl(own) : iconUrl(art)} {...at} />
      {id === "rod" && (!own || own === hand) && <HdImage className="pw-rod-line" href={iconUrl("rodLine")} {...at} />}
    </>
  );
}
/** Ponta da vara (na grade do personagem), para a linha do lago sair dela. */
export const ROD_TIP = { c: HAND.c + (19 - 6) * HOLD.rod.k, r: HAND.r + (3 - 18) * HOLD.rod.k };

export function heldDrawing(h, seedIcon) {
  if (!h || h.id === "empty" || h.id === "hand") return null;
  if (HOLD[h.id]) return toolArt(h.id, h.art);
  const id = h.id === "seed" ? seedIcon.id : plainId(h.art || h.item.id);
  const icon = h.id === "seed" ? seedIcon.icon : h.info.icon;
  const path = itemSkinPath(id);
  // a planta gigante também é grande na mão
  const size = String(id).startsWith("big:") ? 16 : 10;
  const x0 = HAND.c - 2;
  const y0 = HAND.r + 3 - size;
  if (hasSkin(path)) return <HdImage href={skinUrl(path)} x={x0} y={y0} width={size} height={size} />;
  if (hasPixelIcon(id)) return <HdImage href={iconUrl(id)} x={x0} y={y0} width={size} height={size} />;
  return (
    <text x={HAND.c + 2} y={HAND.r + 2} fontSize={8} textAnchor="middle">
      {icon}
    </text>
  );
}
