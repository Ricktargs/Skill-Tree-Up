// =========================================================
// TROCAR OS COMANDOS DO SANTUÁRIO (Configurações › Santuário)
// Uma linha por ação: a tecla e o botão do controle. Clique em um,
// aperte o novo e pronto; se já estava em uso, os dois trocam de lugar.
// =========================================================
import { useEffect, useState } from 'react';
import { tx } from '../i18n/index.jsx';
import { ACTIONS, PAD_NAMES, grabKey, keyAllowed, keyName, keyOf, padName, padOf, resetControls, setBinding, setPadBusy, useControls } from './controls.js';
import './ControlsPanel.css';

const padsOn = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected);
const down = () => padsOn().flatMap((p) => p.buttons.map((b, i) => (b.pressed || b.value > 0.45 ? i : -1))).filter((i) => i >= 0 && i < PAD_NAMES.length);

function usePadConnected() {
  const [on, setOn] = useState(() => padsOn().length > 0);
  useEffect(() => {
    const look = () => setOn(padsOn().length > 0);
    window.addEventListener('gamepadconnected', look);
    window.addEventListener('gamepaddisconnected', look);
    return () => {
      window.removeEventListener('gamepadconnected', look);
      window.removeEventListener('gamepaddisconnected', look);
    };
  }, []);
  return on;
}

export default function ControlsPanel() {
  const { state } = useControls();
  const [pick, setPick] = useState(null); // { kind: 'key' | 'pad', id }
  const [msg, setMsg] = useState('');
  const connected = usePadConnected();
  const changed = Object.keys(state.key).length + Object.keys(state.pad).length > 0;

  // esperando a tecla ou o botão novo
  useEffect(() => {
    if (!pick) return undefined;
    const done = () => setPick(null);
    // Esc ou um clique fora desiste
    const dropKey = grabKey((code) => {
      if (code === null) return done();
      if (pick.kind === 'pad') return undefined;
      if (!keyAllowed(code)) return setMsg('Essa tecla já tem outro uso no programa. Tente outra.');
      setBinding('key', pick.id, code);
      return done();
    });
    const away = (e) => !(e.target.closest && e.target.closest('.ct-key.on')) && done();
    window.addEventListener('pointerdown', away, true);
    let raf = 0;
    if (pick.kind === 'pad') {
      setPadBusy(true);
      let old = down(); // o que já estava apertado (o A do clique) não conta
      const look = () => {
        const now = down();
        const fresh = now.find((b) => !old.includes(b));
        old = now;
        if (fresh === undefined) return void (raf = requestAnimationFrame(look));
        setBinding('pad', pick.id, fresh);
        // só devolve o controle ao jogo depois de soltar o botão
        const free = () => (down().length ? setTimeout(free, 60) : (setPadBusy(false), done()));
        free();
      };
      raf = requestAnimationFrame(look);
    }
    return () => {
      dropKey();
      cancelAnimationFrame(raf);
      setPadBusy(false);
      window.removeEventListener('pointerdown', away, true);
    };
  }, [pick]);

  const start = (kind, id) => {
    setMsg('');
    setPick((p) => (p && p.kind === kind && p.id === id ? null : { kind, id }));
  };
  const cell = (kind, a) => {
    const on = pick && pick.kind === kind && pick.id === a.id;
    const n = padOf(a.id, state);
    const name = kind === 'key' ? tx(keyName(keyOf(a.id, state))) : a.id === 'run' && n < 0 ? tx('analógico 2x') : padName(n);
    const own = state[kind][a.id] !== undefined;
    return (
      <button type="button" className={`ct-key ${on ? 'on' : ''} ${own ? 'own' : ''} ${kind === 'pad' && n >= 0 && n < 4 ? `b${n}` : ''}`} aria-label={`${tx(a.name)}: ${name}`} onClick={() => start(kind, a.id)}>
        {on ? tx(kind === 'key' ? 'Aperte a tecla' : 'Aperte o botão') : name}
        {!on && kind === 'pad' && a.hold && n >= 0 && <small>{tx('segurar')}</small>}
      </button>
    );
  };

  return (
    <section className="ct-panel">
      <div className="ct-top">
        <div>
          <strong>{tx('Teclas e controle do Santuário')}</strong>
          <span>{tx(connected ? 'Controle conectado' : 'Para usar o controle, conecte e aperte qualquer botão dele')}</span>
        </div>
        <button type="button" className="st-btn" disabled={!changed} onClick={() => { setPick(null); setMsg(''); resetControls(); }}>
          {tx('Voltar ao padrão')}
        </button>
      </div>
      <p className="ct-msg" role="status">{tx(msg || (pick ? 'Esc ou um clique fora cancela' : 'Clique em uma tecla ou botão para trocar. Se já estiver em uso, os dois trocam de lugar.'))}</p>
      <div className="ct-grid" role="table" aria-label={tx('Teclas e controle do Santuário')}>
        <b>{tx('Ação')}</b>
        <b>{tx('Teclado')}</b>
        <b>{tx('Controle')}</b>
        {ACTIONS.map((a) => (
          <div key={a.id} className="ct-row" role="row">
            <span>{tx(a.name)}</span>
            {a.key ? cell('key', a) : <i>{a.as ? '—' : a.id === 'leave' ? 'Esc' : a.id === 'run' ? tx('2 toques') : a.id === 'cursor' ? tx('mouse') : tx('roda do mouse')}</i>}
            {cell('pad', a)}
          </div>
        ))}
      </div>
      <ul className="ct-fixed">
        <li>{tx('Analógico esquerdo: anda. Na água, também sobe e mergulha.')}</li>
        <li>{tx('Analógico direito: olha em volta. Com a vara de mangas, inclina.')}</li>
        <li>{tx('Nas janelas o controle vira um cursor: A ou LT clica e arrasta (um toque do LT num item pega, outro solta no lugar novo), B fecha, X faz a atividade, Y é o botão direito, as setas pulam entre os botões e o analógico direito rola. Com a seta na beirada de uma lista, ela rola sozinha.')}</li>
      </ul>
    </section>
  );
}
