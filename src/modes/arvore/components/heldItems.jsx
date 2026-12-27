/* =========================================================
   ITEM NA MÃO DO PERSONAGEM (Santuário)
   Desenho em pixels na grade do personagem (mesma do Hero2D),
   preso na mão direita. A arma da classe é a do próprio desenho.
========================================================= */
import { plainId } from "../lib/garden.js";
import { drawItem, hasPixelIcon, iconUrl } from "./pixelIcons.jsx";
import { HAND_SKIN, hasSkin, itemSkinPath, skinUrl } from "../../../shared/skins.js";

// ponto onde a mão segura (a mão direita do desenho fica em c 29–30, r 31–32)
const HAND = { c: 30, r: 32 };

// Mesmo desenho do inventário. `grip` = o quadradinho que fica dentro da mão, `k` = tamanho.
const HOLD = {
  pick: { art: "pick", grip: [7, 18], k: 0.8 },
  axe: { art: "axe", grip: [7, 18], k: 0.8 },
  scythe: { art: "scythe", grip: [11, 16], k: 0.8, flip: true },
  rod: { art: "rodBare", grip: [6, 18], k: 0.9 },
  can: { art: "can", grip: [12, 6], k: 0.55, flip: true } // bico para a frente
};
/** Desenho para a pasta _originais (itens/mao-*.png). */
export const drawHandTool = (g, id) => drawItem(g, HOLD[id].art);
export const handToolSize = () => [24, 24];
// `better`: a picareta de um nível melhor ("pick:3")
function toolArt(id, better) {
  const { art: base, grip, k, flip } = HOLD[id];
  const art = better || base;
  const hand = better ? null : HAND_SKIN[id];
  // imagem da pasta: a da mão, a do inventário ou (sem elas) o desenho
  const own = hand && hasSkin(hand) ? hand : hasSkin(itemSkinPath(better || id)) ? itemSkinPath(better || id) : null;
  const at = { x: HAND.c - grip[0] * k, y: HAND.r - grip[1] * k, width: 24 * k, height: 24 * k, style: { imageRendering: "pixelated" }, transform: flip ? `translate(${HAND.c * 2} 0) scale(-1 1)` : undefined };
  return (
    <>
      <image href={own ? skinUrl(own) : iconUrl(art)} {...at} />
      {id === "rod" && (!own || own === hand) && <image className="pw-rod-line" href={iconUrl("rodLine")} {...at} />}
    </>
  );
}
/** Ponta da vara (na grade do personagem), para a linha do lago sair dela. */
export const ROD_TIP = { c: HAND.c + (19 - 6) * HOLD.rod.k, r: HAND.r + (3 - 18) * HOLD.rod.k };

/**
 * O que desenhar na mão. `h` = { id, item?, info? } da barra de itens.
 * Devolve null quando não há nada (ou quando é a arma: aí vale o desenho da classe).
 */
// os 2 ferrinhos de gancho: das mãos (ao lado da cabeça) até o cabo, lá em cima
export const ZIP_HOOKS = (
  <g>
    {[[8, 14], [33, 20]].map(([hand, top]) => (
      <g key={hand}>
        {Array.from({ length: 41 }, (_, i) => {
          const r = 20 - i;
          const x = Math.round(hand + (top - hand) * (i / 40));
          const grip = i < 8;
          return (
            <g key={i}>
              <rect x={x} y={r} width={1.04} height={1.04} fill={grip ? "#b45309" : "#d1d5db"} />
              <rect x={x + 1} y={r} width={1.04} height={1.04} fill={grip ? "#78350f" : "#6b7280"} />
            </g>
          );
        })}
        {[[-1, -21, 1], [0, -23, 3], [0, -22, 1], [3, -22, 1], [3, -21, 1], [3, -20, 1]].map(([dx, r, w]) => (
          <rect key={`${dx},${r}`} x={top + dx} y={r} width={w + 0.04} height={1.04} fill={dx === 3 ? "#6b7280" : "#e5e7eb"} />
        ))}
      </g>
    ))}
  </g>
);

/** O mesmo item na mão esquerda: espelhado, virado para fora do corpo. A arma da classe usa o desenho do inventário. */
export function heldLeft(h, seedIcon, cls) {
  const art = h && h.id === "weapon" ? weaponArt(cls) : heldDrawing(h, seedIcon);
  return art && <g transform="translate(40 0) scale(-1 1)">{art}</g>;
}
function weaponArt(cls) {
  const path = itemSkinPath("weapon", cls);
  const id = `weapon:${cls}`;
  if (!hasSkin(path) && !hasPixelIcon(id)) return null;
  const k = 0.8;
  return <image href={hasSkin(path) ? skinUrl(path) : iconUrl(id)} x={HAND.c - 7 * k} y={HAND.r - 17 * k} width={24 * k} height={24 * k} style={{ imageRendering: "pixelated" }} />;
}

export function heldDrawing(h, seedIcon) {
  if (!h || h.id === "weapon" || h.id === "empty" || h.id === "hand") return null;
  if (HOLD[h.id]) return toolArt(h.id, h.art);
  const id = h.id === "seed" ? seedIcon.id : plainId(h.art || h.item.id);
  const icon = h.id === "seed" ? seedIcon.icon : h.info.icon;
  const path = itemSkinPath(id);
  // a planta gigante também é grande na mão
  const size = String(id).startsWith("big:") ? 16 : 10;
  const x0 = HAND.c - 2;
  const y0 = HAND.r + 3 - size;
  if (hasSkin(path)) return <image href={skinUrl(path)} x={x0} y={y0} width={size} height={size} style={{ imageRendering: "pixelated" }} />;
  if (hasPixelIcon(id)) return <image href={iconUrl(id)} x={x0} y={y0} width={size} height={size} style={{ imageRendering: "pixelated" }} />;
  return (
    <text x={HAND.c + 2} y={HAND.r + 2} fontSize={8} textAnchor="middle">
      {icon}
    </text>
  );
}
