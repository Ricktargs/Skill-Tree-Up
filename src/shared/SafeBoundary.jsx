// =========================================================
// 🛡️ PROTEÇÃO CONTRA "TELA BRANCA"
// Se um modo/janela der erro, só ele mostra um aviso (com "Tentar de novo"
// e "Recarregar") — o resto do programa continua funcionando.
// Os erros ficam guardados em localStorage "orbe-error-log" (os 30 últimos,
// só neste aparelho) para dar para ver depois o que aconteceu.
// =========================================================
import React from 'react';
import { tx } from '../i18n/index.jsx';
import './SafeBoundary.css';

const LOG_KEY = 'orbe-error-log';
export function logError(where, err, extra = '') {
  try {
    const list = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
    list.push({ at: new Date().toISOString(), where, msg: String((err && err.message) || err).slice(0, 400), stack: String((err && err.stack) || '').slice(0, 1200), extra: String(extra).slice(0, 600), v: typeof window !== 'undefined' ? window.__ORBE_VERSION__ || '' : '' });
    localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(-30)));
  } catch {
    /* sem espaço: ignora */
  }
}
export const readErrorLog = () => {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
  } catch {
    return [];
  }
};

/** Erros soltos (fora do React) também vão para o registro */
let installed = false;
export function installErrorLog() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => e && e.error && logError('janela', e.error));
  window.addEventListener('unhandledrejection', (e) => logError('promessa', e && e.reason));
}

export default class SafeBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { err: null, copied: false };
  }
  static getDerivedStateFromError(err) {
    return { err };
  }
  componentDidCatch(err, info) {
    logError(this.props.name || 'modo', err, info && info.componentStack);
  }
  render() {
    const { err, copied } = this.state;
    if (!err) return this.props.children;
    const name = tx(this.props.name || 'Esta parte');
    const details = `${name}: ${String((err && err.message) || err)}\n${String((err && err.stack) || '').split('\n').slice(0, 6).join('\n')}`;
    return (
      <div className={`sb-box ${this.props.inline ? 'inline' : ''}`} role="alert">
        <div className="sb-card">
          <span className="sb-ico">⚠️</span>
          <b>{tx('{name} encontrou um erro', { name })}</b>
          <p>{tx('O resto do programa continua funcionando e seus dados estão salvos. Tente de novo; se repetir, recarregue.')}</p>
          <code>{String((err && err.message) || err).slice(0, 160)}</code>
          <div className="sb-btns">
            <button type="button" className="primary" onClick={() => this.setState({ err: null })}>
              {tx('Tentar de novo')}
            </button>
            <button type="button" onClick={() => window.location.reload()}>
              {tx('Recarregar')}
            </button>
            {this.props.onClose && (
              <button type="button" onClick={() => (this.setState({ err: null }), this.props.onClose())}>
                {tx('Fechar')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                try {
                  navigator.clipboard.writeText(details);
                  this.setState({ copied: true });
                } catch {
                  /* ok */
                }
              }}
            >
              {tx(copied ? '✓ Copiado' : 'Copiar detalhes')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
