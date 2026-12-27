// =========================================================
// JANELINHA SOLTA NO DESKTOP (app de PC)
// Mostra um Pomodoro, timer ou alarme que você "fixou fora do programa",
// com a MESMA cara da janelinha de dentro do programa. Quem conta o tempo
// é o programa principal: aqui só desenha o que ele manda e devolve os
// botões apertados. Arrastar: qualquer lugar. Tamanho: pelas bordas (tudo
// cresce junto). Botão direito: menu.
// =========================================================
import React, { useEffect, useState } from 'react';
import './popout.css';
import { tx } from '../i18n/index.jsx';

const api = () => (window.orbeDesktop && window.orbeDesktop.popout) || null;

const fmt = (total) => {
  const t = Math.max(0, Math.round(total));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
};

// tamanho "normal" da janelinha (igual à de dentro); maior que isso: tudo aumenta junto
const BASE = { timer: [172, 74], alarm: [172, 80], ringing: [250, 64] };

export default function PopoutApp() {
  const [data, setData] = useState(null);
  const [, setTick] = useState(0);
  const [win, setWin] = useState({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    const a = api();
    const onResize = () => setWin({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    if (!a) return () => window.removeEventListener('resize', onResize);
    const off = a.onData((d) => setData(d));
    a.ready();
    const t = setInterval(() => setTick((n) => n + 1), 250);
    return () => {
      off();
      clearInterval(t);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    if (data && data.title) document.title = `${data.emoji || ''} ${data.title} · ORBE-G`.trim();
  }, [data && data.title, data && data.emoji]);

  const act = (action) => {
    const a = api();
    if (a) a.act(action);
  };

  if (!data) return <div className="pp-wait">⏳</div>;

  const ringing = data.state === 'ringing';
  const running = data.state === 'running';
  const left = ringing ? 0 : typeof data.endAt === 'number' ? (data.endAt - Date.now()) / 1000 : data.remaining || 0;
  const total = data.total || 0;
  const progress = ringing ? 1 : total > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 0;
  const theme = data.theme || {};
  const [bw, bh] = BASE[ringing ? 'ringing' : data.kind === 'alarm' ? 'alarm' : 'timer'];
  const z = Math.max(0.5, Math.min(win.w / bw, win.h / bh));

  return (
    <div
      className={`pp-float ${data.state || ''} ${data.kind || 'timer'}`}
      style={{
        '--pp-bg': theme.bg || '#121927',
        '--pp-accent': theme.accent || '#38bdf8',
        '--pp-border': theme.border || '#334155',
        zoom: z,
        width: win.w / z,
        height: win.h / z
      }}
    >
      {ringing ? (
        // tocando: igual ao aviso de dentro (⏰ Acabou! · +5 min · Parar)
        <div className="pp-ring">
          <span className="pp-bell" aria-hidden="true">
            ⏰
          </span>
          <div className="pp-ring-text">
            <b>{data.ringText || tx('Acabou!')}</b>
            <span>
              {data.emoji} {data.title}
            </span>
          </div>
          <button type="button" className="pp-btn ghost-btn" onClick={() => act('snooze')}>
            {tx('+5 min')}
          </button>
          <button type="button" className="pp-btn primary" onClick={() => act('stop')}>
            {tx('Parar')}
          </button>
        </div>
      ) : (
        <>
          <div className="pp-head">
            <span className="pp-title">
              {data.emoji} {data.title}
            </span>
            <button type="button" className="pp-mini ghost" title={tx('Voltar para dentro do programa')} onClick={() => act('back')}>
              ↩
            </button>
          </div>
          <div className="pp-body">
            <span className="pp-time">{fmt(left)}</span>
            {data.kind !== 'alarm' && (
              <div className="pp-controls">
                {running ? (
                  <button type="button" className="pp-mini" title={tx('Pausar')} onClick={() => act('pause')}>
                    ⏸
                  </button>
                ) : (
                  <button type="button" className="pp-mini play" title={tx('Iniciar')} onClick={() => act('play')}>
                    ▶
                  </button>
                )}
                <button type="button" className="pp-mini" title={tx('Reiniciar')} onClick={() => act('reset')}>
                  ↺
                </button>
              </div>
            )}
          </div>
          {data.kind === 'alarm' && data.sub && <small className="pp-sub">{data.sub}</small>}
          {data.kind !== 'alarm' && <div className="pp-bar" style={{ width: `${progress * 100}%` }} />}
        </>
      )}
    </div>
  );
}
