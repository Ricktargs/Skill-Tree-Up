// =========================================================
// ☁️ Chaves do Google (projeto "ORBE-G" no Google Cloud, id soy-simplicity-517023-h4)
// Permissão pedida: só drive.appdata (a pasta escondida do app no Drive do
// usuário — o app não enxerga mais nada da conta).
// Estes IDs são públicos por natureza. A "chave secreta" do cliente de PC
// (tipo "App para computador") vai dentro do app instalado; o próprio Google
// trata esse tipo de chave como não confidencial.
// =========================================================
export const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

// Site (orbeskill.vercel.app e http://localhost:5173)
export const GOOGLE_WEB_CLIENT_ID = '912706513763-s7to5qfv21v5pbqmgms7mqun5acd0l5q.apps.googleusercontent.com';

// App de PC (Electron): login no navegador do computador + volta pelo 127.0.0.1
export const GOOGLE_DESKTOP_CLIENT_ID = '912706513763-o87656k2f1j3ktvpbsaqatq7g5g2tstf.apps.googleusercontent.com';
// a chave do PC não fica no GitHub: vem do .env.local (VITE_GOOGLE_DESKTOP_SECRET) na hora de gerar o app
export const GOOGLE_DESKTOP_CLIENT_SECRET = import.meta.env.VITE_GOOGLE_DESKTOP_SECRET || '';
