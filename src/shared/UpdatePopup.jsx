// =========================================================
// AVISO DE ATUALIZAÇÃO (discreto, no canto)
// Quando sai versão nova, aparece um cartãozinho ao abrir o programa:
// "Atualizar" ou "Depois". "Depois" esconde até a próxima versão nova
// (ou até abrir de novo amanhã). Nada pisca nem cobre a tela.
// =========================================================
import React, { useEffect, useState } from 'react';
import { tx } from '../i18n/index.jsx';
import { APP_VERSION, PLATFORM, hasUpdate, installUpdate, useUpdate } from './updater.js';
import { setReleaseNotesOpen } from './ReleaseNotes.jsx';
import { desktop, isDesktopApp } from './desktop.js';
import { ask, inform } from './Dialog.jsx';
import './UpdatePopup.css';

const KEY = 'orbe-update-later-v1';
// dia LOCAL (o toISOString é UTC: depois das 21h no Brasil já virava "amanhã")
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const laterFor = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
};

// 🧹 versão ANTIGA do ORBE-G instalada em outra pasta (ela podia abrir no lugar da nova)
const OLD_KEY = 'orbe-old-install-later-v1';
function useOldInstallCheck() {
  useEffect(() => {
    if (!isDesktopApp || !desktop || !desktop.oldInstalls) return undefined;
    const t = setTimeout(async () => {
      let list = [];
      try {
        list = (await desktop.oldInstalls()) || [];
      } catch {
        return;
      }
      let later = {};
      try {
        later = JSON.parse(localStorage.getItem(OLD_KEY) || '{}') || {};
      } catch {
        later = {};
      }
      const it = list.find((x) => !later[x.id] || Date.now() - later[x.id] > 3 * 86400000);
      if (!it) return;
      const ok = await ask({
        icon: '🧹',
        title: tx('Versão antiga do ORBE-G encontrada'),
        message: `${tx('Tem outra instalação do ORBE-G neste PC')}${it.version ? ` (v${it.version})` : ''}:\n${it.dir}\n\n${tx('Ela pode abrir no lugar desta versão (com o ícone e as funções antigas). Remover a versão antiga? Seus dados ficam guardados.')}${it.allUsers ? `\n\n${tx('O Windows vai pedir permissão, porque ela foi instalada para todos os usuários.')}` : ''}`,
        yes: tx('Remover versão antiga'),
        no: tx('Agora não')
      });
      if (!ok) {
        try {
          localStorage.setItem(OLD_KEY, JSON.stringify({ ...later, [it.id]: Date.now() }));
        } catch {
          /* ok */
        }
        return;
      }
      inform({ title: tx('Removendo a versão antiga…'), message: tx('Se o Windows pedir permissão, clique em Sim.') });
      const r = await desktop.removeOldInstall(it.id);
      if (r && r.ok) inform({ title: tx('Versão antiga removida'), message: tx('Pronto! Daqui para frente só esta versão abre.') });
      else if (r && r.cancelled) inform({ title: tx('A versão antiga continua'), message: tx('O Windows não deu permissão (ou a pergunta foi cancelada). O aviso aparece de novo da próxima vez que abrir o programa.') });
      else inform({ title: tx('Não deu para remover'), message: `${tx('Remova pelo Windows: Configurações → Aplicativos → ORBE-G')} ${it.version ? `(v${it.version})` : ''}.` });
    }, 7000);
    return () => clearTimeout(t);
  }, []);
}

export default function UpdatePopup() {
  useOldInstallCheck();
  const st = useUpdate();
  const [hidden, setHidden] = useState(false);
  const [ready, setReady] = useState(false);
  const version = st.version || '';

  // espera a abertura (splash) terminar antes de aparecer
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 4500);
    return () => clearTimeout(t);
  }, []);

  const downloading = st.status === 'downloading';
  // baixando sozinho em segundo plano também aparece (com a barrinha)
  if (!ready || hidden || !(hasUpdate(st) || downloading)) return null;
  const later = laterFor();
  if (later && later.version === version && later.day === today()) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ version, day: today() }));
    } catch {
      /* sem armazenamento: some só agora */
    }
    setHidden(true);
  };
  const readyToInstall = st.status === 'ready';
  const pct = Math.max(0, Math.min(100, Math.round(st.progress || 0)));
  const label = PLATFORM === 'web' ? tx('Recarregar') : readyToInstall ? tx('Reiniciar e atualizar') : tx('Atualizar');

  return (
    <div className="upd-pop" role="status" aria-live="polite">
      <span className="upd-ico" aria-hidden="true">✨</span>
      <div className="upd-text">
        <b>{downloading ? tx('Baixando a nova versão…') : readyToInstall ? tx('Nova versão pronta') : tx('Nova versão disponível')}</b>
        <small>
          {version && version !== 'nova' ? `v${APP_VERSION} → v${version}` : tx('Uma versão mais nova do ORBE-G já saiu.')}
          {downloading ? ` · ${pct}%` : ''}
        </small>
        <button type="button" className="upd-news" onClick={() => setReleaseNotesOpen(true)}>
          {tx('Ver o que mudou')}
        </button>
        {downloading && (
          <span className="upd-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <i style={{ width: `${pct}%` }} />
          </span>
        )}
      </div>
      <div className="upd-actions">
        <button type="button" className="upd-later" onClick={dismiss}>
          {tx('Depois')}
        </button>
        <button type="button" className="upd-go" disabled={downloading} onClick={() => installUpdate()}>
          {downloading ? `${pct}%` : label}
        </button>
      </div>
      <button type="button" className="upd-x" onClick={dismiss} aria-label={tx('Fechar')}>
        ✕
      </button>
    </div>
  );
}
