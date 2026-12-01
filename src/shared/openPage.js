// =========================================================
// PÁGINA (+Pag) ABERTA NA TELA
// O editor avisa qual página está aberta agora (a mais de cima, se uma
// página abrir outra). O "Exportar" usa isso para exportar só ela.
// =========================================================
let stack = []; // [{ noteId, pageId }]

export const pushOpenPage = (noteId, pageId) => {
  stack = [...stack.filter((p) => !(p.noteId === noteId && p.pageId === pageId)), { noteId, pageId }];
};
export const popOpenPage = (noteId, pageId) => {
  stack = stack.filter((p) => !(p.noteId === noteId && p.pageId === pageId));
};
/** A página aberta por cima nesta nota (ou null) */
export const currentOpenPage = (noteId) => {
  for (let i = stack.length - 1; i >= 0; i -= 1) if (stack[i].noteId === noteId) return stack[i].pageId;
  return null;
};
