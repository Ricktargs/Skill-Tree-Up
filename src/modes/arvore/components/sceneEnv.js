// Os desenhos do Santuário criam telas com document.createElement("canvas").
// Em segundo plano (worker) não existe página: a tela é uma OffscreenCanvas.
// (Importado antes dos desenhos, em sceneWorker.js.)
if (typeof document === "undefined") {
  self.document = {
    createElement: (tag) => {
      if (tag !== "canvas") throw new Error(`sem <${tag}> em segundo plano`);
      return new OffscreenCanvas(1, 1);
    },
    // quem procura algo na página (ex.: as ferramentas do "npm run dev") não acha nada
    querySelector: () => null,
    querySelectorAll: () => []
  };
}
