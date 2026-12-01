// =========================================================
// JANELINHA SOLTA NO DESKTOP (app de PC)
// Mostra um Pomodoro, timer ou alarme que você "fixou fora do programa".
// Quem conta o tempo é o programa principal: aqui só desenha o que ele manda
// e devolve os botões apertados. Arrastar: qualquer lugar da janela.
// Mudar o tamanho: pelas bordas. Botão direito: menu.
// =========================================================
import React, { useEffect, useState } from 'react';
import './popout.css';

const api = () => (window.orbeDesktop && window.orbeDesktop.popout) || null;

const fmt = (total) => {
  const t = Math.max(0, Math.round(total));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
};

export default function PopoutApp() {
  const [data, setData] = useState(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    const a = api();
    if (!a) return undefined;
    const off = a.onData((d) => setData(d));
    a.ready();
    const t = setInterval(() => setTick((n) => n + 1), 250);
    return () => {
      off();
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    if (data && data.title) document.title = `${data.emoji || ''} ${data.title} · ORBE-G`.trim();
  }, [data && data.title, data && data.emoji]);

  const act = (action) => {
    const a = api();
    if (a) a.act(action);
  };

  if (!data) {
    return <div className="pp-root pp-wait">⏳</div>;
  }

  const ringing = data.state === 'ringing';
  const running = data.state === 'running';
  const left = ringing ? 0 : typeof data.endAt === 'number' ? (data.endAt - Date.now()) / 1000 : data.remaining || 0;
  const total = data.total || 0;
  const progress = ringing ? 1 : total > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 0;
  const theme = data.theme || {};

  return (
    <div
      className={`pp-root ${data.kind || 'timer'} ${data.state || ''}`}
      style={{ '--pp-bg': theme.bg || '#121927', '--pp-accent': theme.accent || '#38bdf8', '--pp-border': theme.border || '#334155' }}
    >
      <div className="pp-head">
        <span className="pp-title">
          {data.emoji} {data.title}
        </span>
        <button type="button" className="pp-x" title="Voltar para dentro do programa" onClick={() => act('back')}>
          ↩
        </button>
      </div>
      <div className="pp-time">{ringing ? data.ringText || 'Acabou!' : fmt(left)}</div>
      {data.sub && !ringing && <div className="pp-sub">{data.sub}</div>}
      <div className="pp-actions">
        {ringing ? (
          <>
            <button type="button" onClick={() => act('snooze')}>
              +5 min
            </button>
            <button type="button" className="primary" onClick={() => act('stop')}>
              Parar
            </button>
          </>
        ) : data.kind === 'alarm' ? null : (
          <>
            {running ? (
              <button type="button" title="Pausar" onClick={() => act('pause')}>
                ⏸
              </button>
            ) : (
              <button type="button" className="primary" title="Iniciar" onClick={() => act('play')}>
                ▶
              </button>
            )}
            <button type="button" title="Reiniciar" onClick={() => act('reset')}>
              ↺
            </button>
          </>
        )}
      </div>
      <div className="pp-bar" style={{ width: `${progress * 100}%` }} />
    </div>
  );
}
