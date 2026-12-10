/* =========================================================
   ITEM NA MÃO DO PERSONAGEM (Santuário)
   Desenho em pixels na grade do personagem (mesma do Hero2D),
   preso na mão direita. A arma da classe é a do próprio desenho.
========================================================= */
import { CAN_COLORS, CAN_PIXELS, hasSkin, itemSkinPath, skinUrl } from "../../../shared/skins.js";

// ponto onde a mão segura (a mão direita do desenho fica em c 29–30, r 31–32)
const HAND = { c: 30, r: 32 };
const K = "#1f130a";

// Ferramentas em pé na mão (uma letra = um quadradinho). `grip` = o quadradinho
// que fica dentro da mão; o resto se desenha a partir dele. "D" é o contorno.
const TOOL_COL = { D: "#1f130a", S: "#9ca3af", s: "#e5e7eb", K: "#475569", W: "#a0703d", w: "#6b4423", L: "#f1f5f9", R: "#ef4444", G: "#cbd5e1" };
const TOOLS = {
  // picareta: cabeça de aço curvada em cima, cabo de madeira descendo até a mão
  pick: {
    grip: [7, 14],
    rows: [
      "...DDDDDDDDD...",
      ".DDSsssssssSDD.",
      "DSsSDDDKDDDSsSD",
      "DSDD..DKD..DDSD",
      "DD....DWD....DD",
      "D.....DWD.....D",
      "......DWD......",
      "......DWD......",
      "......DwD......",
      "......DWD......",
      "......DWD......",
      "......DwD......",
      "......DWD......",
      "......DWD......",
      "......DWD......",
      "......DwD......",
      "......DDD......"
    ]
  },
  // machado: lâmina larga para a frente
  axe: {
    grip: [6, 14],
    rows: [
      "......DDD......",
      "......DWDDDDD..",
      "......DWDSssSD.",
      "......DWDSsssSD",
      "......DWDSsssSD",
      "......DWDSssSD.",
      "......DWDDDDD..",
      "......DWD......",
      "......DwD......",
      "......DWD......",
      "......DWD......",
      "......DwD......",
      "......DWD......",
      "......DWD......",
      "......DWD......",
      "......DwD......",
      "......DDD......"
    ]
  },
  // vara de pesca: inclinada para a frente, com a linha e a boia na ponta
  rod: {
    grip: [4, 20],
    rows: [
      ".............DD.",
      "............DWDD",
      "............DWDG",
      "...........DWD.G",
      "...........DWD.G",
      "..........DWD..G",
      "..........DWD..G",
      ".........DWD...G",
      ".........DWD..RR",
      "........DWD.....",
      "........DWD.....",
      ".......DWD......",
      ".......DWD......",
      "......DWD.......",
      "......DwD.......",
      ".....DwD........",
      ".....DwD........",
      "....DwD.........",
      "....DwD.........",
      "...DwD..........",
      "...DwD..........",
      "..DwD...........",
      "..DDD..........."
    ]
  }
};
function spriteRects(id) {
  const t = TOOLS[id];
  const x0 = HAND.c - t.grip[0];
  const y0 = HAND.r - t.grip[1];
  const out = [];
  t.rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (!TOOL_COL[ch]) return;
      // linha e boia da vara somem enquanto pesca (o lago desenha a linha de verdade)
      const line = id === "rod" && (ch === "G" || ch === "R");
      out.push(<rect key={`${x},${y}`} className={line ? "pw-rod-line" : undefined} x={x0 + x} y={y0 + y} width={1.02} height={1.02} fill={TOOL_COL[ch]} />);
    })
  );
  return out;
}
/** Ponta da vara (na grade do personagem), para a linha do lago sair dela. */
export const ROD_TIP = { c: HAND.c + 1 + (15 - 4) * 1.3, r: HAND.r + (2 - 20) * 1.3 };

// ferramentas um pouco maiores que o desenho (1,3×), crescendo a partir da mão
const TOOL_SCALE = 1.3;
function toolRects(id) {
  const { c, r } = HAND;
  return <g transform={`translate(${c + 1} ${r}) scale(${TOOL_SCALE}) translate(${-c} ${-r})`}>{spriteRects(id)}</g>;
}

function canRects() {
  const out = [];
  CAN_PIXELS.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (CAN_COLORS[ch]) out.push(<rect key={`c${x},${y}`} x={HAND.c - 1 + x} y={HAND.r - 7 + y} width={1} height={1.02} fill={CAN_COLORS[ch]} />);
    })
  );
  return out;
}

/**
 * O que desenhar na mão. `h` = { id, item?, info? } da barra de itens.
 * Devolve null quando não há nada (ou quando é a arma: aí vale o desenho da classe).
 */
export function heldDrawing(h, seedIcon) {
  if (!h || h.id === "weapon" || h.id === "empty" || h.id === "hand") return null;
  if (h.id === "pick" || h.id === "axe" || h.id === "rod") {
    const path = itemSkinPath(h.id);
    if (hasSkin(path)) return <image href={skinUrl(path)} x={HAND.c - 7} y={HAND.r - 18} width={18} height={22} style={{ imageRendering: "pixelated" }} />;
    return toolRects(h.id);
  }
  if (h.id === "can") {
    const path = itemSkinPath("can");
    if (hasSkin(path)) return <image href={skinUrl(path)} x={HAND.c - 2} y={HAND.r - 8} width={12} height={9} style={{ imageRendering: "pixelated" }} />;
    return canRects();
  }
  const id = h.id === "seed" ? seedIcon.id : h.item.id;
  const icon = h.id === "seed" ? seedIcon.icon : h.info.icon;
  const path = itemSkinPath(id);
  if (hasSkin(path)) return <image href={skinUrl(path)} x={HAND.c - 2} y={HAND.r - 6} width={9} height={9} style={{ imageRendering: "pixelated" }} />;
  return (
    <text x={HAND.c + 2} y={HAND.r + 2} fontSize={8} textAnchor="middle">
      {icon}
    </text>
  );
}
