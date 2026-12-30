import React, { useState, useEffect, useRef } from 'react';
import { tx } from '../i18n/index.jsx';
import { MAX_PLACE_LEVEL, clearItems, newGarden, loadGarden, placeLevel, saveGarden, setCoins, setPlaceLevel } from '../modes/arvore/lib/garden.js';

// =========================================================
// MENU HACK REDISENHADO — Painel avançado de desenvolvedor
// =========================================================
const PLACES = [['farm', 'Horta']];

export function HackMenu({
  isOpen,
  onClose,
  playSound,
  nickname,
  totalXp,
  setExtraXp,
  diamonds,
  adjustDiamonds,
  setDiamondsTo,
  dailyMissions,
  dailyRefreshesLeft,
  resetDailyMissionsHack,
  addExtraRefreshesHack,
  resetRefreshesCountHack,
  xpHistory,
  setXpHistory,
  skills,
  setSkills,
  ask,
  hackXpInput,
  setHackXpInput,
  hackDiamondsInput,
  setHackDiamondsInput
}) {
  // hooks sempre antes do "return" (antes vinham depois dele e podiam quebrar a janela)
  const [activeTab, setActiveTab] = useState('xp');
  const [coins, setCoinsState] = useState(() => loadGarden().coins);
  const [coinInput, setCoinInput] = useState('');
  const levelsNow = () => Object.fromEntries(PLACES.map(([id]) => [id, placeLevel(loadGarden(), id)]));
  const [levels, setLevels] = useState(levelsNow);
  // zerar e resetar podem ser desfeitos (botão ou Ctrl+Z) enquanto a janela está aberta
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const putGarden = (g) => {
    saveGarden(g);
    setCoinsState(g.coins);
    setLevels(levelsNow());
    window.dispatchEvent(new Event('orbe-garden-changed'));
  };
  const wipe = (g) => {
    const was = loadGarden(); // lido antes: o React só roda a função de dentro do set depois da troca
    setPast((p) => [...p, was]);
    setFuture([]);
    putGarden(g);
  };
  const back = () => {
    if (!past.length) return false;
    const was = loadGarden();
    setFuture((f) => [...f, was]);
    putGarden(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    return true;
  };
  const again = () => {
    if (!future.length) return false;
    const was = loadGarden();
    setPast((p) => [...p, was]);
    putGarden(future[future.length - 1]);
    setFuture((f) => f.slice(0, -1));
    return true;
  };
  const keys = useRef(null);
  useEffect(() => {
    keys.current = { back, again };
  });
  useEffect(() => {
    if (!isOpen) {
      setPast([]);
      setFuture([]);
      return undefined;
    }
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || (k !== 'z' && k !== 'y') || e.target.closest?.('input, textarea')) return;
      if (k === 'y' || e.shiftKey ? !keys.current.again() : !keys.current.back()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen]);

  // Sincroniza moedas do Santuário (só com a janela aberta)
  useEffect(() => {
    if (!isOpen) return undefined;
    const read = () => {
      setCoinsState(loadGarden().coins);
      setLevels(levelsNow());
    };
    read();
    const id = setInterval(read, 1000);
    return () => clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const applyCoins = (fn) => {
    const g = loadGarden();
    const next = setCoins(g, fn(g.coins));
    saveGarden(next);
    setCoinsState(next.coins);
    window.dispatchEvent(new Event('orbe-garden-changed'));
  };

  // tamanho da horta, da mina e da madeireira (vale na hora, sem gastar moedas)
  const applyLevel = (place, level) => {
    saveGarden(setPlaceLevel(loadGarden(), place, level));
    setLevels(levelsNow());
    window.dispatchEvent(new Event('orbe-garden-changed'));
  };

  const tabs = [
    { id: 'xp', label: '⚡ XP', color: 'var(--theme-accent, #38bdf8)' },
    { id: 'diamonds', label: '💎 Diamantes', color: '#facc15' },
    { id: 'coins', label: '🪙 Moedas', color: '#f59e0b' },
    { id: 'sanctuary', label: tx('Santuário'), color: '#22c55e' },
    { id: 'missions', label: '📜 Missões', color: '#f97316' },
    { id: 'danger', label: '⚠️ Perigoso', color: '#ef4444' }
  ];

  const click = (type = 'click') => playSound && playSound(type);

  return (
    <div className="modal-backdrop high-z-backdrop" onClick={onClose}>
      <div
        className="modal-window hack-menu-window high-z-window"
        data-own-undo={past.length || future.length ? '' : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header com abas */}
        <div className="hack-header">
          <div className="hack-title-row">
            <h3 className="hack-title">⚡ Menu Hack do Sistema</h3>
            <span className="hack-profile-badge">
              {tx('Perfil ativo:')} <strong>{nickname}</strong>
            </span>
          </div>
          <div className="hack-tabs" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`hack-tab ${activeTab === tab.id ? 'active' : ''}`}
                style={{ '--tab-color': tab.color }}
                onClick={() => {
                  click();
                  setActiveTab(tab.id);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="hack-close-btn"
            onClick={() => { click(); onClose(); }}
            title={tx('Fechar (Esc)')}
          >
            ✕
          </button>
        </div>

        <div className="hack-body">
          {/* ABA XP */}
          {activeTab === 'xp' && (
            <section className="hack-section">
              <div className="hack-stat-card xp-card">
                <div className="hack-stat-header">
                  <span className="hack-stat-label">⚡ {tx('XP Acumulado')}</span>
                  <span className="hack-stat-value xp-value">{totalXp} {tx('XP')}</span>
                </div>

                <div className="hack-quick-actions">
                  <span className="hack-quick-label">{tx('Ajuste Rápido:')}</span>
                  <div className="hack-btn-group">
                    <button
                      type="button"
                      className="hack-btn hack-btn-negative"
                      onClick={() => { click(); setExtraXp(Math.max(0, 10)); }}
                    >
                      -10 XP
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-positive"
                      onClick={() => { click('train'); setExtraXp(10); }}
                    >
                      +10 XP
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-positive"
                      onClick={() => { click('train'); setExtraXp(100); }}
                    >
                      +100 XP
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-positive"
                      onClick={() => { click('train'); setExtraXp(1000); }}
                    >
                      +1.000 XP
                    </button>
                  </div>
                </div>

                <div className="hack-input-row">
                  <input
                    type="number"
                    placeholder={tx('Quantidade de XP')}
                    value={hackXpInput}
                    onChange={(e) => setHackXpInput(e.target.value)}
                    className="hack-input"
                  />
                  <div className="hack-btn-pair">
                    <button
                      type="button"
                      className="hack-btn hack-btn-primary"
                      onClick={() => {
                        click('train');
                        setExtraXp((prev) => Math.max(0, prev + Number(hackXpInput || 0)));
                        setHackXpInput('');
                      }}
                    >
                      {tx('+ Somar XP')}
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-secondary"
                      onClick={() => {
                        click();
                        setExtraXp(Math.max(0, Number(hackXpInput || 0)));
                        setHackXpInput('');
                      }}
                    >
                      {tx('Definir Exato')}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ABA DIAMANTES */}
          {activeTab === 'diamonds' && (
            <section className="hack-section">
              <div className="hack-stat-card diamond-card">
                <div className="hack-stat-header">
                  <span className="hack-stat-label">💎 {tx('Diamantes Totais')}</span>
                  <span className="hack-stat-value diamond-value">{diamonds || 0} 💎</span>
                </div>

                <div className="hack-quick-actions">
                  <span className="hack-quick-label">{tx('Ajuste Rápido:')}</span>
                  <div className="hack-btn-group">
                    <button
                      type="button"
                      className="hack-btn hack-btn-negative"
                      onClick={() => { click(); adjustDiamonds(-10); }}
                    >
                      -10 💎
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-negative"
                      onClick={() => { click(); adjustDiamonds(-1); }}
                    >
                      -1 💎
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-gold"
                      onClick={() => { click('train'); adjustDiamonds(1); }}
                    >
                      +1 💎
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-gold"
                      onClick={() => { click('train'); adjustDiamonds(10); }}
                    >
                      +10 💎
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-gold"
                      onClick={() => { click('train'); adjustDiamonds(100); }}
                    >
                      +100 💎
                    </button>
                  </div>
                </div>

                <div className="hack-input-row">
                  <input
                    type="number"
                    placeholder={tx('Quantidade de Diamantes')}
                    value={hackDiamondsInput}
                    onChange={(e) => setHackDiamondsInput(e.target.value)}
                    className="hack-input"
                  />
                  <div className="hack-btn-pair">
                    <button
                      type="button"
                      className="hack-btn hack-btn-gold"
                      onClick={() => {
                        click('train');
                        adjustDiamonds(Number(hackDiamondsInput || 0));
                        setHackDiamondsInput('');
                      }}
                    >
                      {tx('+ Somar 💎')}
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-gold-secondary"
                      onClick={() => {
                        click();
                        setDiamondsTo(Number(hackDiamondsInput || 0));
                        setHackDiamondsInput('');
                      }}
                    >
                      {tx('Definir Exato')}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ABA MOEDAS */}
          {activeTab === 'coins' && (
            <section className="hack-section">
              <div className="hack-stat-card coin-card">
                <div className="hack-stat-header">
                  <span className="hack-stat-label">🪙 {tx('Moedas do Santuário')}</span>
                  <span className="hack-stat-value coin-value">{coins} 🪙</span>
                </div>

                <div className="hack-quick-actions">
                  <span className="hack-quick-label">{tx('Ajuste Rápido:')}</span>
                  <div className="hack-btn-group">
                    {[-1000, -100, -10, 10, 100, 1000].map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`hack-btn ${d < 0 ? 'hack-btn-negative' : 'hack-btn-gold'}`}
                        onClick={() => { click(d < 0 ? 'click' : 'train'); applyCoins((c) => c + d); }}
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="hack-input-row">
                  <input
                    type="number"
                    placeholder={tx('Quantidade de moedas')}
                    value={coinInput}
                    onChange={(e) => setCoinInput(e.target.value)}
                    className="hack-input"
                  />
                  <div className="hack-btn-pair">
                    <button
                      type="button"
                      className="hack-btn hack-btn-gold"
                      onClick={() => {
                        click('train');
                        applyCoins((c) => c + Number(coinInput || 0));
                        setCoinInput('');
                      }}
                    >
                      {tx('+ Somar 🪙')}
                    </button>
                    <button
                      type="button"
                      className="hack-btn hack-btn-gold-secondary"
                      onClick={() => {
                        click();
                        applyCoins(() => Number(coinInput || 0));
                        setCoinInput('');
                      }}
                    >
                      {tx('Definir Exato')}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ABA SANTUÁRIO */}
          {activeTab === 'sanctuary' && (
            <section className="hack-section">
              <div className="hack-stat-card">
                <div className="hack-stat-header">
                  <span className="hack-stat-label">{tx('Níveis do Santuário')}</span>
                </div>
                {PLACES.map(([id, name]) => (
                  <div key={id} className="hack-quick-actions">
                    <span className="hack-quick-label">{tx(name)}</span>
                    <div className="hack-btn-group" role="group" aria-label={tx(name)}>
                      {Array.from({ length: MAX_PLACE_LEVEL }, (_, i) => i + 1).map((lv) => (
                        <button
                          key={lv}
                          type="button"
                          aria-pressed={levels[id] === lv}
                          className={`hack-btn ${levels[id] === lv ? 'hack-btn-primary' : 'hack-btn-secondary'}`}
                          onClick={() => { click('train'); applyLevel(id, lv); }}
                        >
                          {tx('Nível')} {lv}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <p className="hack-desc">
                  {tx('Ao diminuir a horta, o que está plantado fora fica guardado e volta quando ela crescer.')}
                </p>
              </div>
              <div className="hack-stat-card danger-card">
                <div className="hack-stat-header">
                  <span className="hack-stat-label">{tx('Recomeçar')}</span>
                </div>
                <div className="hack-btn-group">
                  <button
                    type="button"
                    className="hack-btn hack-btn-danger"
                    onClick={async () => {
                      if (!(await ask({ title: tx('Zerar todos os itens?'), message: tx('Esvazia a mochila e o baú. Ficam as ferramentas, as moedas, o que está plantado e o nível da horta.'), yes: tx('Zerar itens'), danger: true }))) return;
                      click('delete');
                      wipe(clearItems(loadGarden()));
                    }}
                  >
                    {tx('Zerar itens')}
                  </button>
                  <button
                    type="button"
                    className="hack-btn hack-btn-danger"
                    onClick={async () => {
                      if (!(await ask({ title: tx('Resetar o Santuário?'), message: tx('Tudo volta ao começo: itens, baú, moedas, plantas, vasos, tickets e nível da horta. Personagens, XP e diamantes não mudam.'), yes: tx('Resetar'), danger: true }))) return;
                      click('delete');
                      wipe(newGarden());
                    }}
                  >
                    {tx('Resetar o Santuário')}
                  </button>
                  {past.length > 0 && (
                    <button type="button" className="hack-btn hack-btn-secondary" onClick={() => { click(); back(); }}>
                      {tx('Desfazer')}
                    </button>
                  )}
                </div>
                <p className="hack-desc">{tx('Dá para desfazer (Ctrl+Z) enquanto esta janela estiver aberta.')}</p>
              </div>
            </section>
          )}

          {/* ABA MISSÕES */}
          {activeTab === 'missions' && (
            <section className="hack-section two-cols">
              <div className="hack-stat-card mission-card">
                <div className="hack-stat-header">
                  <span className="hack-stat-label">📜 {tx('Missões de Hoje')}</span>
                  <span className="hack-stat-value mission-value">
                    {dailyMissions ? dailyMissions.filter((m) => !m.completed).length : 0}
                    {' '}{tx('Disponíveis')}
                  </span>
                </div>
                <p className="hack-desc">
                  {tx('Gera 5 novas missões não concluídas a partir das habilidades e reseta o status de conclusão diária.')}
                </p>
                <button
                  type="button"
                  className="hack-btn hack-btn-primary hack-btn-wide"
                  onClick={() => { click('train'); resetDailyMissionsHack(); }}
                >
                  {tx('🔄 Zerar / Resetar 5 Missões de Hoje')}
                </button>
              </div>

              <div className="hack-stat-card refresh-card">
                <div className="hack-stat-header">
                  <span className="hack-stat-label">🎲 {tx('Sorteios de Missão')}</span>
                  <span className="hack-stat-value refresh-value">
                    {dailyRefreshesLeft} {tx('Restantes Hoje')}
                  </span>
                </div>
                <p className="hack-desc">
                  {tx('Aumente a quantidade de sorteios para o dia ou resete o contador para 2/2.')}
                </p>
                <div className="hack-btn-group">
                  <button
                    type="button"
                    className="hack-btn hack-btn-gold"
                    onClick={() => { click('train'); addExtraRefreshesHack(1); }}
                  >
                    {tx('+1 Sorteio Extra')}
                  </button>
                  <button
                    type="button"
                    className="hack-btn hack-btn-secondary"
                    onClick={() => { click(); resetRefreshesCountHack(); }}
                  >
                    {tx('Resetar (2/2)')}
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* ABA PERIGOSA */}
          {activeTab === 'danger' && (
            <section className="hack-section two-cols">
              <div className="hack-stat-card danger-card xp-history-card">
                <div className="hack-stat-header">
                  <span className="hack-stat-label">📜 {tx('Apagar Histórico XP')}</span>
                </div>
                <p className="hack-desc">{tx('Limpa os logs de evolução.')}</p>
                <button
                  type="button"
                  className="hack-btn hack-btn-danger hack-btn-wide"
                  onClick={async () => {
                    if (!(await ask({
                      title: tx('Apagar o histórico de XP?'),
                      message: tx('Limpa os logs de evolução.'),
                      yes: tx('Apagar'),
                      danger: true
                    }))) return;
                    click('delete');
                    setXpHistory([]);
                  }}
                >
                  {tx('Limpar Histórico')}
                </button>
              </div>

              <div className="hack-stat-card danger-card skills-card">
                <div className="hack-stat-header">
                  <span className="hack-stat-label">⚠️ {tx('Zerar Habilidades')}</span>
                </div>
                <p className="hack-desc">{tx('Exclui todas as skills do perfil atual.')}</p>
                <button
                  type="button"
                  className="hack-btn hack-btn-danger hack-btn-wide"
                  onClick={async () => {
                    if (!(await ask({
                      title: tx('Zerar todas as habilidades?'),
                      message: tx('Exclui todas as skills do perfil atual.'),
                      yes: tx('Excluir tudo'),
                      danger: true
                    }))) return;
                    click('delete');
                    setSkills([]);
                  }}
                >
                  {tx('Zerar TUDO')}
                </button>
              </div>
            </section>
          )}

          {/* Footer */}
          <div className="hack-footer">
            <button type="button" className="hack-btn hack-btn-primary" onClick={() => { click(); onClose(); }}>
              {tx('Fechar Menu Hack')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}