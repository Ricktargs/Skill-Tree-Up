/* =========================================================
   SEMENTES EM PIXEL ART (32 × 32)
   Saquinho de papel com o desenho da planta, e a muda de árvore
   num torrão de terra. Viram skins em public/skins/itens/.
========================================================= */
const S = 2; // cada "pixel" do desenho = 2 × 2

const PACKET = [
  "..oooooooooooo..",
  ".offdfdfdfdffo..",
  ".offffffffffffo.",
  ".oppppppppppppo.",
  ".opwwwwwwwwwwpo.",
  ".opw........wpo.",
  ".opw........wpo.",
  ".opw........wpo.",
  ".opw........wpo.",
  ".opw........wpo.",
  ".opw........wpo.",
  ".opwwwwwwwwwwpo.",
  ".oppppppppppppo.",
  ".opsppsppspppPo.",
  ".oPPPPPPPPPPPPo.",
  "..oooooooooooo.."
];
const PCOL = { o: "#5a3820", f: "#c9a66b", d: "#a8743e", p: "#e8d5a8", P: "#c9a66b", w: "#fff7e0", s: "#7a4b26" };

// desenho de cada planta (8 × 6, dentro da janelinha)
const PICS = {
  cenoura: ["...gg.g.", "....ggg.", "...OOg..", "..OOO...", ".OOo....", "OO......"],
  batata: ["........", "..vvvv..", ".vVvvvv.", "vvvvvvVv", ".vvvVvv.", "..vvvv.."],
  trigo: ["...y....", "..yYy...", "...y.y..", "..yYyYy.", "...g.y..", "...g...."],
  arroz: ["..w.w.w.", ".wWwWwW.", "........", ".bbbbbb.", "..bBbb..", "...bb..."],
  tomate: ["...gg...", "..gRRg..", ".RRRRRR.", ".RrRRRR.", ".RRRRRR.", "..RRRR.."]
};
const PICCOL = { g: "#16a34a", O: "#ea580c", o: "#c2410c", v: "#7e22ce", V: "#a855f7", y: "#ca8a04", Y: "#facc15", w: "#f8fafc", W: "#e2e8f0", b: "#8b5a2b", B: "#a8743e", R: "#dc2626", r: "#fca5a5" };

function paint(g, rows, cols, x0, y0) {
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (!cols[ch]) return;
      g.fillStyle = cols[ch];
      g.fillRect((x0 + x) * S, (y0 + y) * S, S, S);
    })
  );
}

/** Saquinho de semente da planta `cropId`. */
export function drawSeedPacket(g, cropId) {
  paint(g, PACKET, PCOL, 0, 0);
  paint(g, PICS[cropId] || PICS.cenoura, PICCOL, 4, 5);
}

const SAPLING = [
  "................",
  "......LL........",
  ".....LlLL..LL...",
  "......LlL.LlL...",
  ".......ttLlL....",
  "...LL..t.L......",
  "..LlLL.t........",
  "...LLltt........",
  ".......t........",
  ".......t........",
  "....ddddddd.....",
  "...dDDDDDDDd....",
  "..dDDdDDDdDDd...",
  "..dDDDDDDDDDd...",
  "...ddDDDDDdd....",
  ".....ddddd......"
];
const SCOL = { L: "#16a34a", l: "#4ade80", t: "#4d7c0f", d: "#5a3820", D: "#8a5a2e" };
/** Muda de árvore num torrão de terra. */
export function drawSapling(g) {
  paint(g, SAPLING, SCOL, 0, 0);
}
