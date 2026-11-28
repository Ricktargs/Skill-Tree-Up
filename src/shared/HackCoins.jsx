// =========================================================
// MENU HACK: moedas do Santuário (as da lojinha do Seu Bartolomeu)
// Lê e grava a horta e avisa o Santuário aberto para atualizar.
// =========================================================
import { useEffect, useState } from 'react';
import { tx } from '../i18n/index.jsx';
import { loadGarden, saveGarden, setCoins } from '../modes/arvore/lib/garden.js';

const box = { background: 'rgba(0, 0, 0, 0.3)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--theme-border, #334155)', display: 'flex', flexDirection: 'column', gap: '0.8rem' };
const input = { width: '100%', padding: '0.45rem 0.6rem', background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--theme-border, #334155)', borderRadius: '6px', color: '#fff', fontSize: '0.85rem' };
const btn = { flex: 1, padding: '0.4rem', fontSize: '0.82rem', fontWeight: 'bold' };
const gold = { background: '#d97706', color: '#000' };

export default function HackCoins({ playSound }) {
  const [coins, setCoinsState] = useState(() => loadGarden().coins);
  const [val, setVal] = useState('');
  // o Santuário pode ter mudado as moedas (vendeu, comprou)
  useEffect(() => {
    const id = setInterval(() => setCoinsState(loadGarden().coins), 1000);
    return () => clearInterval(id);
  }, []);
  const apply = (fn) => {
    const g = loadGarden();
    const next = setCoins(g, fn(g.coins));
    saveGarden(next);
    setCoinsState(next.coins);
    window.dispatchEvent(new Event('orbe-garden-changed'));
  };
  return (
    <div style={box}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.9rem', color: '#f59e0b', fontWeight: 'bold' }}>{tx('🪙 Moedas do Santuário')}</span>
        <span style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)', padding: '0.2rem 0.6rem', borderRadius: '6px', fontSize: '0.95rem', fontWeight: 'bold' }}>
          {coins} 🪙
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{tx('Ajuste Rápido:')}</span>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          {[-100, -10, 10, 100].map((d) => (
            <button
              key={d}
              type="button"
              className={d < 0 ? 'cancel-button' : 'confirm-button'}
              style={{ ...btn, ...(d > 0 ? gold : null) }}
              onClick={() => {
                playSound(d < 0 ? 'click' : 'train');
                apply((c) => c + d);
              }}
            >
              {d > 0 ? `+${d}` : d}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.2rem' }}>
        <input type="number" placeholder={tx('Quantidade de moedas')} value={val} onChange={(e) => setVal(e.target.value)} style={input} />
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            type="button"
            className="confirm-button"
            style={{ ...btn, ...gold, fontWeight: 'normal', fontSize: '0.8rem' }}
            onClick={() => {
              playSound('train');
              apply((c) => c + Number(val || 0));
              setVal('');
            }}
          >
            {tx('+ Somar 🪙')}
          </button>
          <button
            type="button"
            className="cancel-button"
            style={{ ...btn, fontWeight: 'normal', fontSize: '0.8rem' }}
            onClick={() => {
              playSound('click');
              apply(() => Number(val || 0));
              setVal('');
            }}
          >
            {tx('Definir Exato')}
          </button>
        </div>
      </div>
    </div>
  );
}
