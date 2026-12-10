// =========================================================
// 🎮 VIDEOGAME DO REINO
// Joguinhos simples, em pixel art no clima medieval, jogados com o SEU
// personagem. Cada jogo dá 🎟️ tickets — o Alberto, o Anfíbio (na vila do
// Santuário) troca 10 tickets por 1 moeda.
//   💰 Chuva de Ouro       — pegue o ouro que cai das torres, fuja das pedras
//   🐉 Fuga do Dragão      — corra (como o dinossauro sem internet): pule e abaixe
//   ☁️ Escalada das Nuvens — vá pulando de nuvem em nuvem, subindo de nível
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import './videogame.css';
import { HeroModel } from '../../atualizacao2_0/Hero.jsx';
import { DEFAULT_HERO, normalizeHero } from '../../atualizacao2_0/HeroModels.js';
import { readProfileValue } from '../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../shared/activeProfile.js';
import { addTickets, loadGarden, saveGarden } from '../arvore/lib/garden.js';
import { sfx } from '../arvore/lib/sound.js';
import { setVideogameKeyHandler, setVideogameOpen } from '../../shared/videogamePanel.js';
import { ENERGY_DAILY, ENERGY_MAX, readEnergy, spendEnergy } from '../../shared/rewards.js';
import { IS_TOUCH } from '../../shared/touch.js';
import './palavras/palavras.css';
import './palavras/palavras-extra.css';
// ⌨️ 🟩 🔎 jogos de palavras: grátis (sem energia), dão só tickets — carregam quando abre
const Digitacao = React.lazy(() => import('./palavras/Digitacao.jsx'));
const Palavreando = React.lazy(() => import('./palavras/Palavreando.jsx'));
const CacaPalavras = React.lazy(() => import('./palavras/CacaPalavras.jsx'));
const Adedonha = React.lazy(() => import('./palavras/Adedonha.jsx'));
const FREE_GAMES = { digitacao: Digitacao, palavreando: Palavreando, caca: CacaPalavras, adedonha: Adedonha };

// tela em pixels de verdade (aumentada sem borrar, igual ao Santuário)
const W = 480;
const H = 270;
const GROUND = 234; // onde ficam os pés
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = Math.round;
const play = (s) => {
  try {
    sfx.play(s);
  } catch {
    /* sem som */
  }
};

const readHero = () => normalizeHero(readProfileValue('rpg_hero_v1', getActiveProfileId(), DEFAULT_HERO));

// 🎟️ tickets (guardados junto do Santuário, entram no backup)
// ⚡ energia: cada partida gasta 1 (ganha fazendo Pomodoro, tarefas, níveis e flashcards)
const useEnergy = () => {
  const [n, setN] = useState(readEnergy);
  useEffect(() => {
    const on = () => setN(readEnergy());
    window.addEventListener('orbe-garden-changed', on);
    return () => window.removeEventListener('orbe-garden-changed', on);
  }, []);
  return n;
};
const useTickets = () => {
  const [n, setN] = useState(() => loadGarden().tickets || 0);
  useEffect(() => {
    const on = () => setN(loadGarden().tickets || 0);
    window.addEventListener('orbe-garden-changed', on);
    return () => window.removeEventListener('orbe-garden-changed', on);
  }, []);
  return n;
};
const payTickets = (n) => {
  if (!(n > 0)) return;
  saveGarden(addTickets(loadGarden(), n));
  window.dispatchEvent(new Event('orbe-garden-changed'));
};

const BEST_KEY = 'orbe-videogame-best-v2';
const readBest = () => {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {};
  } catch {
    return {};
  }
};
const saveBest = (b) => {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(b));
  } catch {
    /* só não lembra */
  }
};

const GAMES = [
  {
    id: 'gold',
    icon: '💰',
    name: 'Chuva de Ouro',
    desc: 'Os guardas derrubaram o tesouro das torres! Pegue as moedas e as joias, e fuja das pedras.',
    how: '← → (ou A D) · no celular, use o joystick',
    pay: '1 ticket por moeda · joia vale 5'
  },
  {
    id: 'run',
    icon: '🐉',
    name: 'Fuga do Dragão',
    desc: 'O dragão acordou! Corra pelas muralhas: pule os barris e as estacas e abaixe dos morcegos.',
    how: 'Pular: Espaço / ↑ · Abaixar: ↓ · no celular: botões ⬆ e ⬇ (ou toque em cima / embaixo)',
    pay: 'Moedas pegas + 1 ticket a cada 25 m'
  },
  {
    id: 'sky',
    icon: '☁️',
    name: 'Escalada das Nuvens',
    desc: 'Suba até o céu pulando de nuvem em nuvem. A cada 100 m, um nível novo — com nuvens que andam e nuvens de chuva que somem!',
    how: '← → (ou A D) · no celular, use o joystick',
    pay: 'Moedas pegas + 1 ticket a cada 20 m'
  },
  {
    id: 'digitacao',
    icon: '⌨️',
    name: 'Digitação',
    desc: 'Digite frases sem errar — dos seus flashcards, notas, habilidades ou do ORBE-G. Ótimo para treinar o que você estuda.',
    pay: 'Grátis · jogue quanto quiser · tickets com 90% de precisão',
    free: true
  },
  {
    id: 'palavreando',
    icon: '🟩',
    name: 'Palavreando',
    desc: 'Descubra a palavra do dia em 6 tentativas. 🟩 lugar certo · 🟨 existe em outro lugar.',
    pay: 'Grátis · 1 por dia · até 20 tickets',
    free: true
  },
  {
    id: 'caca',
    icon: '🔎',
    name: 'Caça-palavras do dia',
    desc: 'Um tema novo por dia com 8 palavras escondidas em todas as direções. Tem dica e treino com outros temas.',
    pay: 'Grátis · 1 por dia · 15 tickets (sem dica)',
    free: true
  },
  {
    id: 'adedonha',
    icon: '✋',
    name: 'Adedonha',
    desc: 'Sorteie a letra e preencha Nome, Cidade, Cor, Animal, Comida, MSE e mais, contra o relógio. 3 modos de tempo com ranking.',
    pay: 'Grátis · 1 ticket a cada 30 pontos',
    free: true
  }
];

// =========================================================
// PIXEL ART
// =========================================================
// desenha um bonequinho a partir de linhas de texto (cada letra = uma cor)
function sprite(ctx, x, y, rows, pal, s = 1) {
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    for (let c = 0; c < row.length; c += 1) {
      const col = pal[row[c]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(R(x + c * s), R(y + r * s), s, s);
    }
  }
}
const COIN = ['..YYYY..', '.YyyyyY.', 'YyWyyyyY', 'YyWyyyyY', 'YyWyyyyY', 'YyyyyyyY', '.YyyyyY.', '..YYYY..'];
const COIN_THIN = ['...YY...', '..YyyY..', '..YWyY..', '..YWyY..', '..YWyY..', '..YyyY..', '..YyyY..', '...YY...'];
const COIN_PAL = { Y: '#9a6516', y: '#f6c343', W: '#fff3b0' };
const GEM = ['...B...', '..BcB..', '.BccbB.', 'BcWcbbB', '.BcbbB.', '..BbB..', '...B...'];
const GEM_PAL = { B: '#0e5563', c: '#7fe3f0', b: '#2b8a9e', W: '#ffffff' };
const ROCK = ['...GGGG...', '..GgggggG.', '.GgWggggGG', 'GgggggggdG', 'GggggggddG', 'GgggggdddG', '.GgggdddG.', '..GGGGGG..'];
const ROCK_PAL = { G: '#3c3f45', g: '#7a7f88', d: '#5b6068', W: '#b8bcc3' };
const BARREL = ['.DDDDDDDD.', 'DbbbbbbbbD', 'KKKKKKKKKK', 'DbbLbbbbbD', 'DbbLbbbbbD', 'DbbLbbbbbD', 'DbbLbbbbbD', 'KKKKKKKKKK', 'DbbbbbbbbD', '.DDDDDDDD.'];
const BARREL_PAL = { D: '#4a2a12', b: '#8a5528', L: '#b0773e', K: '#2b2b30' };
const BAT_A = ['P..........P', 'PP..pppp..PP', 'PPPppRRppPPP', '.PPpppppppP.', '..P.pppp.P..', '.....pp.....'];
const BAT_B = ['............', '....pppp....', '.PPppRRppPP.', 'PPPpppppppPP', 'PP..pppp..PP', 'P....pp....P'];
const BAT_PAL = { P: '#3b1d4a', p: '#5b2d6e', R: '#ff4d4d' };

function pixelSky(ctx, bands) {
  const h = Math.ceil(H / bands.length);
  bands.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, i * h, W, h + 1);
  });
}
function pixelMoon(ctx, x, y, r, col = '#fff3cf') {
  ctx.fillStyle = col;
  for (let dy = -r; dy <= r; dy += 1) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy));
    ctx.fillRect(R(x - w), R(y + dy), w * 2, 1);
  }
}
function pixelStars(ctx, seed, offY = 0, alpha = 0.8) {
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  for (let i = 0; i < 46; i += 1) {
    const x = Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5453) % 1;
    const y = Math.abs(Math.sin(i * 78.233 + seed) * 12345.678) % 1;
    const yy = (y * H * 0.7 + offY) % H;
    ctx.fillRect(R(x * W), R(yy), 1, 1);
  }
}
// telhado pontudo em degraus (pixel)
function roof(ctx, x, w, base, h) {
  for (let i = 0; i < h; i += 1) {
    const inset = (i / h) * (w / 2 + 3);
    ctx.fillRect(R(x - 3 + inset), R(base - i - 1), Math.max(1, R(w + 6 - inset * 2)), 1);
  }
}
function castlePiece(ctx, x, base, s, color, lit) {
  ctx.fillStyle = color;
  const tower = (tx, w, h, rh) => {
    ctx.fillRect(R(tx), R(base - h), R(w), R(h));
    for (let i = 0; i < w; i += 6 * s) ctx.fillRect(R(tx + i), R(base - h - 4 * s), R(3 * s), R(4 * s));
    if (rh) {
      roof(ctx, tx, w, base - h, rh);
      ctx.fillRect(R(tx + w / 2), R(base - h - rh - 10 * s), 1, R(10 * s));
      ctx.fillRect(R(tx + w / 2 + 1), R(base - h - rh - 10 * s), R(7 * s), R(4 * s));
    }
    if (lit) {
      ctx.fillStyle = lit;
      ctx.fillRect(R(tx + w / 2 - 1.5 * s), R(base - h + 12 * s), R(3 * s), R(5 * s));
      ctx.fillStyle = color;
    }
  };
  ctx.fillRect(R(x), R(base - 40 * s), R(160 * s), R(40 * s));
  for (let i = 0; i < 160 * s; i += 8 * s) ctx.fillRect(R(x + i), R(base - 45 * s), R(4 * s), R(5 * s));
  tower(x, 28 * s, 80 * s, 24 * s);
  tower(x + 59 * s, 42 * s, 105 * s, 32 * s);
  tower(x + 130 * s, 25 * s, 70 * s, 0);
  if (lit) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(R(x + 70 * s), R(base - 18 * s), R(20 * s), R(18 * s));
  }
}
function castleRow(ctx, offset, base, s, color, lit) {
  const span = 210 * s;
  const start = -(((offset % span) + span) % span) - span;
  for (let x = start; x < W + span; x += span) castlePiece(ctx, x, base, s, color, lit);
}
function stoneGround(ctx, offset, top = GROUND) {
  ctx.fillStyle = '#4a433c';
  ctx.fillRect(0, top, W, H - top);
  ctx.fillStyle = '#6e645a';
  ctx.fillRect(0, top, W, 2);
  ctx.fillStyle = '#3a342e';
  const bw = 24;
  for (let r = 0, y = top + 2; y < H; r += 1, y += 9) {
    ctx.fillRect(0, y + 8, W, 1);
    const o = (((offset + (r % 2) * (bw / 2)) % bw) + bw) % bw;
    for (let x = -o; x < W; x += bw) ctx.fillRect(R(x), y, 1, 9);
  }
}
function torch(ctx, x, y, t) {
  ctx.fillStyle = '#3b2a1a';
  ctx.fillRect(R(x - 1), R(y), 3, 12);
  const f = Math.sin(t * 18 + x) > 0 ? 1 : 0;
  ctx.fillStyle = 'rgba(255,170,60,0.18)';
  ctx.fillRect(R(x - 9), R(y - 13), 19, 17);
  ctx.fillStyle = '#ff9f43';
  ctx.fillRect(R(x - 2), R(y - 7 - f), 5, 7 + f);
  ctx.fillStyle = '#fff1a8';
  ctx.fillRect(R(x), R(y - 4), 1, 3);
}
function coin(ctx, x, y, t) {
  sprite(ctx, x - 4, y - 4, Math.sin(t * 6) > 0.4 ? COIN_THIN : COIN, COIN_PAL);
}
function cloud(ctx, x, y, w, kind, t) {
  // nuvem em degraus; de chuva = cinza; que anda = com um brilho
  const top = kind === 'storm' ? '#4b5563' : kind === 'dark' ? '#6b7280' : kind === 'rain' ? '#9aa5b5' : '#ffffff';
  const mid = kind === 'storm' ? '#374151' : kind === 'dark' ? '#4b5563' : kind === 'rain' ? '#7d8899' : '#e3ecf7';
  const dark = kind === 'storm' ? '#1f2937' : kind === 'dark' ? '#374151' : kind === 'rain' ? '#5d6778' : '#b9c8dc';
  const X = R(x);
  const Y = R(y);
  ctx.fillStyle = dark;
  ctx.fillRect(X + 2, Y + 6, w - 4, 3);
  ctx.fillStyle = mid;
  ctx.fillRect(X, Y + 2, w, 5);
  ctx.fillStyle = top;
  ctx.fillRect(X + 3, Y, w - 6, 3);
  ctx.fillRect(X + R(w * 0.2), Y - 3, R(w * 0.3), 3);
  ctx.fillRect(X + R(w * 0.55), Y - 2, R(w * 0.25), 2);
  if (kind === 'rain' || kind === 'storm') {
    ctx.fillStyle = '#7fb3ff';
    for (let i = 4; i < w - 2; i += 7) ctx.fillRect(X + i, Y + 10 + ((t * 30 + i) % 6), 1, 2);
  }
  if (kind === 'move') {
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(X + 1, Y + 3, 2, 2);
    ctx.fillRect(X + w - 3, Y + 3, 2, 2);
  }
}
function poly(ctx, pts, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(R(px), R(py)) : ctx.moveTo(R(px), R(py))));
  ctx.closePath();
  ctx.fill();
}
// dragão vermelho de escamas, chifres dourados, asas grandes e fogo de vez em quando
function dragon(ctx, x, y, t, fire = false) {
  const up = Math.sin(t * 7) > 0;
  const C = { body: '#991b1b', light: '#dc2626', dark: '#5f0f0f', belly: '#f59e0b', bellyD: '#b45309', wing: '#450a0a', mem: '#be123c', horn: '#fde68a', eye: '#fef08a' };
  const X = R(x);
  const Y = R(y + (up ? -1 : 1));
  // asa de trás
  if (up) poly(ctx, [[X - 4, Y - 6], [X - 22, Y - 30], [X - 6, Y - 26], [X + 2, Y - 34], [X + 8, Y - 8]], C.wing);
  else poly(ctx, [[X - 4, Y + 2], [X - 24, Y + 14], [X - 8, Y + 12], [X, Y + 18], [X + 8, Y + 2]], C.wing);
  // cauda com ponta de lança
  ctx.fillStyle = C.body;
  ctx.fillRect(X - 22, Y - 2, 9, 6);
  ctx.fillRect(X - 31, Y, 10, 5);
  ctx.fillRect(X - 39, Y + 2, 9, 3);
  poly(ctx, [[X - 39, Y], [X - 47, Y + 3], [X - 39, Y + 7]], C.horn);
  // corpo
  ctx.fillStyle = C.body;
  ctx.fillRect(X - 15, Y - 5, 30, 11);
  ctx.fillStyle = C.light;
  ctx.fillRect(X - 13, Y - 6, 24, 2);
  ctx.fillStyle = C.belly;
  ctx.fillRect(X - 11, Y + 4, 22, 3);
  ctx.fillStyle = C.bellyD;
  for (let i = -10; i < 11; i += 4) ctx.fillRect(X + i, Y + 4, 1, 3);
  // espinhos nas costas
  ctx.fillStyle = C.horn;
  for (let i = -12; i <= 8; i += 5) ctx.fillRect(X + i, Y - 8, 2, 2);
  // patas
  ctx.fillStyle = C.dark;
  ctx.fillRect(X - 9, Y + 6, 4, 5);
  ctx.fillRect(X + 6, Y + 6, 4, 5);
  ctx.fillStyle = C.horn;
  ctx.fillRect(X - 10, Y + 10, 2, 1);
  ctx.fillRect(X + 9, Y + 10, 2, 1);
  // pescoço e cabeça
  ctx.fillStyle = C.body;
  ctx.fillRect(X + 12, Y - 9, 7, 9);
  ctx.fillRect(X + 16, Y - 14, 13, 8);
  ctx.fillRect(X + 28, Y - 12, 6, 5);
  ctx.fillStyle = C.light;
  ctx.fillRect(X + 17, Y - 15, 10, 2);
  ctx.fillStyle = C.dark;
  ctx.fillRect(X + 19, Y - 6, 13, 2); // mandíbula
  ctx.fillStyle = '#fff';
  ctx.fillRect(X + 22, Y - 7, 1, 1);
  ctx.fillRect(X + 26, Y - 7, 1, 1);
  ctx.fillStyle = C.eye;
  ctx.fillRect(X + 22, Y - 13, 3, 2);
  ctx.fillStyle = '#111';
  ctx.fillRect(X + 23, Y - 13, 1, 2);
  ctx.fillStyle = C.horn; // chifres
  ctx.fillRect(X + 17, Y - 17, 2, 3);
  ctx.fillRect(X + 15, Y - 19, 2, 2);
  ctx.fillRect(X + 21, Y - 17, 2, 3);
  ctx.fillRect(X + 20, Y - 19, 2, 2);
  ctx.fillStyle = '#111';
  ctx.fillRect(X + 32, Y - 11, 1, 1); // narina
  // asa da frente (membrana com dedos)
  if (up) {
    poly(ctx, [[X - 2, Y - 6], [X - 16, Y - 34], [X - 2, Y - 28], [X + 6, Y - 38], [X + 12, Y - 8]], C.mem);
    ctx.fillStyle = C.wing;
    ctx.fillRect(X - 9, Y - 24, 1, 16);
    ctx.fillRect(X + 3, Y - 30, 1, 22);
  } else {
    poly(ctx, [[X - 2, Y + 2], [X - 18, Y + 18], [X - 4, Y + 15], [X + 4, Y + 22], [X + 12, Y + 2]], C.mem);
    ctx.fillStyle = C.wing;
    ctx.fillRect(X - 6, Y + 4, 1, 11);
    ctx.fillRect(X + 4, Y + 4, 1, 14);
  }
  // fogo!
  if (fire) {
    for (let i = 0; i < 9; i++) {
      const fx = X + 34 + i * 5;
      const fh = 3 + Math.round(Math.sin(t * 40 + i) * 1.5) + i;
      ctx.fillStyle = i < 2 ? '#fff3b0' : i < 5 ? '#ffb347' : '#ff6b3d';
      ctx.fillRect(fx, Y - 10 - fh / 2, 5, fh);
    }
  }
}

// =========================================================
// OS JOGOS
// =========================================================
// ---------- 💰 Chuva de Ouro ----------
const makeGold = () => ({ hx: W / 2, target: null, items: [], spawn: 0.6, lives: 3, score: 0, walking: false, left: false });
function stepGold(s, dt, keys) {
  s.t += dt;
  let dx = 0;
  if (keys.left) dx -= 1;
  if (keys.right) dx += 1;
  if (keys.axis) dx = keys.axis; // 🕹️ joystick de toque
  if (dx) s.target = null;
  if (s.target != null) {
    const d = s.target - s.hx;
    dx = Math.abs(d) < 3 ? 0 : Math.sign(d);
  }
  s.hx = clamp(s.hx + dx * 220 * dt, 18, W - 18);
  s.walking = dx !== 0;
  if (dx) s.left = dx < 0;
  const level = Math.min(1, s.t / 75);
  s.spawn -= dt;
  if (s.spawn <= 0) {
    s.spawn = rnd(0.55, 0.85) - level * 0.3;
    const roll = Math.random();
    const kind = roll < 0.05 ? 'gem' : roll < 0.72 - level * 0.12 ? 'coin' : 'rock';
    s.items.push({ kind, x: rnd(16, W - 16), y: -10, vy: rnd(75, 105) + level * 130 });
  }
  const top = GROUND - 48;
  s.items.forEach((it) => {
    it.y += it.vy * dt;
    const hit = it.y + 4 > top && it.y - 4 < GROUND && Math.abs(it.x - s.hx) < 19;
    if (hit && !it.gone) {
      it.gone = true;
      if (it.kind === 'rock') {
        s.lives -= 1;
        s.flash = 0.35;
        s.fx.push({ x: it.x, y: it.y, text: '−1 ♥', color: '#ff6b6b', t: 0 });
        play('crack');
      } else {
        const v = it.kind === 'gem' ? 5 : 1;
        s.score += v;
        s.fx.push({ x: it.x, y: it.y, text: `+${v} 🎟️`, color: it.kind === 'gem' ? '#7fe3f0' : '#f6c343', t: 0 });
        play('coin');
      }
    }
    if (it.y > GROUND + 4) it.gone = true;
  });
  s.items = s.items.filter((it) => !it.gone);
  if (s.lives <= 0) s.over = true;
}
function drawGold(ctx, s) {
  pixelSky(ctx, ['#141a33', '#1d2340', '#2a2a4e', '#3d3358', '#5a3d5c', '#7a4a5a', '#a05e58', '#c0785a']);
  pixelStars(ctx, 1);
  pixelMoon(ctx, 410, 45, 14);
  castleRow(ctx, 30, GROUND, 1.25, '#2a2238', '#ffcf6a');
  castleRow(ctx, 95, GROUND, 0.75, '#3a2f48', null);
  stoneGround(ctx, 0);
  torch(ctx, 44, GROUND - 60, s.t);
  torch(ctx, W - 44, GROUND - 60, s.t);
  s.items.forEach((it) => {
    if (it.kind === 'coin') coin(ctx, it.x, it.y, s.t + it.x);
    else if (it.kind === 'gem') sprite(ctx, it.x - 3.5, it.y - 3.5, GEM, GEM_PAL, 1.4);
    else sprite(ctx, it.x - 5, it.y - 4, ROCK, ROCK_PAL, 1.3);
  });
}

// ---------- 🐉 Fuga do Dragão (pula e abaixa) ----------
const RUN_X = 95;
// cenários: a cada 300 m muda (e depois recomeça)
const RUN_LEVELS = [
  { name: 'Muralhas ao entardecer', sky: ['#1f1426', '#2b1d2e', '#46222f', '#6a2c30', '#8a3b2e', '#b0553a', '#d0753f', '#e08a4a'], far: '#4a2c34', near: '#2e1f2a', lit: '#ffc56a', ground: 'stone', moon: '#ffe3b0' },
  { name: 'Floresta sombria', sky: ['#0b1a14', '#0f2219', '#132b1f', '#183626', '#1f432f', '#2a5639', '#386b46', '#4a8054'], far: '#163322', near: '#0d2016', ground: 'grass', moon: '#d9f99d', trees: true },
  { name: 'Montanhas nevadas', sky: ['#5b7fb0', '#6f90bd', '#86a3c9', '#9db6d4', '#b4c8de', '#c9d8e8', '#dde7f1', '#eef3f8'], far: '#8aa0bd', near: '#5f7591', ground: 'snow', moon: '#ffffff', peaks: true },
  { name: 'Covil do dragão', sky: ['#120606', '#1f0808', '#2e0b0b', '#45100c', '#62180e', '#842412', '#a83414', '#c94a18'], far: '#2a0b0b', near: '#160505', lit: '#ff6b3d', ground: 'lava', moon: '#ff9f43', volcano: true }
];
const runLevelAt = (dist) => Math.floor(dist / 20 / 300);
const makeRun = () => ({ y: 0, vy: 0, dist: 0, speed: 165, obs: [], coins: [], next: 1.4, nextCoin: 0.9, score: 0, air: false, duck: false, lv: 0 });
function stepRun(s, dt, keys) {
  s.t += dt;
  s.speed = Math.min(380, 165 + s.t * 4);
  s.dist += s.speed * dt;
  const lv = runLevelAt(s.dist);
  if (lv !== s.lv) {
    s.lv = lv;
    s.fx.push({ x: W / 2, y: 80, text: `Nível ${lv + 1} · ${RUN_LEVELS[lv % RUN_LEVELS.length].name}`, color: '#ffe066', t: 0, big: true });
    play('grow');
  }
  s.duck = Boolean(keys.down) && !s.air;
  if (keys.jump && !s.air && !keys.down) {
    s.vy = 520;
    s.air = true;
    play('jump');
  }
  keys.jump = false;
  if (s.air) {
    // toque rápido = pulo baixo (solta cedo e o impulso é cortado); segurando = pulo alto
    if (!keys.hold && s.vy > 280) s.vy = 280;
    // ↓ no ar desce rápido
    s.vy -= (keys.down ? 3400 : 1500) * dt;
    s.y += s.vy * dt;
    if (s.y <= 0) {
      s.y = 0;
      s.vy = 0;
      s.air = false;
    }
  }
  s.next -= dt;
  if (s.next <= 0) {
    const roll = Math.random();
    const bats = s.t > 8;
    let o;
    if (bats && roll < 0.32) {
      // morcego: baixo (pula), na cabeça (abaixa) ou alto (passa)
      const lane = Math.random() < 0.6 ? 'head' : Math.random() < 0.5 ? 'low' : 'high';
      const y = lane === 'head' ? GROUND - 44 : lane === 'low' ? GROUND - 14 : GROUND - 78;
      o = { kind: 'bat', x: W + 20, y, w: 22, h: 10 };
    } else if (roll < 0.7) o = { kind: 'barrel', x: W + 20, w: 18, h: 20, stack: s.t > 20 && Math.random() < 0.3 ? 2 : 1 };
    else o = { kind: 'spikes', x: W + 20, w: R(rnd(22, 40)), h: 12 };
    s.obs.push(o);
    s.next = rnd(0.85, 1.6) * (220 / s.speed) + 0.3;
  }
  s.nextCoin -= dt;
  if (s.nextCoin <= 0) {
    const n = R(rnd(3, 6));
    const high = Math.random() < 0.45;
    for (let i = 0; i < n; i += 1) s.coins.push({ x: W + 20 + i * 18, y: GROUND - (high ? 72 + Math.sin((i / (n - 1)) * Math.PI) * 20 : 16) });
    s.nextCoin = rnd(1.4, 2.6);
  }
  const mv = s.speed * dt;
  s.obs.forEach((o) => (o.x -= mv * (o.kind === 'bat' ? 1.15 : 1)));
  s.coins.forEach((c) => (c.x -= mv));
  s.obs = s.obs.filter((o) => o.x + o.w > -30);
  s.coins = s.coins.filter((c) => c.x > -10 && !c.got);
  // corpo do herói (abaixado: metade da altura)
  const feet = GROUND - s.y;
  const top = feet - (s.duck ? 26 : 48);
  const hx1 = RUN_X - 9;
  const hx2 = RUN_X + 9;
  s.obs.forEach((o) => {
    let oy1;
    let oy2;
    if (o.kind === 'bat') {
      oy1 = o.y - o.h / 2;
      oy2 = o.y + o.h / 2;
    } else {
      oy2 = GROUND;
      oy1 = GROUND - o.h * (o.stack || 1);
    }
    if (hx2 > o.x + 3 && hx1 < o.x + o.w - 3 && feet > oy1 + 3 && top < oy2 - 2) {
      s.over = true;
      s.flash = 0.4;
      play('crack');
    }
  });
  s.coins.forEach((c) => {
    if (Math.abs(c.x - RUN_X) < 13 && c.y > top - 4 && c.y < feet + 4) {
      c.got = true;
      s.score += 1;
      s.fx.push({ x: c.x, y: c.y, text: '+1', color: '#f6c343', t: 0 });
      play('coin');
    }
  });
}
function drawRun(ctx, s) {
  const L = RUN_LEVELS[s.lv % RUN_LEVELS.length];
  pixelSky(ctx, L.sky);
  if (L.ground === 'grass' || L.volcano) pixelStars(ctx, 3 + s.lv, 0, 0.5);
  pixelMoon(ctx, 380, 55, 20, L.moon);
  if (L.peaks) {
    // montanhas nevadas lá longe
    for (let x = 0; x < W; x++) {
      const o = x + s.dist * 0.1;
      const h = 70 + Math.abs(Math.sin(o * 0.013)) * 70 + Math.sin(o * 0.041) * 10;
      ctx.fillStyle = '#7d93ab';
      ctx.fillRect(x, R(GROUND - h), 1, R(h));
      ctx.fillStyle = '#f8fafc';
      if (h > 110) ctx.fillRect(x, R(GROUND - h), 1, R((h - 110) * 0.8) + 2);
    }
  }
  if (L.volcano) {
    // vulcão soltando fumaça
    const vx = W - ((s.dist * 0.08) % (W + 200)) + 100;
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = '#2a0b0b';
      ctx.fillRect(R(vx - 90 + i), R(GROUND - 30 - i * 1.1), 1, R(30 + i * 1.1));
      ctx.fillRect(R(vx + 90 - i), R(GROUND - 30 - i * 1.1), 1, R(30 + i * 1.1));
    }
    ctx.fillStyle = '#ff6b3d';
    ctx.fillRect(R(vx - 6), R(GROUND - 130), 12, 4);
    ctx.fillStyle = 'rgba(80,60,60,0.5)';
    for (let k = 0; k < 4; k++) ctx.fillRect(R(vx - 10 + Math.sin(s.t + k) * 6), R(GROUND - 140 - k * 12 - ((s.t * 10) % 12)), 20, 8);
  }
  if (L.trees) {
    // floresta escura: pinheiros em duas fileiras
    [[0.2, '#163322', 90], [0.45, '#0d2016', 70]].forEach(([k, col, hh]) => {
      for (let i = -1; i < 14; i++) {
        const x = i * 40 - ((s.dist * k) % 40);
        ctx.fillStyle = col;
        roof(ctx, x, 20, GROUND - 4, hh - (i % 3) * 12);
        ctx.fillRect(R(x + 9), GROUND - 6, 3, 6);
      }
    });
  } else {
    castleRow(ctx, s.dist * 0.15, GROUND - 20, 0.7, L.far, null);
    castleRow(ctx, s.dist * 0.4, GROUND, 1.1, L.near, L.lit || null);
  }
  const fire = Math.sin(s.t * 1.7) > 0.9;
  dragon(ctx, 52 + Math.sin(s.t * 1.3) * 10, 70 + Math.sin(s.t * 2.1) * 8, s.t, fire);
  // chão de cada cenário
  if (L.ground === 'stone') stoneGround(ctx, s.dist);
  else {
    const top = { grass: '#2f6b3a', snow: '#f1f5f9', lava: '#3a1410' }[L.ground];
    const body = { grass: '#3b2a1a', snow: '#cbd5e1', lava: '#1a0a08' }[L.ground];
    ctx.fillStyle = body;
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = top;
    ctx.fillRect(0, GROUND, W, 4);
    for (let x = -((s.dist) % 16); x < W; x += 16) {
      ctx.fillStyle = L.ground === 'lava' ? (Math.sin(s.t * 4 + x) > 0 ? '#ff6b3d' : '#c2410c') : L.ground === 'snow' ? '#ffffff' : '#4d8a4f';
      ctx.fillRect(R(x), GROUND + (L.ground === 'lava' ? 10 : 4), L.ground === 'lava' ? 6 : 2, 2);
    }
  }
  s.coins.forEach((c) => coin(ctx, c.x, c.y, s.t + c.x * 0.01));
  s.obs.forEach((o) => {
    if (o.kind === 'barrel') {
      for (let k = 0; k < (o.stack || 1); k += 1) sprite(ctx, o.x, GROUND - o.h * (k + 1), BARREL, BARREL_PAL, 2);
    } else if (o.kind === 'spikes') {
      ctx.fillStyle = '#3d2b1f';
      ctx.fillRect(R(o.x), GROUND - 3, o.w, 3);
      ctx.fillStyle = L.ground === 'snow' ? '#a5f3fc' : '#c9ccd1';
      for (let i = 0; i < o.w; i += 6) roof(ctx, o.x + i + 3, 0, GROUND - 3, 9);
    } else sprite(ctx, o.x, o.y - 6, Math.sin(s.t * 14) > 0 ? BAT_A : BAT_B, BAT_PAL, 2);
  });
}

// ---------- ☁️ Escalada das Nuvens ----------
const SKY_START = GROUND;
// conforme sobe: nuvens → pedras flutuantes → vila e castelo do céu → tempestade → espaço
const SKY_ZONES = [
  { from: 0, kind: 'cloud', name: 'Céu de nuvens', icon: '☁️' },
  { from: 150, kind: 'rock', name: 'Pedras flutuantes', icon: '🪨' },
  { from: 300, kind: 'village', name: 'Vila e castelo do céu', icon: '🏰' },
  { from: 450, kind: 'storm', name: 'Nuvens de tempestade', icon: '⛈️' },
  { from: 600, kind: 'space', name: 'O espaço', icon: '🌌' }
];
const zoneAt = (m) => [...SKY_ZONES].reverse().find((z) => m >= z.from) || SKY_ZONES[0];
const metersAt = (y) => Math.max(0, Math.floor((SKY_START - y) / 6));
// pulo: sobe ~100 px; as nuvens são sempre geradas ao alcance da anterior
const SKY_JUMP = 440;
const SKY_G = 900;
const SKY_SPEED = 210;
const SKY_SWAY = 36; // quanto uma nuvem que anda se afasta do lugar dela
// distância de lado que dá para alcançar subindo `gap` px (com folga)
const skyReach = (gap) => {
  const v = SKY_JUMP;
  const t = (v + Math.sqrt(Math.max(0, v * v - 2 * SKY_G * gap))) / SKY_G;
  return SKY_SPEED * t * 0.62;
};
const makeSky = () => {
  // o chão é largo: no começo não dá para cair
  const clouds = [{ x: -40, y: GROUND - 6, w: W + 80, kind: 'ground' }];
  let y = GROUND - 46;
  let cx = W / 2;
  let lastY = y;
  while (y > -60) {
    const w = R(rnd(54, 68));
    cx = clamp(cx + rnd(-90, 90), 10 + w / 2, W - 10 - w / 2);
    clouds.push({ x: cx - w / 2, y, w, kind: 'cloud', vx: 0 });
    lastY = y;
    y -= rnd(32, 44);
  }
  return { hx: W / 2, y: GROUND, vy: -SKY_JUMP, camY: 0, clouds, coins: [], top: lastY, lastX: cx, lastRain: false, score: 0, level: 1, best: 0, target: null, left: false, air: true };
};
function stepSky(s, dt, keys) {
  s.t += dt;
  let dx = 0;
  if (keys.left) dx -= 1;
  if (keys.right) dx += 1;
  if (keys.axis) dx = keys.axis; // 🕹️ joystick de toque
  if (dx) s.target = null;
  if (s.target != null) {
    const d = s.target - s.hx;
    dx = Math.abs(d) < 3 ? 0 : Math.sign(d);
  }
  s.hx += dx * SKY_SPEED * dt;
  if (dx) s.left = dx < 0;
  // dá a volta pelos lados
  if (s.hx < -10) s.hx += W + 20;
  if (s.hx > W + 10) s.hx -= W + 20;
  const prev = s.y;
  s.vy += 900 * dt;
  s.y += s.vy * dt;
  // nuvens que andam
  s.clouds.forEach((c) => {
    if (c.vx) {
      c.x += c.vx * dt;
      const lo = c.home != null ? c.home - SKY_SWAY : 4;
      const hi = c.home != null ? c.home + SKY_SWAY : W - 4 - c.w;
      if ((c.x < lo && c.vx < 0) || (c.x > hi && c.vx > 0)) c.vx *= -1;
    }
  });
  // quica em cima da nuvem (só caindo)
  if (s.vy > 0) {
    const c = s.clouds.find((k) => !k.gone && prev <= k.y + 1 && s.y >= k.y && s.hx > k.x - 6 && s.hx < k.x + k.w + 6);
    if (c) {
      s.y = c.y;
      s.vy = -SKY_JUMP;
      play('jump');
      if (c.kind === 'rain') {
        c.gone = true;
        s.fx.push({ x: c.x + c.w / 2, y: c.y, text: '💧', color: '#7fb3ff', t: 0 });
      }
    }
  }
  // câmera sobe junto
  const sy = s.y - s.camY;
  if (sy < 110) s.camY = s.y - 110;
  const meters = Math.max(0, Math.floor((SKY_START - s.y) / 6));
  s.best = Math.max(s.best, meters);
  const z = zoneAt(s.best);
  if (z.from > (s.zoneFrom ?? 0)) {
    s.zoneFrom = z.from;
    s.fx.push({ x: W / 2, y: s.camY + 140, text: `${z.icon} ${z.name}`, color: '#ffffff', t: 0, big: true });
  }
  const lv = 1 + Math.floor(s.best / 100);
  if (lv > s.level) {
    s.level = lv;
    s.fx.push({ x: W / 2, y: s.camY + 90, text: `Nível ${lv}!`, color: '#ffe066', t: 0, big: true });
    play('grow');
  }
  // nuvens novas lá em cima (sempre ao alcance da anterior)
  while (s.top > s.camY - 80) {
    const L = s.level;
    const gap = Math.min(64, 32 + L * 3 + rnd(0, 12));
    s.top -= gap;
    const roll = Math.random();
    const zone = zoneAt(metersAt(s.top)).kind;
    // nuvem que some: chuva (mais na tempestade) — nunca duas seguidas
    const fragile = !s.lastRain && (zone === 'storm' ? roll < 0.35 : L >= 3 && roll < 0.2);
    const kind = fragile ? 'rain' : L >= 2 && roll < 0.5 ? 'move' : 'cloud';
    const w = R(Math.max(42, rnd(52, 66) - L * 1.5));
    // de lado, no máximo o que dá para alcançar (a que anda conta o quanto ela se afasta)
    const reach = Math.max(24, skyReach(gap) - (kind === 'move' ? SKY_SWAY : 0));
    const cx = clamp(s.lastX + rnd(-reach, reach), 10 + w / 2, W - 10 - w / 2);
    const x = cx - w / 2;
    const c = { x, y: s.top, w, kind, zone, deco: Math.random(), vx: kind === 'move' ? (Math.random() < 0.5 ? -1 : 1) * Math.min(70, 26 + L * 5) : 0 };
    if (kind === 'move') c.home = x;
    s.clouds.push(c);
    s.lastX = cx;
    s.lastRain = fragile;
    if (Math.random() < 0.35) s.coins.push({ x: cx, y: c.y - 12, cloud: c });
  }
  // moedas
  s.coins.forEach((m) => {
    if (m.cloud && m.cloud.vx) m.x = m.cloud.x + m.cloud.w / 2;
    if (!m.got && Math.abs(m.x - s.hx) < 12 && m.y > s.y - 50 && m.y < s.y + 4) {
      m.got = true;
      s.score += 1;
      s.fx.push({ x: m.x, y: m.y, text: '+1', color: '#f6c343', t: 0 });
      play('coin');
    }
  });
  s.clouds = s.clouds.filter((c) => c.y - s.camY < H + 30 && !(c.gone && c.kind === 'rain' && c.y - s.camY > H));
  s.coins = s.coins.filter((m) => !m.got && m.y - s.camY < H + 30);
  // caiu lá embaixo
  if (s.y - s.camY > H + 30) {
    s.over = true;
    play('fail');
  }
  s.air = true;
}
// plataforma de cada mundo
function platform(ctx, c, t) {
  const X = R(c.x);
  const Y = R(c.y);
  const w = c.w;
  if (c.zone === 'rock' || c.zone === 'space') {
    // pedra flutuante (no espaço: asteroide sem grama)
    const space = c.zone === 'space';
    const top = space ? '#8b7fa8' : '#5fa04e';
    const body = space ? '#4b4466' : '#6b625a';
    const dark = space ? '#2e2944' : '#4a433c';
    ctx.fillStyle = body;
    ctx.fillRect(X, Y, w, 6);
    for (let i = 0; i < 6; i++) ctx.fillRect(X + 4 + i * 2, Y + 6 + i * 2, w - 8 - i * 4, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(X + R(w * 0.3), Y + 8, 3, 3);
    ctx.fillRect(X + R(w * 0.6), Y + 11, 2, 2);
    ctx.fillStyle = top;
    ctx.fillRect(X, Y, w, 2);
    if (space) {
      ctx.fillStyle = '#c4b5fd';
      ctx.fillRect(X + 3, Y + 2, 2, 2);
    } else if (c.deco > 0.6) {
      ctx.fillStyle = '#3f7a34';
      ctx.fillRect(X + w - 8, Y - 3, 2, 3);
    }
    if (c.kind === 'rain') {
      ctx.fillStyle = '#f87171';
      ctx.fillRect(X + R(w / 2) - 3, Y + 3, 6, 1); // rachada: some
    }
    return;
  }
  if (c.zone === 'village') {
    // tábua em cima de uma nuvenzinha, às vezes com uma casinha do céu
    cloud(ctx, c.x + 2, c.y + 4, w - 4, c.kind === 'rain' ? 'rain' : 'cloud', t);
    ctx.fillStyle = '#8a5528';
    ctx.fillRect(X, Y, w, 3);
    ctx.fillStyle = '#b0773e';
    ctx.fillRect(X, Y, w, 1);
    if (c.deco > 0.55 && c.kind !== 'rain') {
      const hx = X + R(w * 0.55);
      ctx.fillStyle = '#efe4c8';
      ctx.fillRect(hx, Y - 10, 12, 10);
      ctx.fillStyle = c.deco > 0.8 ? '#2563eb' : '#b91c1c';
      roof(ctx, hx, 12, Y - 10, 7);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(hx + 2, Y - 7, 2, 2);
    }
    return;
  }
  if (c.zone === 'storm') {
    cloud(ctx, c.x, c.y, w, c.kind === 'rain' ? 'storm' : 'dark', t);
    return;
  }
  cloud(ctx, c.x, c.y, w, c.kind, t);
}
function drawSky(ctx, s) {
  const m = Math.max(0, Math.floor(-s.camY / 6) + 20);
  const hex = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const lerp = (a, b, k) => a.map((v, i) => R(v + (b[i] - v) * clamp(k, 0, 1)));
  // cores do céu de cada mundo (de cima para baixo)
  const SKIES = {
    cloud: [[92, 156, 214], [120, 176, 224], [150, 196, 232], [184, 216, 240]],
    rock: [[70, 90, 160], [120, 110, 170], [200, 140, 140], [240, 190, 140]],
    village: [[255, 200, 120], [255, 214, 150], [255, 228, 180], [255, 240, 210]],
    storm: [[30, 34, 44], [44, 50, 62], [60, 66, 80], [78, 84, 98]],
    space: [[2, 2, 10], [6, 6, 22], [10, 10, 34], [16, 14, 46]]
  };
  const z = zoneAt(m);
  const zi = SKY_ZONES.indexOf(z);
  const next = SKY_ZONES[zi + 1];
  const k = next ? (m - (next.from - 40)) / 40 : 0; // mistura nos últimos 40 m
  const bands = SKIES[z.kind].map((c, i) => hex(next ? lerp(c, SKIES[next.kind][i], k) : c));
  pixelSky(ctx, bands.flatMap((b) => [b, b]));
  if (z.kind === 'space' || (next && next.kind === 'space' && k > 0)) {
    pixelStars(ctx, 7, (-s.camY * 0.05) % H, 0.9);
    // planeta com anel
    pixelMoon(ctx, 390, 70 + ((-s.camY * 0.02) % 40), 22, '#c084fc');
    ctx.fillStyle = '#f5d0fe';
    ctx.fillRect(360, 70 + ((-s.camY * 0.02) % 40), 60, 2);
  }
  if (z.kind === 'village') {
    // castelo do céu em cima de uma nuvem, lá no fundo
    const cy = 120 + ((-s.camY * 0.08) % 60);
    cloud(ctx, 300, cy + 6, 150, 'cloud', s.t);
    castlePiece(ctx, 300, cy + 6, 0.8, '#e8d5b0', '#fde68a');
  }
  if (z.kind === 'storm') {
    // relâmpago de vez em quando
    const flash = Math.sin(s.t * 1.3) > 0.985;
    if (flash) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fef9c3';
      let x = 120 + ((s.t * 97) % 240);
      for (let y = 0; y < 140; y += 10) {
        ctx.fillRect(R(x), y, 2, 10);
        x += Math.sin(y) * 8;
      }
    }
    ctx.fillStyle = 'rgba(160,190,230,0.5)';
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 53 + R(s.t * 40)) % W, (i * 31 + R(s.t * 300)) % H, 1, 4);
  }
  ctx.save();
  ctx.translate(0, R(-s.camY));
  if (s.camY > -300) {
    castleRow(ctx, 40, GROUND, 1.1, '#6b7a99', null);
    stoneGround(ctx, 0);
  }
  s.clouds.forEach((c) => {
    if (c.kind === 'ground' || c.gone) return;
    platform(ctx, c, s.t);
  });
  s.coins.forEach((mm) => coin(ctx, mm.x, mm.y, s.t + mm.x));
  ctx.restore();
}

const GAME_FNS = {
  gold: { make: makeGold, step: stepGold, draw: drawGold },
  run: { make: makeRun, step: stepRun, draw: drawRun },
  sky: { make: makeSky, step: stepSky, draw: drawSky }
};
const earnedOf = (id, s) => (id === 'run' ? s.score + Math.floor(s.dist / 20 / 25) : id === 'sky' ? s.score + Math.floor(s.best / 20) : s.score);

// =========================================================
// 🕹️ CONTROLES DE TOQUE (celular e tablet)
// =========================================================
// joystick de lado: o polegar arrasta a bolinha; quanto mais longe, mais rápido
function Joystick({ keys }) {
  const baseRef = useRef(null);
  const [knob, setKnob] = useState(0);
  const move = (e) => {
    const r = baseRef.current.getBoundingClientRect();
    const radius = r.width / 2;
    let a = (e.clientX - (r.left + radius)) / (radius * 0.75);
    a = clamp(a, -1, 1);
    if (Math.abs(a) < 0.12) a = 0;
    keys.current.axis = a;
    setKnob(a);
  };
  const end = () => {
    keys.current.axis = 0;
    setKnob(0);
  };
  return (
    <div
      ref={baseRef}
      className="vg-joy"
      data-no-hold=""
      role="slider"
      aria-label="Joystick: arraste para os lados"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={knob}
      onPointerDown={(e) => {
        e.preventDefault();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* nada */
        }
        move(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons || e.pointerType !== 'mouse') move(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <span className="vg-joy-arrow left">◀</span>
      <span className="vg-joy-arrow right">▶</span>
      <span className="vg-joy-knob" style={{ transform: `translateX(${knob * 70}%)` }} />
    </div>
  );
}
// botões de pular / abaixar (Fuga do Dragão)
function RunButtons({ keys }) {
  const press = (k) => (e) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* nada */
    }
    if (k === 'jump') {
      keys.current.jump = true;
      keys.current.hold = true;
    } else keys.current.down = true;
  };
  const release = (k) => () => {
    if (k === 'jump') keys.current.hold = false;
    else keys.current.down = false;
  };
  return (
    <>
      <button type="button" className="vg-pad-btn" data-no-hold="" aria-label="Abaixar" onPointerDown={press('down')} onPointerUp={release('down')} onPointerCancel={release('down')}>
        ⬇
      </button>
      <button type="button" className="vg-pad-btn jump" data-no-hold="" aria-label="Pular" onPointerDown={press('jump')} onPointerUp={release('jump')} onPointerCancel={release('jump')}>
        ⬆
      </button>
    </>
  );
}

// =========================================================
// TELA DO JOGO
// =========================================================
function GameStage({ id, hero, onExit }) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const heroRef = useRef(null);
  const stateRef = useRef(null);
  const keys = useRef({});
  const [hud, setHud] = useState({});
  const [phase, setPhase] = useState('ready'); // ready | play | pause | over
  const [noEnergy, setNoEnergy] = useState(false);
  const energy = useEnergy();
  const begin = () => {
    if (phaseRef.current === 'pause') return setPhase('play');
    if (phaseRef.current !== 'ready') return;
    if (!spendEnergy(1)) {
      setNoEnergy(true);
      play('fail');
      return;
    }
    setNoEnergy(false);
    setPhase('play');
  };
  const [result, setResult] = useState(null);
  const [scale, setScale] = useState(1);
  const [pose, setPose] = useState({ walk: false, left: false, air: false, duck: false });
  const beginRef = useRef(() => {});
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  beginRef.current = begin;
  const game = GAMES.find((g) => g.id === id);
  const fns = GAME_FNS[id];

  const reset = () => {
    stateRef.current = { ...fns.make(), t: 0, fx: [], flash: 0, over: false };
    keys.current = {};
    setResult(null);
    setPhase('ready');
  };
  useEffect(reset, [id]);
  // (só no modo de desenvolvimento: deixa testar os níveis pelo console)
  if (import.meta.env.DEV) window.__vgState = stateRef;

  // tamanho: o jogo cabe na tela mantendo 16:9
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // teclado (pelo porteiro do Videogame)
  useEffect(() => {
    const isL = (k) => k === 'ArrowLeft' || k === 'a' || k === 'A';
    const isR = (k) => k === 'ArrowRight' || k === 'd' || k === 'D';
    const isUp = (k) => k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W';
    const isDown = (k) => k === 'ArrowDown' || k === 's' || k === 'S';
    const down = (e) => {
      const k = e.key;
      if (k === 'Escape') {
        if (phaseRef.current === 'play') setPhase('pause');
        else onExit();
        return true;
      }
      if (k === 'p' || k === 'P') {
        if (phaseRef.current === 'play') setPhase('pause');
        else if (phaseRef.current === 'pause') setPhase('play');
        return true;
      }
      if ((phaseRef.current === 'ready' || phaseRef.current === 'pause') && (k === ' ' || k === 'Enter')) {
        e.preventDefault();
        beginRef.current();
        return true;
      }
      if (phaseRef.current === 'over' && (k === ' ' || k === 'Enter')) {
        e.preventDefault();
        reset();
        return true;
      }
      if (isL(k)) keys.current.left = true;
      if (isR(k)) keys.current.right = true;
      if (isDown(k)) {
        e.preventDefault();
        keys.current.down = true;
      }
      if (isUp(k)) {
        e.preventDefault();
        if (!e.repeat) keys.current.jump = true;
        keys.current.hold = true;
      }
      return true;
    };
    const up = (e) => {
      const k = e.key;
      if (isL(k)) keys.current.left = false;
      if (isR(k)) keys.current.right = false;
      if (isUp(k)) keys.current.hold = false;
      if (isDown(k)) keys.current.down = false;
    };
    setVideogameKeyHandler(down);
    window.addEventListener('keyup', up, true);
    return () => {
      setVideogameKeyHandler(null);
      window.removeEventListener('keyup', up, true);
    };
  }, [id]);

  // laço do jogo
  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let raf = 0;
    let last = performance.now();
    let lastHud = '';
    let lastPose = '';
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      if (!s) return;
      if (phaseRef.current === 'play' && !s.over) {
        fns.step(s, dt, keys.current);
        if (s.over) {
          const earned = earnedOf(id, s);
          payTickets(earned);
          const best = readBest();
          const record = earned > (best[id] || 0);
          if (record) saveBest({ ...best, [id]: earned });
          setResult({
            earned,
            record,
            best: Math.max(earned, best[id] || 0),
            extra: id === 'run' ? `${Math.floor(s.dist / 20)} metros de fuga` : id === 'sky' ? `${s.best} metros · nível ${s.level}` : null
          });
          play(earned > 0 ? 'coin' : 'fail');
          setPhase('over');
        }
      }
      if (phaseRef.current === 'play' || !s.drawn) {
        s.fx.forEach((f) => (f.t += dt));
        s.fx = s.fx.filter((f) => f.t < (f.big ? 1.6 : 0.9));
        if (s.flash > 0) s.flash -= dt;
      }
      s.drawn = true;
      fns.draw(ctx, s);
      // números que sobem
      const camY = id === 'sky' ? s.camY : 0;
      s.fx.forEach((f) => {
        const life = f.big ? 1.6 : 0.9;
        ctx.globalAlpha = 1 - f.t / life;
        ctx.font = f.big ? 'bold 22px "Segoe UI", system-ui, sans-serif' : 'bold 11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        const y = R(f.y - camY - f.t * 26);
        ctx.strokeText(f.text, R(f.x), y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, R(f.x), y);
        ctx.globalAlpha = 1;
      });
      if (s.flash > 0) {
        ctx.fillStyle = `rgba(200, 30, 30, ${s.flash})`;
        ctx.fillRect(0, 0, W, H);
      }
      // herói (o desenho de verdade, por cima do canvas)
      const hx = id === 'run' ? RUN_X : s.hx;
      const feet = id === 'run' ? GROUND - s.y : id === 'sky' ? s.y - s.camY : GROUND;
      if (heroRef.current) {
        heroRef.current.style.left = `${(hx / W) * 100}%`;
        heroRef.current.style.top = `${(feet / H) * 100}%`;
      }
      const p =
        id === 'gold'
          ? { walk: s.walking, left: s.left, air: false, duck: false }
          : id === 'run'
          ? { walk: !s.air && !s.duck && phaseRef.current === 'play', left: false, air: s.air, duck: s.duck }
          : { walk: false, left: s.left, air: phaseRef.current === 'play', duck: false };
      const pk = JSON.stringify(p);
      if (pk !== lastPose) {
        lastPose = pk;
        setPose(p);
      }
      const h = {
        lives: s.lives,
        meters: id === 'run' ? Math.floor(s.dist / 20) : id === 'sky' ? s.best : null,
        level: id === 'sky' ? s.level : null,
        earned: earnedOf(id, s)
      };
      const hk = JSON.stringify(h);
      if (hk !== lastHud) {
        lastHud = hk;
        setHud(h);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [id]);

  const toWorld = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  const onDown = (e) => {
    if (phase === 'ready' || phase === 'pause') {
      begin();
      return;
    }
    if (phase !== 'play') return;
    const [x, y] = toWorld(e);
    const s = stateRef.current;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* nada */
    }
    if (id === 'gold' || id === 'sky') s.target = x;
    if (id === 'run') {
      // toque em cima pula, embaixo abaixa
      if (y < H * 0.6) {
        keys.current.jump = true;
        keys.current.hold = true;
      } else keys.current.down = true;
    }
  };
  const onMove = (e) => {
    if ((id !== 'gold' && id !== 'sky') || phase !== 'play') return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) return;
    stateRef.current.target = toWorld(e)[0];
  };
  const onUp = () => {
    keys.current.hold = false;
    keys.current.down = false;
    if (stateRef.current) stateRef.current.target = null;
  };

  return (
    <div className="vg-game">
      <div className="vg-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit} title="Voltar aos jogos (Esc)">
          ← Jogos
        </button>
        <b className="vg-hud-name">
          {game.icon} {game.name}
        </b>
        <span className="vg-hud-stats">
          {hud.lives != null && <span title="Vidas">{'❤️'.repeat(Math.max(0, hud.lives))}{'🖤'.repeat(Math.max(0, 3 - hud.lives))}</span>}
          {hud.level != null && <span title="Nível">⭐ Nível {hud.level}</span>}
          {hud.meters != null && <span className="vg-meters" title="Metros">{String(hud.meters).padStart(5, '0')} m</span>}
          <span className="vg-earn" title="Tickets que você vai ganhar">🎟️ +{hud.earned || 0}</span>
        </span>
        {(phase === 'play' || phase === 'pause') && (
          <button type="button" className="vg-btn ghost" onClick={() => setPhase(phase === 'play' ? 'pause' : 'play')} title="Pausar (P)">
            {phase === 'play' ? '⏸' : '▶'}
          </button>
        )}
      </div>
      <div className={`vg-play ${IS_TOUCH ? 'has-pad' : ''}`}>
      <div className="vg-stage" ref={stageRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} data-game={id}>
        <canvas ref={canvasRef} width={W} height={H} />
        <div ref={heroRef} className={`vg-hero ${pose.duck ? 'duck' : ''}`} style={{ '--vg-s': scale }}>
          <div className="vg-hero-box">
            <HeroModel hero={hero} size={scale * 0.31} pose={pose.air ? 'jump' : pose.walk ? 'walk' : null} flip={pose.left} />
          </div>
        </div>
        {phase === 'ready' && (
          <div className="vg-overlay">
            <div className="vg-card">
              <span className="vg-card-icon">{game.icon}</span>
              <h3>{game.name}</h3>
              <p>{game.desc}</p>
              <p className="vg-how">🎮 {game.how}</p>
              {noEnergy ? (
                <div className="vg-noenergy">
                  <b>⚡ Sem energia</b>
                  <span>Ganhe energia sendo produtivo: termine um Pomodoro (+2 ⚡), uma tarefa (+1 ⚡), suba uma habilidade de nível ou estude flashcards (+1 ⚡). Amanhã você ganha {ENERGY_DAILY} ⚡ de novo.</span>
                </div>
              ) : (
                <>
                  <button type="button" className="vg-btn primary" onClick={begin} disabled={energy < 1}>
                    Começar · ⚡ 1
                  </button>
                  <small>ou aperte Espaço · você tem ⚡ {energy}</small>
                </>
              )}
            </div>
          </div>
        )}
        {phase === 'pause' && (
          <div className="vg-overlay">
            <div className="vg-card">
              <h3>⏸ Pausado</h3>
              <button type="button" className="vg-btn primary" onClick={() => setPhase('play')}>
                Continuar
              </button>
              <button type="button" className="vg-btn" onClick={onExit}>
                Voltar aos jogos
              </button>
            </div>
          </div>
        )}
        {phase === 'over' && result && (
          <div className="vg-overlay">
            <div className="vg-card">
              <h3>⚔️ Fim de jogo!</h3>
              {result.extra && <p>{result.extra}</p>}
              <div className="vg-prize">
                +{result.earned} <span>🎟️</span>
              </div>
              <p className="vg-how">{result.record && result.earned > 0 ? '🏆 Novo recorde!' : `Recorde: ${result.best} 🎟️`}</p>
              <small>Troque os tickets com o Alberto, o Anfíbio, na vila do Santuário (10 🎟️ = 1 🪙).</small>
              <button type="button" className="vg-btn primary" onClick={reset}>
                Jogar de novo
              </button>
              <button type="button" className="vg-btn" onClick={onExit}>
                Voltar aos jogos
              </button>
            </div>
          </div>
        )}
      </div>
      {IS_TOUCH && (
        <div className={`vg-pad ${phase === 'play' ? '' : 'idle'}`} data-game={id}>
          {id === 'run' ? <RunButtons keys={keys} /> : <Joystick keys={keys} />}
        </div>
      )}
      </div>
    </div>
  );
}

// =========================================================
// JANELA DO VIDEOGAME (menu dos jogos)
// =========================================================
export default function Videogame() {
  const [hero, setHero] = useState(readHero);
  const [playing, setPlaying] = useState(null);
  const tickets = useTickets();
  const energy = useEnergy();
  const [best, setBest] = useState(readBest);
  const exitGame = React.useCallback(() => setPlaying(null), []);

  useEffect(() => {
    const on = (e) => setHero(normalizeHero((e && e.detail) || readHero()));
    window.addEventListener('orbe-hero-changed', on);
    return () => window.removeEventListener('orbe-hero-changed', on);
  }, []);
  // no menu: Esc fecha (o porteiro faz isso quando ninguém usa a tecla)
  useEffect(() => {
    if (playing) return;
    setBest(readBest());
    setVideogameKeyHandler(null);
  }, [playing]);

  return (
    <div className="vg-root" role="dialog" aria-label="Videogame">
      <div className="vg-win">
        <header className="vg-top">
          <span className="vg-title">🎮 Videogame do Reino</span>
          <span className="vg-purse vg-energy" title={`Energia: cada partida gasta 1 ⚡ (máximo ${ENERGY_MAX}). Ganhe com Pomodoro, tarefas, níveis e flashcards. Todo dia você começa com ${ENERGY_DAILY}.`}>
            ⚡ {energy}
          </span>
          <span className="vg-purse vg-tickets" title="Seus tickets — troque com o Alberto, o Anfíbio, na vila do Santuário">
            🎟️ {tickets}
          </span>
          <button type="button" className="vg-close nr-window-close" title="Fechar (Esc)" aria-label="Fechar" onClick={() => setVideogameOpen(false)}>
            ✕
          </button>
        </header>
        {playing && FREE_GAMES[playing] ? (
          <React.Suspense fallback={<div className="pw-sub" style={{ padding: 30 }}>Carregando…</div>}>
            {React.createElement(FREE_GAMES[playing], { onExit: exitGame, hero })}
          </React.Suspense>
        ) : playing ? (
          <GameStage id={playing} hero={hero} onExit={exitGame} />
        ) : (
          <div className="vg-menu vg-compact">
            {/* faixa fina: o herói e as regras em uma linha */}
            <div className="vg-strip">
              <div className="vg-strip-hero">
                <HeroModel hero={hero} size={0.4} />
              </div>
              <span className="vg-strip-txt">
                <b>Escolha um desafio!</b>
                <small>Cada jogo dá 🎟️ tickets · no Santuário, o Alberto 🐸 troca 10 🎟️ por 1 🪙</small>
              </span>
              <span className="vg-strip-chip" title="Ganhe energia terminando Pomodoros, tarefas, níveis e flashcards">
                ⚡ Fliperama gasta 1
              </span>
              <span className="vg-strip-chip free">🧠 Palavras: grátis</span>
            </div>
            {[
              { id: 'arcade', title: '🕹️ Fliperama do Reino', sub: 'ação com o seu personagem', tag: '⚡ 1 por partida', list: GAMES.filter((g) => !g.free) },
              { id: 'words', title: '🧠 Palavras e estudo', sub: 'mente e vocabulário', tag: 'grátis', list: GAMES.filter((g) => g.free) }
            ].map((grp) => (
            <section key={grp.id} className={`vg-group ${grp.id}`}>
              <div className="vg-group-head">
                <h3>{grp.title}</h3>
                <small>{grp.sub}</small>
                <em className="vg-group-tag">{grp.tag}</em>
              </div>
            <div className="vg-list">
              {grp.list.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`vg-game-card vg-${g.id}`}
                  onClick={() => {
                    play('door');
                    setPlaying(g.id);
                  }}
                >
                  <span className="vg-game-icon" aria-hidden="true">
                    {g.icon}
                  </span>
                  <span className="vg-game-txt">
                    <b>{g.name}</b>
                    <span className="vg-game-desc" title={g.desc}>
                      {g.desc}
                    </span>
                    <span className="vg-game-chips">
                      <span className="vg-game-pay">🎟️ {g.pay}</span>
                      {!g.free && best[g.id] ? <span className="vg-game-best">🏆 {best[g.id]}</span> : null}
                    </span>
                  </span>
                  <span className="vg-game-go" aria-hidden="true">
                    ▶
                  </span>
                </button>
              ))}
            </div>
            </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
