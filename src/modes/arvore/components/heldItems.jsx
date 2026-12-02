/* =========================================================
   ITEM NA MÃO DO PERSONAGEM (Santuário)
   Desenho em pixels na grade do personagem (mesma do Hero2D),
   preso na mão direita. A arma da classe é a do próprio desenho.
========================================================= */
import { CAN_COLORS, CAN_PIXELS, hasSkin, itemSkinPath, skinUrl } from "../../../shared/skins.js";

const HAND = { c: 35, r: 32 }; // logo ao lado da mão direita (fora do corpo), como a espada do guerreiro
const COL = { S: "#cbd5e1", D: "#64748b", w: "#8b5a2b", W: "#5a3820", L: "#e5e7eb", k: "#1f2937" };

// picareta, machado e vara de pesca: retângulos [x, y, w, h, cor] a partir da mão,
// com contorno escuro para aparecer bem
const K = "#1f130a";
function toolParts(id) {
  const c = HAND.c;
  const r = HAND.r;
  if (id === "pick") {
    return [
      [c, r - 18, 2, 20, COL.w],
      [c - 7, r - 20, 16, 3, COL.S],
      [c - 7, r - 17, 2, 3, COL.D],
      [c + 7, r - 17, 2, 3, COL.D],
      [c - 1, r - 21, 4, 2, COL.D]
    ];
  }
  if (id === "axe") {
    return [
      [c, r - 18, 2, 20, COL.w],
      [c + 2, r - 19, 6, 8, COL.S],
      [c + 7, r - 20, 2, 10, COL.L],
      [c - 2, r - 18, 2, 4, COL.D]
    ];
  }
  // vara de pesca: sobe inclinada, com a linha caindo da ponta
  const out = [];
  for (let k = 0; k < 11; k++) out.push([c + Math.round(k * 0.8), r - k * 2, 2, 2, k < 3 ? COL.W : COL.w]);
  out.push([c + 8, r - 22, 1, 14, COL.L]);
  out.push([c + 7, r - 9, 3, 2, "#ef4444"]);
  return out;
}
// picareta deitada: cabo de madeira saindo da mão para a frente e a cabeça
// de aço curvada na ponta (uma letra = um quadradinho)
const PICK_ROWS = [
  "...................DD.",
  "..................DLSD",
  ".................DLSSD",
  ".................DLSD.",
  "................DLSSD.",
  "................DLSD..",
  "...............DLSSD..",
  "..............DKKKKD..",
  "WwwwwwwwwwwwwwwKBBKD..",
  "WWwwWwwwwWwwwwwKBBKD..",
  "..............DKKKKD..",
  "...............DSSSD..",
  "................DSSD..",
  "................DSSSD.",
  ".................DSSD.",
  ".................DSSSD",
  "..................DSSD",
  "...................DD."
];
const PICK_COL = { S: "#9ca3af", L: "#f1f5f9", D: "#334155", K: "#475569", B: "#94a3b8", W: "#5a3820", w: "#a0703d" };
function pickRects() {
  const x0 = HAND.c - 4;
  const y0 = HAND.r - 9;
  const px = [];
  PICK_ROWS.forEach((row, y) => [...row].forEach((ch, x) => PICK_COL[ch] && px.push([x0 + x, y0 + y, PICK_COL[ch]])));
  return [
    ...px.map(([x, y], i) => <rect key={`o${i}`} x={x - 0.5} y={y - 0.5} width={2} height={2} fill={K} />),
    ...px.map(([x, y, col], i) => <rect key={`f${i}`} x={x} y={y} width={1.02} height={1.02} fill={col} />)
  ];
}

function toolRects(id) {
  if (id === "pick") return pickRects();
  const parts = toolParts(id);
  return [
    ...parts.map(([x, y, w, h], i) => <rect key={`o${i}`} x={x - 0.6} y={y - 0.6} width={w + 1.2} height={h + 1.2} fill={K} />),
    ...parts.map(([x, y, w, h, col], i) => <rect key={`f${i}`} x={x} y={y} width={w} height={h} fill={col} />)
  ];
}

function canRects() {
  const out = [];
  CAN_PIXELS.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (CAN_COLORS[ch]) out.push(<rect key={`c${x},${y}`} x={HAND.c - 2 + x} y={HAND.r - 5 + y} width={1} height={1.02} fill={CAN_COLORS[ch]} />);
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
    if (hasSkin(path)) return <image href={skinUrl(path)} x={HAND.c - 7} y={HAND.r - 20} width={18} height={22} style={{ imageRendering: "pixelated" }} />;
    return toolRects(h.id);
  }
  if (h.id === "can") {
    const path = itemSkinPath("can");
    if (hasSkin(path)) return <image href={skinUrl(path)} x={HAND.c - 3} y={HAND.r - 7} width={12} height={9} style={{ imageRendering: "pixelated" }} />;
    return canRects();
  }
  const id = h.id === "seed" ? seedIcon.id : h.item.id;
  const icon = h.id === "seed" ? seedIcon.icon : h.info.icon;
  const path = itemSkinPath(id);
  if (hasSkin(path)) return <image href={skinUrl(path)} x={HAND.c - 3} y={HAND.r - 8} width={10} height={10} style={{ imageRendering: "pixelated" }} />;
  return (
    <text x={HAND.c + 2} y={HAND.r + 1} fontSize={9} textAnchor="middle">
      {icon}
    </text>
  );
}
