// =========================================================
// 🛡️ SÓ RODA CÓDIGO DO PRÓPRIO PROGRAMA
// Segunda barreira, além do filtro das notas (sanitizeHtml): mesmo que algo
// passe por ele, o navegador recusa código escrito dentro de uma nota.
// Vale no app de PC e no site. No app de celular não é ligado: a ponte do
// Capacitor injeta código na página e isso ainda não foi testado lá.
// =========================================================
export const CSP = [
  // accounts.google.com: o login da nuvem no site · wasm: o corretor ortográfico
  "script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'"
].join('; ');

export function installCsp() {
  if (!import.meta.env.PROD) return; // o "npm run dev" usa código embutido na página
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) return;
  const meta = document.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = CSP;
  document.head.appendChild(meta);
}
