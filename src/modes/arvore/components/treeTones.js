/* Cores de cada árvore: a casca e a madeira por dentro. Valem para a árvore, o toco, a tora e a muda. */
export const BARKS = {
  mangueira: ["#33261c", "#4d3a2b", "#6b523c", "#8a6c50", "#a98c6c"],
  "pinheiro-bravo": ["#2f2620", "#4b3b31", "#685548", "#857062", "#a48f7e"],
  "pau-ferro": ["#5d584c", "#8d8674", "#b9b29b", "#d9d3bd", "#efebda"],
  jabuticabeira: ["#5a3a26", "#84583a", "#a97a52", "#c99a6e", "#e2bd92"],
  macieira: ["#3a2018", "#54301f", "#74462e", "#96634a", "#b8866a"],
  ipe: ["#3a2a17", "#574023", "#765a33", "#977748", "#b89a68"],
  "ipe-roxo": ["#1f1518", "#32231f", "#46332a", "#5c4536", "#745a45"],
  coqueiro: ["#4a3524", "#6e5138", "#947250", "#b5936c", "#d6b990"]
};
/** Madeira cortada: [risco, claro, médio, miolo]. */
export const RINGS = {
  mangueira: ["#7a4e28", "#e6c08a", "#c9965c", "#8f5f38"],
  "pinheiro-bravo": ["#a0692a", "#f8e0a4", "#e8bd6c", "#cf9440"],
  "pau-ferro": ["#2c140a", "#a97244", "#8a5a34", "#4a2616"],
  jabuticabeira: ["#a85a44", "#f0c3a6", "#d99a7c", "#a9543f"],
  macieira: ["#8a4030", "#f1c79c", "#d9976c", "#b0583c"],
  ipe: ["#5e5220", "#d9cf86", "#b3a552", "#7a6c2a"],
  "ipe-roxo": ["#4a2438", "#c79a88", "#9c6a64", "#6a3a50"],
  coqueiro: ["#6b3f22", "#ecc99a", "#cf9f6a", "#a06a3e"]
};
/**
 * Folhagem em cada estação (5 tons, do escuro ao claro). `alt` = tufos de outra cor no meio da copa:
 * [tons, chance]. Primavera: folha nova e florada · outono: tons quentes · inverno: a mesma cor, mais fria, sob a neve.
 */
export const LEAVES = {
  coqueiro: {
    primavera: { leaf: ["#174a22", "#2a742f", "#4b9e3c", "#83cb52", "#d6f08e"] },
    verao: { leaf: ["#123f22", "#1f652c", "#378c38", "#69b748", "#bfe27a"] },
    outono: { leaf: ["#2c4218", "#4f661f", "#7f8f2e", "#b3b544", "#e8df84"] },
    inverno: { leaf: ["#14382c", "#235440", "#3d7658", "#6b9f7c", "#b7d3bd"] }
  },
  mangueira: {
    // a folha nova da mangueira nasce cor de cobre
    primavera: { leaf: ["#12381d", "#235a2a", "#3d8236", "#69ad48", "#b2db76"], alt: [["#4e2a1a", "#803f26", "#ae6038", "#d28c56", "#f2bd8c"], 0.24] },
    verao: { leaf: ["#0f2f1c", "#1d4d27", "#2f6f33", "#4f9440", "#8cc060"] },
    outono: { leaf: ["#26331a", "#435022", "#6a6d2a", "#998f3a", "#d4c066"], alt: [["#4a2a10", "#784818", "#a56c26", "#cc963e", "#eec878"], 0.26] },
    inverno: { leaf: ["#0f2b22", "#1b4235", "#2c5c48", "#4a7f66", "#9dbfae"] }
  },
  "pinheiro-bravo": {
    primavera: { leaf: ["#0d3328", "#175541", "#2a7a58", "#52a86c", "#b4e39a"] },
    verao: { leaf: ["#0c2a24", "#15453a", "#246352", "#3f8765", "#86bd8c"] },
    outono: { leaf: ["#1d2c20", "#2f4a30", "#4c6a3c", "#77894a", "#bcb26c"] },
    inverno: { leaf: ["#0b2427", "#143c40", "#235456", "#40756f", "#93b8b0"] }
  },
  "pau-ferro": {
    primavera: { leaf: ["#33501c", "#54852a", "#80b03c", "#b0d458", "#e6f29a"], alt: [["#5a2a1c", "#8a4428", "#b86a3a", "#d99a5c", "#f3cc92"], 0.2] },
    verao: { leaf: ["#24451d", "#3a6a26", "#5a8e34", "#86b548", "#c6dc7e"] },
    outono: { leaf: ["#5a3f12", "#8a651a", "#b98f2a", "#dcb84a", "#f6e08c"], alt: [["#4a4a18", "#6f7424", "#969a34", "#bcbc50", "#e2de8c"], 0.3] },
    inverno: { leaf: ["#23382c", "#38543e", "#557458", "#7f9b78", "#c3d2b8"] }
  },
  jabuticabeira: {
    primavera: { leaf: ["#1b4322", "#306a30", "#50953f", "#7fbf54", "#c4e487"], alt: [["#6a2f30", "#a0504a", "#cc7c6c", "#e8a994", "#f8d6c4"], 0.28] },
    verao: { leaf: ["#17391f", "#28592a", "#42803a", "#6aa84a", "#a9d071"] },
    outono: { leaf: ["#2f3a18", "#50591f", "#7a7a2a", "#a99c3c", "#dccb72"], alt: [["#4a2412", "#7a401c", "#a8602a", "#cf8a40", "#eebb70"], 0.32] },
    inverno: { leaf: ["#16302a", "#26493d", "#3c6552", "#628a70", "#aac6b0"] }
  },
  macieira: {
    primavera: { leaf: ["#1f4f22", "#37792f", "#5aa33e", "#8ccb58", "#d0ec92"], alt: [["#a8536e", "#d07f98", "#eda9bc", "#f9cfda", "#fff2f5"], 0.42] },
    verao: { leaf: ["#234a1e", "#3d6e2c", "#56863c", "#6ea43f", "#93bf4e"] },
    outono: { leaf: ["#5c2410", "#8a3f16", "#b9651f", "#dc9130", "#f4c462"], alt: [["#5a1a12", "#8c2a1c", "#b8432a", "#d96c40", "#f2a274"], 0.3] },
    inverno: { leaf: ["#1c3528", "#2f5138", "#4a6e4a", "#73936a", "#b9ceac"] }
  },
  ipe: {
    primavera: { leaf: ["#7a4c0e", "#b47c18", "#e2ab28", "#fad048", "#fff2a6"] },
    // no verão as folhas verdes aparecem no meio das flores
    verao: { leaf: ["#6a430f", "#956516", "#c08f26", "#dfb648", "#f5dc86"], alt: [["#2c4a1c", "#4a6e26", "#729236", "#9fb64c", "#d6e08a"], 0.3] },
    outono: { leaf: ["#5a2a0c", "#8a4a12", "#b8701c", "#dc9a34", "#f6c86c"], alt: [["#6a430f", "#956516", "#c08f26", "#dfb648", "#f5dc86"], 0.3] },
    inverno: { leaf: ["#4a3a1c", "#6e5826", "#967a36", "#bfa258", "#e8d8a0"] }
  },
  "ipe-roxo": {
    primavera: { leaf: ["#2c1240", "#4c2268", "#6e358c", "#9558b6", "#cda0e8"] },
    verao: { leaf: ["#22102f", "#35174a", "#4b2264", "#63377f", "#7d529c"] },
    outono: { leaf: ["#3a1230", "#5a1f44", "#7e3058", "#a54e70", "#d58c9c"], alt: [["#22102f", "#35174a", "#4b2264", "#63377f", "#7d529c"], 0.35] },
    inverno: { leaf: ["#1e1a36", "#322c54", "#4a4274", "#6c649a", "#b4b0d4"] }
  }
};
/** O que cai no chão em volta: pétalas na primavera, folhas no outono. */
export const PETALS = { macieira: "#f9cfda", ipe: "#ffe25a", "ipe-roxo": "#a98be0", mangueira: "#f2dca0", "pau-ferro": "#ffd84a", jabuticabeira: "#ffffff" };
const channel = (hex, k) => (parseInt(hex.slice(1), 16) >> k) & 255;
/** Mistura duas cores (k = quanto da segunda). */
export const blend = (a, b, k) => `#${[16, 8, 0].map((q) => Math.round(channel(a, q) + (channel(b, q) - channel(a, q)) * k).toString(16).padStart(2, "0")).join("")}`;
