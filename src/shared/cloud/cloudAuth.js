// =========================================================
// ☁️ LOGIN NO GOOGLE (só a pasta escondida do app no Drive)
// • PC (Electron): o login abre no navegador do computador e volta para o app
//   (o app guarda a chave de renovação, então fica conectado para sempre).
// • Site: login do Google por janelinha. A chave dura 1 hora; depois disso
//   ela é renovada no próximo clique (o Google exige um clique do usuário).
// • App do celular (APK): ainda não (precisa de um login nativo) — use o site.
// =========================================================
import { GOOGLE_DESKTOP_CLIENT_ID, GOOGLE_DESKTOP_CLIENT_SECRET, GOOGLE_SCOPE, GOOGLE_WEB_CLIENT_ID } from './googleConfig.js';
import { tx } from '../../i18n/index.jsx';

const ACC_KEY = 'orbe-cloud-v1'; // { connected, email, name }
const TOKEN_KEY = 'orbe-cloud-token'; // site: { t, exp }
const REFRESH_KEY = 'orbe-cloud-refresh'; // site com a função da Vercel: chave de renovação (fica conectado de vez)
const API = '/api/google-token';

// A função da Vercel está configurada? (no localhost e sem a variável: não → login de 1 hora)
let serverProbe = null;
const serverReady = () => {
  if (!serverProbe)
    serverProbe = fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then((r) => r.status === 400)
      .catch(() => false);
  return serverProbe;
};
let serverOk = false;
const callServer = async (payload) => {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(j.detail || j.error || `HTTP ${r.status}`);
    e.code = j.error;
    throw e;
  }
  return j;
};
const saveAccess = (j) => {
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ t: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 }));
  if (j.refresh_token) localStorage.setItem(REFRESH_KEY, j.refresh_token);
  return j.access_token;
};

const desktopCloud = () => (typeof window !== 'undefined' && window.orbeDesktop && window.orbeDesktop.cloud) || null;
const isNative = () => {
  const cap = typeof window !== 'undefined' ? window.Capacitor : null;
  return Boolean(cap && cap.isNativePlatform && cap.isNativePlatform());
};
export const cloudPlatform = () => (desktopCloud() ? 'desktop' : isNative() ? 'android' : 'web');
// celular: login nativo do Google (plugin GoogleDriveAuth, dentro do APK)
const androidAuth = () => (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.GoogleDriveAuth) || null;
export const cloudSupported = () => cloudPlatform() !== 'android' || Boolean(androidAuth());
// a chave do Google dura ~1 h; guarda por 50 min e pede outra em silêncio
const saveAndroidToken = (t) => {
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ t, exp: Date.now() + 50 * 60000 }));
  return t;
};
const androidToken = async (interactive) => {
  const a = androidAuth();
  try {
    const r = await a.authorize({ interactive: false, scope: GOOGLE_SCOPE });
    return saveAndroidToken(r.accessToken);
  } catch (e) {
    if (!interactive) return null;
    const r = await a.authorize({ interactive: true, scope: GOOGLE_SCOPE });
    return saveAndroidToken(r.accessToken);
  }
};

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
      reject(new Error(tx('Sem internet para falar com o Google.')));
    };
    document.head.appendChild(s);
  });
  return gisPromise;
};
let tokenClient = null;
let codeClient = null;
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
      if (w) w.reject(new Error(e && e.type === 'popup_closed' ? tx('Login cancelado.') : e && e.type === 'popup_failed_to_open' ? tx('O navegador bloqueou a janelinha do Google. Permita pop-ups para este site.') : tx('Não deu para entrar no Google.')));
    }
  });
  return tokenClient;
};
const ensureCodeClient = async () => {
  if (codeClient) return codeClient;
  const oauth2 = await loadGis();
  codeClient = oauth2.initCodeClient({
    client_id: GOOGLE_WEB_CLIENT_ID,
    scope: GOOGLE_SCOPE,
    ux_mode: 'popup',
    callback: async (r) => {
      const w = tokenWaiter;
      tokenWaiter = null;
      if (!w) return;
      if (!r || !r.code) return w.reject(new Error((r && (r.error_description || r.error)) || 'Login cancelado.'));
      try {
        w.resolve(saveAccess(await callServer({ code: r.code })));
      } catch (e) {
        w.reject(e);
      }
    },
    error_callback: (e) => {
      const w = tokenWaiter;
      tokenWaiter = null;
      if (w) w.reject(new Error(e && e.type === 'popup_closed' ? 'Login cancelado.' : 'Não deu para entrar no Google.'));
    }
  });
  return codeClient;
};
/** Prepara o login do site (carrega o script antes, para o clique abrir a janelinha na hora) */
export const preloadCloudAuth = () => {
  if (cloudPlatform() !== 'web') return;
  ensureTokenClient().catch(() => {});
  serverReady().then((ok) => {
    serverOk = ok;
    if (ok) ensureCodeClient().catch(() => {});
  });
};
// site com a função da Vercel: renova sozinho, sem janelinha
const webRefresh = async () => {
  const rt = localStorage.getItem(REFRESH_KEY);
  if (!rt) return null;
  try {
    return saveAccess(await callServer({ refresh_token: rt }));
  } catch (e) {
    if (e.code === 'invalid_grant') localStorage.removeItem(REFRESH_KEY);
    return null;
  }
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
      return reject(new Error(tx('Carregando o Google… toque de novo.')));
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
    if (!GOOGLE_DESKTOP_CLIENT_SECRET) throw new Error(tx('A nuvem no app de PC chega na próxima atualização. Por enquanto, conecte pelo site (orbeskill.vercel.app).'));
    const r = await d.signIn({ clientId: GOOGLE_DESKTOP_CLIENT_ID, clientSecret: GOOGLE_DESKTOP_CLIENT_SECRET, scope: GOOGLE_SCOPE });
    if (!r || !r.ok) throw new Error((r && r.error) || 'Não deu para entrar no Google.');
    return r.token;
  }
  if (!cloudSupported()) throw new Error(tx('Este app do celular está desatualizado: atualize para usar a nuvem.'));
  if (cloudPlatform() === 'android') {
    try {
      const r = await androidAuth().authorize({ interactive: true, scope: GOOGLE_SCOPE });
      return saveAndroidToken(r.accessToken);
    } catch (e) {
      throw new Error(/cancel/i.test(String(e && (e.code || e.message))) ? tx('Login cancelado.') : tx('Não deu para entrar no Google. {v1}', { v1: (e && e.message) || '' }).trim());
    }
  }
  if (serverOk && codeClient) {
    // login "de vez": o Google devolve um código, a função da Vercel troca pela chave de renovação
    return new Promise((resolve, reject) => {
      tokenWaiter = { resolve, reject };
      codeClient.requestCode();
    });
  }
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
  if (t) return t;
  if (cloudPlatform() === 'android') return androidToken(interactive);
  const r = await webRefresh();
  if (r || !interactive) return r;
  // função da Vercel ativa: aproveita o clique para passar a ficar conectado de vez
  if (serverOk && codeClient)
    return new Promise((resolve, reject) => {
      tokenWaiter = { resolve, reject };
      codeClient.requestCode();
    });
  return webRequest('');
}
export const cloudHasFreshToken = () => (desktopCloud() || (cloudPlatform() === 'android' && androidAuth()) ? true : Boolean(webStoredToken() || localStorage.getItem(REFRESH_KEY)));

export async function cloudSignOut() {
  const d = desktopCloud();
  try {
    if (d) await d.signOut();
    else if (cloudPlatform() === 'android') {
      const t = webStoredToken();
      if (t) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t)}`, { method: 'POST', mode: 'no-cors' }).catch(() => {});
    } else {
      const t = webStoredToken();
      if (t && window.google && window.google.accounts) window.google.accounts.oauth2.revoke(t, () => {});
    }
  } catch {
    /* ok */
  }
  const rt = localStorage.getItem(REFRESH_KEY);
  if (rt && window.google && window.google.accounts) window.google.accounts.oauth2.revoke(rt, () => {});
  localStorage.removeItem(REFRESH_KEY);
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
