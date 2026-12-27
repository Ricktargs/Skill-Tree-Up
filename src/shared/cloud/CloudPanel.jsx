// =========================================================
// ☁️ NUVEM — cartão nas Configurações + aviso flutuante
// =========================================================
import React, { useEffect, useState } from 'react';
import { ask, choose, inform } from '../Dialog.jsx';
import { cloudAccount, cloudPlatform, cloudSupported, preloadCloudAuth } from './cloudAuth.js';
import { applyCloudAndReload, cloudWipeRemote, cloudConnect, cloudDisconnect, cloudFirstSync, cloudStatus, listCloudSnapshots, onCloud, restoreCloudSnapshot, syncNow } from './cloudSync.js';
import { autoSnapshot } from '../autoBackup.js';
import { flushImageStore } from '../imageStore.js';
import './cloud.css';

export function useCloudStatus() {
  const [s, setS] = useState(cloudStatus());
  useEffect(() => onCloud(setS), []);
  return s;
}

const ago = (t) => {
  if (!t) return 'nunca';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return 'agora';
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  return new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};
const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Cartão "☁️ Nuvem no Google Drive" (Configurações) */
export function CloudCard({ click = () => {} }) {
  const st = useCloudStatus();
  const [, force] = useState(0);
  const [busy, setBusy] = useState('');
  const [snaps, setSnaps] = useState(null);
  const acc = cloudAccount();
  useEffect(() => {
    preloadCloudAuth();
    const t = setInterval(() => force((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);
  const run = async (what, fn) => {
    click();
    setBusy(what);
    try {
      await fn();
    } catch (e) {
      inform({ icon: '☁️', title: 'Não deu certo', message: (e && e.message) || String(e) });
    } finally {
      setBusy('');
      force((n) => n + 1);
    }
  };

  const connect = () =>
    run('connect', async () => {
      const info = await cloudConnect();
      let mode = 'merge';
      if (info.hasRemote) {
        mode = await choose({
          icon: '☁️',
          title: 'A nuvem já tem dados',
          message: `Conectado como ${info.email}.\nÚltima mudança na nuvem: ${info.remoteAt ? ago(info.remoteAt) : '—'}${info.remoteDev ? ` (${info.remoteDev})` : ''}.${info.remoteInfo ? `\n\nNa nuvem: ${info.remoteInfo}` : ''}${info.localInfo ? `\nNeste aparelho: ${info.localInfo}` : ''}\n\nO que fazer com os dados deste aparelho?`,
          options: [
            { value: 'merge', label: '🔀 Juntar os dois (recomendado)', hint: 'O que só existe aqui sobe; o que mudou nos dois lados fica com a versão da nuvem.' },
            { value: 'cloud', label: '⬇️ Trazer da nuvem', hint: 'Este aparelho fica igual à nuvem (o que só existe aqui sai).' },
            { value: 'device', label: '⬆️ Mandar este aparelho', hint: 'A nuvem fica igual a este aparelho.' }
          ]
        });
        if (!mode) {
          await cloudDisconnect();
          return;
        }
      }
      // segurança: uma cópia automática deste aparelho antes de mexer
      await autoSnapshot({ force: true }).catch(() => {});
      const r = await cloudFirstSync(mode);
      if (r && r.applied) {
        await inform({ icon: '☁️', title: 'Pronto! Nuvem conectada', message: 'Os dados da nuvem chegaram. O programa vai recarregar.' });
        await flushImageStore();
        window.location.reload();
        return;
      }
      inform({ icon: '☁️', title: 'Pronto! Nuvem conectada', message: `Tudo deste aparelho foi para o seu Google Drive (${info.email}).\n\nDaqui pra frente é sozinho: o que você mudar sobe em segundos, e o que mudar nos outros aparelhos chega quando você abrir o programa.` });
    });

  if (!cloudSupported())
    return (
      <div className="st-backup cl-card">
        <span className="st-backup-ico" aria-hidden="true">☁️</span>
        <div className="st-backup-text">
          <strong>Nuvem no Google Drive</strong>
          <small>Atualize o app do celular para usar a nuvem (ou use pelo site orbeskill.vercel.app).</small>
        </div>
      </div>
    );

  if (!acc)
    return (
      <div className="st-backup cl-card">
        <span className="st-backup-ico" aria-hidden="true">☁️</span>
        <div className="st-backup-text">
          <strong>Nuvem no Google Drive · grátis</strong>
          <small>Seus dados ficam numa pasta escondida do seu próprio Drive e circulam sozinhos entre o PC, o celular e o site. Sobe só o que mudou; fotos e áudios vão uma vez só. Sem precisar fazer backup.</small>
        </div>
        <div className="st-backup-btns">
          <button type="button" className="st-btn primary" onClick={connect} disabled={Boolean(busy)}>
            {busy === 'connect' ? '⏳ Conectando…' : '☁️ Conectar ao Google'}
          </button>
        </div>
      </div>
    );

  const state =
    st.state === 'syncing' || busy === 'sync'
      ? '⏳ Sincronizando…'
      : st.state === 'error'
        ? `⚠️ ${st.error}`
        : st.state === 'needs-click'
          ? '🔑 Toque em “Sincronizar agora” para continuar'
          : st.pending
            ? `📥 ${st.pending} mudança(s) de outro aparelho esperando`
            : st.retry
              ? `Sincronizado ${ago(st.lastSync)} · ${st.retry} arquivo(s) não baixaram, vou tentar de novo`
              : `✅ Sincronizado ${ago(st.lastSync)}`;
  return (
    <div className="st-backup cl-card on">
      <span className="st-backup-ico" aria-hidden="true">☁️</span>
      <div className="st-backup-text">
        <strong>Nuvem conectada</strong>
        <small>
          {acc.email || 'Google Drive'} · {cloudPlatform() === 'desktop' ? 'este PC' : cloudPlatform() === 'android' ? 'este celular' : 'este navegador'}
        </small>
        <small className={`cl-state ${st.state}`}>{state}</small>
        {snaps && (
          <div className="cl-snaps">
            <b>Cópias diárias na nuvem</b>
            {!snaps.length && <small>Nenhuma ainda (a primeira sai na próxima sincronização).</small>}
            {snaps.map((s) => (
              <div key={s.id} className="cl-snap">
                <span>{new Date(`${s.day}T12:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}{s.before ? ' (antes da troca)' : ''}</span>
                <small>{fmtSize(s.size)}</small>
                <button
                  type="button"
                  className="st-link"
                  onClick={() =>
                    run('restore', async () => {
                      if (!(await ask({ icon: '🛟', title: `Voltar tudo para ${s.day.split('-').reverse().join('/')}?`, message: 'Este aparelho e a nuvem voltam a ficar como estavam nesse dia (os outros aparelhos seguem). Antes, uma cópia automática deste aparelho é feita.', yes: 'Voltar', danger: true }))) return;
                      await autoSnapshot({ force: true }).catch(() => {});
                      await restoreCloudSnapshot(s.id);
                    })
                  }
                >
                  voltar para este dia
                </button>
              </div>
            ))}
            <button
              type="button"
              className="st-link cl-wipe"
              onClick={() =>
                run('wipe', async () => {
                  if (!(await ask({ icon: '🗑️', title: 'Apagar tudo da nuvem?', message: 'Apaga os dados e as cópias diárias guardados no seu Google Drive e desconecta. Os dados deste aparelho continuam aqui. Os outros aparelhos conectados param de sincronizar.', yes: 'Apagar da nuvem', danger: true }))) return;
                  const n = await cloudWipeRemote();
                  inform({ icon: '🗑️', title: 'Nuvem apagada', message: `${n} arquivo(s) apagado(s) do seu Google Drive.` });
                })
              }
            >
              🗑️ apagar tudo da nuvem
            </button>
          </div>
        )}
      </div>
      <div className="st-backup-btns">
        {st.pending > 0 ? (
          <button type="button" className="st-btn primary" onClick={() => run('sync', applyCloudAndReload)} disabled={Boolean(busy)}>
            📥 Atualizar agora
          </button>
        ) : (
          <button type="button" className="st-btn primary" onClick={() => run('sync', () => syncNow({ interactive: true }))} disabled={Boolean(busy) || st.state === 'syncing'}>
            🔄 Sincronizar agora
          </button>
        )}
        <button type="button" className="st-btn" onClick={() => (snaps ? setSnaps(null) : run('snaps', async () => setSnaps(await listCloudSnapshots())))} disabled={Boolean(busy)}>
          {busy === 'snaps' ? '⏳' : snaps ? 'Esconder cópias' : '🛟 Cópias na nuvem'}
        </button>
        <button
          type="button"
          className="st-btn"
          onClick={() =>
            run('off', async () => {
              if (!(await ask({ icon: '☁️', title: 'Desconectar a nuvem neste aparelho?', message: 'Os dados continuam aqui e na nuvem; só param de circular neste aparelho.', yes: 'Desconectar' }))) return;
              await cloudDisconnect();
            })
          }
          disabled={Boolean(busy)}
        >
          Desconectar
        </button>
      </div>
    </div>
  );
}

/** Aviso flutuante: novidades de outro aparelho / precisa de um toque (site) */
export function CloudBanner() {
  const st = useCloudStatus();
  const [busy, setBusy] = useState(false);
  const [hideErr, setHideErr] = useState('');
  const [hideClick, setHideClick] = useState(false); // ✕ no "Toque para continuar": some até abrir o programa de novo
  if (!cloudAccount()) return null;
  const go = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      inform({ icon: '☁️', title: 'Não deu certo', message: (e && e.message) || String(e) });
    } finally {
      setBusy(false);
    }
  };
  if (st.pending > 0)
    return (
      <div className="cl-banner">
        <span>☁️ Chegaram mudanças de outro aparelho</span>
        <button type="button" onClick={() => go(applyCloudAndReload)} disabled={busy}>
          {busy ? '⏳' : 'Atualizar'}
        </button>
      </div>
    );
  if (st.state === 'needs-click' && !hideClick)
    return (
      <div className="cl-banner soft">
        <span>☁️ Toque para continuar sincronizando</span>
        <button type="button" onClick={() => go(() => syncNow({ interactive: true }))} disabled={busy}>
          {busy ? '⏳' : 'Sincronizar'}
        </button>
        <button type="button" className="x" onClick={() => setHideClick(true)} title="Esconder este aviso (dá para sincronizar depois nas Configurações)" aria-label="Fechar">
          ✕
        </button>
      </div>
    );
  if (st.state === 'error' && st.error && hideErr !== st.error)
    return (
      <div className="cl-banner err">
        <span>☁️ {st.error}</span>
        <button type="button" onClick={() => go(() => syncNow({ interactive: true }))} disabled={busy}>
          Tentar de novo
        </button>
        <button type="button" className="x" onClick={() => setHideErr(st.error)} aria-label="Fechar">
          ✕
        </button>
      </div>
    );
  return null;
}
