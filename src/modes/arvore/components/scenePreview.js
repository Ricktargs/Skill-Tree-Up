// Miniaturas da janela "Cenário": ficam prontas em public/skins/previas
// (geradas pelo __orbeExportSkins). Desenhar os três mundos na hora de abrir
// a janela travava a tela por alguns segundos.
import { FAR, FAR_PAD, MID, PAD, SCENES, TX, VH, buildFar, buildMid, buildWorld, drawSky } from "./pixelWorld.js";

const W = 300;
const SEASON_END = { verao: "", primavera: "-primavera", outono: "-outono", inverno: "-inverno" };
export const previewFile = (id, season) => `previas/${id}${SEASON_END[season] ?? ""}.png`;

/** Desenha a miniatura (pedacinho do mundo em volta da casa), de dia. */
export function buildPreview(id, season) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = VH;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  const cam = (SCENES[id].focus || TX + 120) - W / 2;
  drawSky(g, W, false, 0);
  g.drawImage(buildFar(id, season), Math.round(-900 - cam * FAR), -FAR_PAD);
  const mid = buildMid(id, season);
  if (mid) g.drawImage(mid, Math.round(-900 - cam * MID), -PAD);
  g.drawImage(buildWorld(id, season).c, -cam, -PAD);
  const small = document.createElement("canvas");
  small.width = 224;
  small.height = Math.round((224 * VH) / W);
  const sg = small.getContext("2d");
  sg.imageSmoothingQuality = "high";
  sg.drawImage(c, 0, 0, small.width, small.height);
  return small;
}
