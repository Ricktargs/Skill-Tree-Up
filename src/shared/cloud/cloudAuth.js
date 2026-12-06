// =========================================================
// ☁️ LOGIN NO GOOGLE (só a pasta escondida do app no Drive)
// • PC (Electron): o login abre no navegador do computador e volta para o app
//   (o app guarda a chave de renovação, então fica conectado para sempre).
// • Site: login do Google por janelinha. A chave dura 1 hora; depois disso
//   ela é renovada no próximo clique (o Google exige um clique do usuário).
// • App do celular (APK): ainda não (precisa de um login nativo) — use o site.
// =========================================================
import { GOOGLE_DESKTOP_CLIENT_ID, GOOGLE_DESKTOP_CLIENT_SECRET, GOOGLE_SCOPE, GOOGLE_WEB_CLIENT_ID } from './googleConfig.js';

const ACC_KEY = 'orbe-cloud-v1'; // { connected, email, name }
const TOKEN_KEY = 'orbe-cloud-token'; // site: { t, exp }

const desktopCloud = () => (typeof window !== 'undefined' && window.orbeDesktop && window.orbeDesktop.cloud) || null;
const isNative = () => {
  const cap = typeof window !== 'undefined' ? window.Capacitor : null;
  return Boolean(cap && cap.isNativePlatform && cap.isNativePlatform());
};
export const cloudPlatform = () => (desktopCloud() ? 'desktop' : isNative() ? 'android' : 'web');
export const cloudSupported = () => cloudPlatform() !== 'android';

const readJson = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k)) || null;
  } catch {
    return null;
  }
};
export const cloudAccount = () => {
  const a = readJson(ACC_KEY);
  return a && a.connected ? a : null;
};
export const setCloudAccount = (a) => (a ? localStorage.setItem(ACC_KEY, JSON.stringify({ connected: true, ...a })) : localStorage.removeItem(ACC_KEY));

// ---------- site: Google Identity Services ----------
let gisPromise = null;
const loadGis = () => {
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve, reject) => {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return resolve(window.google.accounts.oauth2);
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (window.google && window.google.accounts ? resolve(window.google.accounts.oauth2) : reject(new Error('gis')));
    s.onerror = () => {
      gisPromise = null;
      reject(new Error('Sem internet para falar com o Google.'));
    };
    document.head.appendChild(s);
  });
  return gisPromise;
};
let tokenClient = null;
let tokenWaiter = null;
const ensureTokenClient = async () => {
  if (tokenClient) return tokenClient;
  const oauth2 = await loadGis();
  tokenClient = oauth2.initTokenClient({
    client_id: GOOGLE_WEB_CLIENT_ID,
    scope: GOOGLE_SCOPE,
    callback: (r) => {
      const w = tokenWaiter;
      tokenWaiter = null;
      if (!w) return;
      if (r && r.access_token) {
        localStorage.setItem(TOKEN_KEY, JSON.stringify({ t: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 }));
        w.resolve(r.access_token);
      } else w.reject(new Error((r && (r.error_description || r.error)) || 'Login cancelado.'));
    },
    error_callback: (e) => {
      const w = tokenWaiter;
      tokenWaiter = null;
      if (w) w.reject(new Error(e && e.type === 'popup_closed' ? 'Login cancelado.' : e && e.type === 'popup_failed_to_open' ? 'O navegador bloqueou a janelinha do Google. Permita pop-ups para este site.' : 'Não deu para entrar no Google.'));
    }
  });
  return tokenClient;
};
/** Prepara o login do site (carrega o script antes, para o clique abrir a janelinha na hora) */
export const preloadCloudAuth = () => {
  if (cloudPlatform() === 'web') ensureTokenClient().catch(() => {});
};
const webStoredToken = () => {
  const t = readJson(TOKEN_KEY);
  return t && t.t && t.exp - 60000 > Date.now() ? t.t : null;
};
/** Site: pede a chave (abre a janelinha). Precisa vir de um clique. */
const webRequest = (prompt) =>
  new Promise((resolve, reject) => {
    if (!tokenClient) {
      ensureTokenClient().catch(() => {});
      return reject(new Error('Carregando o Google… toque de novo.'));
    }
    tokenWaiter = { resolve, reject };
    const acc = cloudAccount();
    tokenClient.requestAccessToken({ prompt, ...(acc && acc.email ? { login_hint: acc.email, hint: acc.email } : {}) });
  });

// ---------- comum ----------
/** Conectar (com a tela do Google). Devolve a chave de acesso. */
export async function cloudSignIn() {
  const d = desktopCloud();
  if (d) {
    if (!GOOGLE_DESKTOP_CLIENT_SECRET) throw new Error('A nuvem no app de PC chega na próxima atualização. Por enquanto, conecte pelo site (orbeskill.vercel.app).');
    const r = await d.signIn({ clientId: GOOGLE_DESKTOP_CLIENT_ID, clientSecret: GOOGLE_DESKTOP_CLIENT_SECRET, scope: GOOGLE_SCOPE });
    if (!r || !r.ok) throw new Error((r && r.error) || 'Não deu para entrar no Google.');
    return r.token;
  }
  if (!cloudSupported()) throw new Error('No app do celular a nuvem ainda não está disponível. Use o site.');
  await ensureTokenClient();
  return webRequest('consent');
}

/**
 * Chave de acesso para usar o Drive.
 * interactive=false: só se der sem abrir nada (PC sempre dá; site só se a de 1 h ainda vale).
 * interactive=true (dentro de um clique): o site abre a janelinha rapidinho se precisar.
 */
export async function cloudToken({ interactive = false } = {}) {
  if (!cloudAccount()) return null;
  const d = desktopCloud();
  if (d) {
    const r = await d.token();
    if (r && r.token) return r.token;
    if (r && r.revoked) setCloudAccount(null);
    return null;
  }
  if (!cloudSupported()) return null;
  const t = webStoredToken();
  if (t || !interactive) return t;
  return webRequest('');
}
export const cloudHasFreshToken = () => (desktopCloud() ? true : Boolean(webStoredToken()));

export async function cloudSignOut() {
  const d = desktopCloud();
  try {
    if (d) await d.signOut();
    else {
      const t = webStoredToken();
      if (t && window.google && window.google.accounts) window.google.accounts.oauth2.revoke(t, () => {});
    }
  } catch {
    /* ok */
  }
  localStorage.removeItem(TOKEN_KEY);
  setCloudAccount(null);
}

/** Pedido ao Google com a chave. PC: passa pelo app (sem bloqueio de CORS). */
export async function googleFetch(token, url, { method = 'GET', headers = {}, body } = {}) {
  const h = { Authorization: `Bearer ${token}`, ...headers };
  const d = desktopCloud();
  if (d) {
    let bytes;
    if (body instanceof Uint8Array) bytes = body;
    else if (body instanceof Blob) bytes = new Uint8Array(await body.arrayBuffer());
    else if (typeof body === 'string') bytes = new TextEncoder().encode(body);
    const r = await d.fetch(url, { method, headers: h, body: bytes });
    return { status: r.status, ok: r.status >= 200 && r.status < 300, bytes: r.body instanceof Uint8Array ? r.body : new Uint8Array(r.body || []) };
  }
  const r = await fetch(url, { method, headers: h, body });
  return { status: r.status, ok: r.ok, bytes: new Uint8Array(await r.arrayBuffer()) };
}
