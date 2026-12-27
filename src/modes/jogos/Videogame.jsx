// =========================================================
// 🎮 JOGOS
// Jogos de palavras e estudo, para treinar a mente. Todos grátis; cada um
// dá 🎟️ tickets — o Alberto, o Anfíbio (na vila do Santuário), troca
// 10 tickets por 1 moeda.
//   ⌨️ Digitação · 🟩 Palavreando · 🔎 Caça-palavras do dia · ✋ Adedonha
// (O Fliperama do Reino e a ⚡ energia saíram do projeto.)
// =========================================================
import React, { useEffect, useState } from 'react';
import './videogame.css';
import { HeroModel } from '../../atualizacao2_0/Hero.jsx';
import { DEFAULT_HERO, normalizeHero } from '../../atualizacao2_0/HeroModels.js';
import { readProfileValue } from '../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../shared/activeProfile.js';
import { loadGarden } from '../arvore/lib/garden.js';
import { sfx } from '../arvore/lib/sound.js';
import { setVideogameKeyHandler, setVideogameOpen } from '../../shared/videogamePanel.js';
import './palavras/palavras.css';
import './palavras/palavras-extra.css';
import { tx } from '../../i18n/index.jsx';

// os jogos carregam só quando abrem
const Digitacao = React.lazy(() => import('./palavras/Digitacao.jsx'));
const Palavreando = React.lazy(() => import('./palavras/Palavreando.jsx'));
const CacaPalavras = React.lazy(() => import('./palavras/CacaPalavras.jsx'));
const Adedonha = React.lazy(() => import('./palavras/Adedonha.jsx'));
const Drops = React.lazy(() => import('./drops/Drops.jsx'));
const Sudoku = React.lazy(() => import('./sudoku/Sudoku.jsx'));
const GAME_VIEWS = { drops: Drops, sudoku: Sudoku, digitacao: Digitacao, palavreando: Palavreando, caca: CacaPalavras, adedonha: Adedonha };

const play = (s) => {
  try {
    sfx.play(s);
  } catch {
    /* sem som */
  }
};

const readHero = () => normalizeHero(readProfileValue('rpg_hero_v1', getActiveProfileId(), DEFAULT_HERO));

// 🎟️ tickets (guardados junto do Santuário, entram no backup)
const useTickets = () => {
  const [n, setN] = useState(() => loadGarden().tickets || 0);
  useEffect(() => {
    const on = () => setN(loadGarden().tickets || 0);
    window.addEventListener('orbe-garden-changed', on);
    return () => window.removeEventListener('orbe-garden-changed', on);
  }, []);
  return n;
};

const GAMES = [
  {
    id: 'drops',
    icon: '💧',
    color: '#22b8cf',
    name: 'Drops Idiomas',
    desc: 'Vocabulário em rodadas curtas, com desenho e voz. Cada palavra volta quando você ia esquecer.',
    pay: 'Até 12 tickets por rodada (3 por dia)'
  },
  {
    id: 'digitacao',
    icon: '⌨️',
    color: '#4dabf7',
    name: 'Digitação',
    tag: 'Treino livre',
    desc: 'Digite frases sem errar — dos seus flashcards, notas, habilidades ou do ORBE-G.',
    pay: 'Tickets com 90% de precisão'
  },
  {
    id: 'palavreando',
    icon: '🟩',
    color: '#51cf66',
    name: 'Palavreando',
    tag: '1 por dia',
    desc: 'Descubra a palavra do dia em 6 tentativas. 🟩 lugar certo · 🟨 existe em outro lugar.',
    pay: 'Até 20 tickets'
  },
  {
    id: 'caca',
    icon: '🔎',
    color: '#fcc419',
    name: 'Caça-palavras do dia',
    tag: '1 por dia',
    desc: 'Um tema novo por dia com 8 palavras escondidas em todas as direções. Tem dica e treino.',
    pay: '15 tickets (sem dica)'
  },
  {
    id: 'adedonha',
    icon: '✋',
    color: '#ff8787',
    name: 'Adedonha',
    tag: 'Contra o relógio',
    desc: 'Sorteie a letra e preencha Nome, Cidade, Cor, Animal, Comida e mais. 3 modos de tempo com ranking.',
    pay: '1 ticket a cada 30 pontos'
  },
  {
    id: 'sudoku',
    icon: '🧩',
    color: '#b197fc',
    name: 'Sudoku',
    tag: 'Lógica',
    desc: 'Um por dia e quantos quiser no livre, em 4 níveis. Com rascunho e dica que explica o porquê.',
    pay: '5 a 23 tickets, pelo nível'
  }
];

// =========================================================
// JANELA DOS JOGOS
// =========================================================
export default function Videogame() {
  const [hero, setHero] = useState(readHero);
  const [playing, setPlaying] = useState(null);
  const tickets = useTickets();
  const exitGame = React.useCallback(() => setPlaying(null), []);

  useEffect(() => {
    const on = (e) => setHero(normalizeHero((e && e.detail) || readHero()));
    window.addEventListener('orbe-hero-changed', on);
    return () => window.removeEventListener('orbe-hero-changed', on);
  }, []);
  // no menu: Esc fecha (o porteiro faz isso quando ninguém usa a tecla)
  useEffect(() => {
    if (!playing) setVideogameKeyHandler(null);
  }, [playing]);

  const View = playing && GAME_VIEWS[playing];
  const current = playing && GAMES.find((g) => g.id === playing);

  return (
    <div className="vg-root jg-root" role="dialog" aria-label={tx('Jogos')}>
      <div className="vg-win jg-win">
        <header className="vg-top jg-top">
          <span className="jg-title">
            <span className="jg-title-ico" aria-hidden="true">
              🎮
            </span>
            {tx('Jogos')}
            {current && <small>· {tx(current.name)}</small>}
          </span>
          <span className="vg-purse vg-tickets" title={tx('Seus tickets — troque com o Alberto, o Anfíbio, na vila do Santuário')}>
            🎟️ {tickets}
          </span>
          <button type="button" className="vg-close nr-window-close" title={tx('Fechar (Esc)')} aria-label={tx('Fechar')} onClick={() => setVideogameOpen(false)}>
            ✕
          </button>
        </header>
        {View ? (
          <React.Suspense fallback={<div className="jg-loading">{tx('Carregando…')}</div>}>
            <View onExit={exitGame} hero={hero} />
          </React.Suspense>
        ) : (
          <div className="jg-menu">
            {/* boas-vindas com o seu personagem */}
            <section className="jg-hero">
              <div className="jg-hero-model" aria-hidden="true">
                <HeroModel hero={hero} size={0.54} />
              </div>
              <div className="jg-hero-txt">
                <b>{tx('Bora treinar a mente?')}</b>
                <span>{tx('Palavras, digitação e raciocínio rápido. Todos os jogos são grátis e rendem 🎟️ tickets.')}</span>
                <small>{tx('No Santuário, o Alberto 🐸 troca 10 🎟️ por 1 🪙.')}</small>
              </div>
            </section>

            <div className="jg-grid">
              {GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`jg-card jg-${g.id}`}
                  style={{ '--jg': g.color }}
                  onClick={() => {
                    play('door');
                    setPlaying(g.id);
                  }}
                >
                  <span className="jg-card-ico" aria-hidden="true">
                    {g.icon}
                  </span>
                  <span className="jg-card-body">
                    <span className="jg-card-head">
                      <b>{tx(g.name)}</b>
                      {g.tag && <em>{tx(g.tag)}</em>}
                    </span>
                    <span className="jg-card-desc">{tx(g.desc)}</span>
                    <span className="jg-card-foot">
                      <span className="jg-card-pay">🎟️ {tx(g.pay)}</span>
                      <span className="jg-card-go">{tx('Jogar ▶')}</span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
