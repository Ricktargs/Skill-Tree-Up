// =========================================================
// ☁️ Vercel (grátis): renova a chave do Google para o SITE ficar conectado de vez
// O site manda o "código" do login (1ª vez) ou a chave de renovação; aqui junta
// com a chave secreta do cliente Web (variável GOOGLE_WEB_CLIENT_SECRET na Vercel)
// e pede ao Google uma chave nova. Não guarda nada.
// Sem a variável configurada, responde 501 e o site usa o login de 1 hora.
// =========================================================
const CLIENT_ID = '912706513763-s7to5qfv21v5pbqmgms7mqun5acd0l5q.apps.googleusercontent.com';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const secret = process.env.GOOGLE_WEB_CLIENT_SECRET;
  if (!secret) return res.status(501).json({ error: 'not_configured' });
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  const { code, refresh_token: refresh } = body || {};
  const params = { client_id: CLIENT_ID, client_secret: secret };
  if (typeof code === 'string' && code.length < 2048) Object.assign(params, { code, grant_type: 'authorization_code', redirect_uri: 'postmessage' });
  else if (typeof refresh === 'string' && refresh.length < 2048) Object.assign(params, { refresh_token: refresh, grant_type: 'refresh_token' });
  else return res.status(400).json({ error: 'bad_request' });
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString() });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(r.status === 400 ? 400 : 502).json({ error: j.error || 'google', detail: j.error_description || '' });
    return res.status(200).json({ access_token: j.access_token, expires_in: j.expires_in, refresh_token: j.refresh_token || null });
  } catch {
    return res.status(502).json({ error: 'network' });
  }
}
