/* Saquinhos de semente e muda: viram skins em public/skins/itens (desenhos em itemArt.js). */
import { drawItem } from "./pixelIcons.jsx";

export const SEED_PX = 48; // 24 quadradinhos × 2
export const drawSeedPacket = (g, cropId) => drawItem(g, `seed:${cropId}`, 2);
export const drawSapling = (g) => drawItem(g, "wood:muda", 2);
