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
import RtIcon from '../../rotinas/RtIcon.jsx';
import { tx, getLocale } from '../../i18n/index.jsx';

export function useCloudStatus() {
  const [s, setS] = useState(cloudStatus());
  useEffect(() => onCloud(setS), []);
  return s;
}

/** Roda uma ação da nuvem: mostra qual está rodando e avisa se der errado. */
function useCloudRun(click) {
  const [busy, setBusy] = useState('');
  const run = async (what, fn) => {
    click();
    setBusy(what);
    try {
      await fn();
    } catch (e) {
      inform({ icon: '☁️', title: tx('Não deu certo'), message: (e && e.message) || String(e) });
    } finally {
      setBusy('');
    }
  };
  return [busy, run];
}

const ago = (t) => {
  if (!t) return 'nunca';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return 'agora';
  if (s < 3600) return tx('há {v1} min', { v1: Math.round(s / 60) });
  if (s < 86400) return tx('há {v1} h', { v1: Math.round(s / 3600) });
  return new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};
const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Cartão "Nuvem no Google Drive" (Configurações): só o estado e o Sincronizar; o resto fica no CloudMore */
export function CloudCard({ click = () => {} }) {
  const st = useCloudStatus();
  const [, force] = useState(0);
  const [busy, run] = useCloudRun(click);
  const acc = cloudAccount();
  useEffect(() => {
    preloadCloudAuth();
    const t = setInterval(() => force((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);
  const connect = () =>
    run('connect', async () => {
      const info = await cloudConnect();
      let mode = 'merge';
      if (info.hasRemote) {
        mode = await choose({
          icon: '☁️',
          title: tx('A nuvem já tem dados'),
          message: tx('Conectado como {email}.\nÚltima mudança na nuvem: {v2}{v3}.{v4}{v5}\n\nO que fazer com os dados deste aparelho?', { email: info.email, v2: info.remoteAt ? ago(info.remoteAt) : '—', v3: info.remoteDev ? ` (${info.remoteDev})` : '', v4: info.remoteInfo ? tx('\n\nNa nuvem: {remoteInfo}', { remoteInfo: info.remoteInfo }) : '', v5: info.localInfo ? tx('\nNeste aparelho: {localInfo}', { localInfo: info.localInfo }) : '' }),
          options: [
            { value: 'merge', label: tx('🔀 Juntar os dois (recomendado)'), hint: tx('O que só existe aqui sobe; o que mudou nos dois lados fica com a versão da nuvem.') },
            { value: 'cloud', label: tx('⬇️ Trazer da nuvem'), hint: tx('Este aparelho fica igual à nuvem (o que só existe aqui sai).') },
            { value: 'device', label: tx('⬆️ Mandar este aparelho'), hint: tx('A nuvem fica igual a este aparelho.') }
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
        await inform({ icon: '☁️', title: tx('Pronto! Nuvem conectada'), message: tx('Os dados da nuvem chegaram. O programa vai recarregar.') });
        await flushImageStore();
        window.location.reload();
        return;
      }
      inform({ icon: '☁️', title: tx('Pronto! Nuvem conectada'), message: tx('Tudo deste aparelho foi para o seu Google Drive ({email}).\n\nDaqui pra frente é sozinho: o que você mudar sobe em segundos, e o que mudar nos outros aparelhos chega quando você abrir o programa.', { email: info.email }) });
    });

  if (!cloudSupported())
    return (
      <div className="st-backup cl-card">
        <span className="st-backup-ico" aria-hidden="true"><RtIcon name="cloud" size={20} /></span>
        <div className="st-backup-text">
          <strong>{tx('Nuvem no Google Drive')}</strong>
          <small>{tx('Atualize o app do celular para usar a nuvem (ou use pelo site orbeskill.vercel.app).')}</small>
        </div>
      </div>
    );

  if (!acc)
    return (
      <div className="st-backup cl-card">
        <span className="st-backup-ico" aria-hidden="true"><RtIcon name="cloud" size={20} /></span>
        <div className="st-backup-text">
          <strong>{tx('Nuvem no Google Drive · grátis')}</strong>
          <small>{tx('Seus dados ficam numa pasta escondida do seu próprio Drive e circulam sozinhos entre o PC, o celular e o site. Sobe só o que mudou; fotos e áudios vão uma vez só. Sem precisar fazer backup.')}</small>
        </div>
        <div className="st-backup-btns">
          <button type="button" className="st-btn primary" onClick={connect} disabled={Boolean(busy)}>
            <RtIcon name={busy === 'connect' ? 'hourglass' : 'cloud'} size={15} /> {busy === 'connect' ? tx('Conectando…') : tx('Conectar ao Google')}
          </button>
        </div>
      </div>
    );

  // [ícone, texto]
  const [ic, state] =
    st.state === 'syncing' || busy === 'sync'
      ? ['hourglass', tx('Sincronizando…')]
      : st.state === 'error'
        ? ['alert', st.error]
        : st.state === 'needs-click'
          ? ['key', tx('Toque em “Sincronizar agora” para continuar')]
          : st.pending
            ? ['download', tx('{v1} mudança(s) de outro aparelho esperando', { v1: st.pending })]
            : st.retry
              ? ['alert', tx('Sincronizado {v1} · {v2} arquivo(s) não baixaram, vou tentar de novo', { v1: ago(st.lastSync), v2: st.retry })]
              : ['check', tx('Sincronizado {v1}', { v1: ago(st.lastSync) })];
  return (
    <div className="st-backup cl-card on">
      <span className="st-backup-ico" aria-hidden="true"><RtIcon name="cloud" size={20} /></span>
      <div className="st-backup-text">
        <strong>{tx('Nuvem conectada')}</strong>
        <small>
          {acc.email || tx('Google Drive')} · {cloudPlatform() === 'desktop' ? tx('este PC') : cloudPlatform() === 'android' ? tx('este celular') : tx('este navegador')}
        </small>
        <small className={`cl-state ${st.state}`}>
          <RtIcon name={ic} size={13} /> {state}
        </small>
      </div>
      <div className="st-backup-btns">
        {st.pending > 0 ? (
          <button type="button" className="st-btn primary" onClick={() => run('sync', applyCloudAndReload)} disabled={Boolean(busy)}>
            <RtIcon name="download" size={15} /> {tx('Atualizar agora')}
          </button>
        ) : (
          <button type="button" className="st-btn primary" onClick={() => run('sync', () => syncNow({ interactive: true }))} disabled={Boolean(busy) || st.state === 'syncing'}>
            <RtIcon name="refresh" size={15} /> {tx('Sincronizar agora')}
          </button>
        )}
      </div>
    </div>
  );
}

/** O resto da nuvem, dentro do "Mais": cópias diárias e desconectar */
export function CloudMore({ click = () => {} }) {
  useCloudStatus(); // some da lista ao desconectar
  const [busy, run] = useCloudRun(click);
  const [snaps, setSnaps] = useState(null);
  if (!cloudSupported() || !cloudAccount()) return null;
  return (
    <div className="st-backup cl-more">
      <span className="st-backup-ico" aria-hidden="true"><RtIcon name="copies" size={18} /></span>
      <div className="st-backup-text">
        <strong>{tx('Cópias na nuvem')}</strong>
        <small>{tx('Uma por dia, guardadas no seu Google Drive.')}</small>
        {snaps && (
          <div className="cl-snaps">
            <b>{tx('Cópias diárias na nuvem')}</b>
            {!snaps.length && <small>{tx('Nenhuma ainda (a primeira sai na próxima sincronização).')}</small>}
            {snaps.map((s) => (
              <div key={s.id} className="cl-snap">
                <span>{new Date(`${s.day}T12:00`).toLocaleDateString(getLocale(), { weekday: 'short', day: '2-digit', month: '2-digit' })}{s.before ? tx(' (antes da troca)') : ''}</span>
                <small>{fmtSize(s.size)}</small>
                <button
                  type="button"
                  className="st-link"
                  onClick={() =>
                    run('restore', async () => {
                      if (!(await ask({ icon: '🛟', title: tx('Voltar tudo para {v1}?', { v1: s.day.split('-').reverse().join('/') }), message: tx('Este aparelho e a nuvem voltam a ficar como estavam nesse dia (os outros aparelhos seguem). Antes, uma cópia automática deste aparelho é feita.'), yes: tx('Voltar'), danger: true }))) return;
                      await autoSnapshot({ force: true }).catch(() => {});
                      await restoreCloudSnapshot(s.id);
                    })
                  }
                >
                  {tx('voltar para este dia')}
                </button>
              </div>
            ))}
            <button
              type="button"
              className="st-link cl-wipe"
              onClick={() =>
                run('wipe', async () => {
                  if (!(await ask({ icon: '🗑️', title: tx('Apagar tudo da nuvem?'), message: tx('Apaga os dados e as cópias diárias guardados no seu Google Drive e desconecta. Os dados deste aparelho continuam aqui. Os outros aparelhos conectados param de sincronizar.'), yes: tx('Apagar da nuvem'), danger: true }))) return;
                  const n = await cloudWipeRemote();
                  inform({ icon: '🗑️', title: tx('Nuvem apagada'), message: tx('{n} arquivo(s) apagado(s) do seu Google Drive.', { n }) });
                })
              }
            >
              <RtIcon name="trash" size={13} /> {tx('apagar tudo da nuvem')}
            </button>
          </div>
        )}
      </div>
      <div className="st-backup-btns">
        <button type="button" className="st-btn" onClick={() => (snaps ? setSnaps(null) : run('snaps', async () => setSnaps(await listCloudSnapshots())))} disabled={Boolean(busy)}>
          <RtIcon name={busy === 'snaps' ? 'hourglass' : 'copies'} size={15} /> {snaps ? tx('Esconder cópias') : tx('Ver cópias')}
        </button>
        <button
          type="button"
          className="st-btn"
          onClick={() =>
            run('off', async () => {
              if (!(await ask({ icon: '☁️', title: tx('Desconectar a nuvem neste aparelho?'), message: tx('Os dados continuam aqui e na nuvem; só param de circular neste aparelho.'), yes: tx('Desconectar') }))) return;
              await cloudDisconnect();
            })
          }
          disabled={Boolean(busy)}
        >
          <RtIcon name="cutLink" size={15} /> {tx('Desconectar')}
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
      inform({ icon: '☁️', title: tx('Não deu certo'), message: (e && e.message) || String(e) });
    } finally {
      setBusy(false);
    }
  };
  if (st.pending > 0)
    return (
      <div className="cl-banner">
        <span>{tx('☁️ Chegaram mudanças de outro aparelho')}</span>
        <button type="button" onClick={() => go(applyCloudAndReload)} disabled={busy}>
          {busy ? '⏳' : tx('Atualizar')}
        </button>
      </div>
    );
  if (st.state === 'needs-click' && !hideClick)
    return (
      <div className="cl-banner soft">
        <span>{tx('☁️ Toque para continuar sincronizando')}</span>
        <button type="button" onClick={() => go(() => syncNow({ interactive: true }))} disabled={busy}>
          {busy ? '⏳' : tx('Sincronizar')}
        </button>
        <button type="button" className="x" onClick={() => setHideClick(true)} title={tx('Esconder este aviso (dá para sincronizar depois nas Configurações)')} aria-label={tx('Fechar')}>
          ✕
        </button>
      </div>
    );
  if (st.state === 'error' && st.error && hideErr !== st.error)
    return (
      <div className="cl-banner err">
        <span>☁️ {st.error}</span>
        <button type="button" onClick={() => go(() => syncNow({ interactive: true }))} disabled={busy}>
          {tx('Tentar de novo')}
        </button>
        <button type="button" className="x" onClick={() => setHideErr(st.error)} aria-label={tx('Fechar')}>
          ✕
        </button>
      </div>
    );
  return null;
}
