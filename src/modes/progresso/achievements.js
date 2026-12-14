// =========================================================
// 🏆 CONQUISTAS
// Cada conquista tem uma meta; ao chegar nela, desbloqueia sozinha e dá
// 🎟️ tickets (com aviso na tela). Bronze, prata, ouro e lenda conforme o tamanho.
// O progresso vem do histórico de XP, do registro de atividades, das
// habilidades, do Santuário e dos recordes do Videogame.
// =========================================================
import { lifetime, readActivity, readProfile, writeActivity } from '../../shared/activity.js';
import { reward } from '../../shared/rewards.js';
import { loadGarden } from '../arvore/lib/garden.js';
import { readProfileValue } from '../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../shared/activeProfile.js';

export const GROUPS = [
  ['foco', '⏱️', 'Foco'],
  ['seq', '🔥', 'Sequência'],
  ['tarefas', '✅', 'Tarefas'],
  ['hab', '⬆️', 'Habilidades'],
  ['estudo', '🎴', 'Estudo'],
  ['santuario', '🌳', 'Santuário'],
  ['jogos', '🎮', 'Videogame'],
  ['palavras', '🧠', 'Palavras'],
  ['livros', '📚', 'Livros']
];

// Cada conquista é uma trilha com níveis (I, II, III…): [meta, tickets] de cada nível.
// desc: texto do próximo nível ({n} vira a meta).
const F = (id, group, icon, name, desc, value, tiers, fmt = null) => ({ id, group, icon, name, desc, value, tiers, fmt });
const H = (m) => `${Math.round(m / 60)}h`; // metas em minutos mostradas em horas
export const ACHIEVEMENTS = [
  F('pomos', 'foco', '🍅', 'Foco', 'Termine {n} Pomodoros', (c) => c.t.pomos, [[1, 5], [10, 15], [50, 40], [200, 100], [500, 200]]),
  F('horas', 'foco', '⏳', 'Horas de foco', 'Some {n} de foco em Pomodoros', (c) => c.t.focus, [[600, 30], [3000, 80], [6000, 150]], H),
  F('seq', 'seq', '🔥', 'Sequência', '{n} dias seguidos fazendo algo', (c) => c.bestStreak, [[3, 10], [7, 30], [30, 120], [100, 300]]),
  F('raizes', 'seq', '🌱', 'Raízes fortes', 'Use o ORBE-G em {n} dias diferentes', (c) => c.activeDays, [[10, 15], [50, 60], [200, 200]]),
  F('tarefas', 'tarefas', '✅', 'Fazedor', 'Conclua {n} tarefas', (c) => c.t.tasks, [[1, 5], [50, 30], [250, 80], [1000, 200]]),
  F('listas', 'tarefas', '📋', 'Listas em dia', 'Complete {n} listas inteiras', (c) => c.t.lists, [[1, 5], [10, 30], [50, 80]]),
  F('diamantes', 'tarefas', '💎', 'Caçador de diamantes', 'Ganhe {n} diamantes', (c) => c.t.diamonds, [[1, 5], [10, 30], [50, 100]]),
  F('niveis', 'hab', '⭐', 'Evoluindo', 'Some {n} níveis nas habilidades', (c) => c.levels, [[1, 5], [25, 40], [100, 120]]),
  F('polimata', 'hab', '🧩', 'Polímata', 'Tenha {n} habilidades com pelo menos 1 nível', (c) => c.skillsStarted, [[3, 15], [5, 40], [10, 100]]),
  F('mestria', 'hab', '🎓', 'Mestria', 'Leve {n} habilidades até o nível máximo', (c) => c.skillsMaxed, [[1, 60], [3, 120], [5, 200]]),
  F('flash', 'estudo', '🎴', 'Memória afiada', 'Faça {n} sessões de flashcards', (c) => c.t.flash, [[1, 5], [10, 25], [50, 80]]),
  F('moedas', 'santuario', '💰', 'Bolsa cheia', 'Junte {n} moedas no Santuário', (c) => c.coins, [[100, 10], [500, 30], [2000, 100]]),
  F('pesca', 'santuario', '🎣', 'Pescador', 'Pesque {n} peixes', (c) => c.fish, [[1, 5], [10, 25], [50, 80]]),
  F('lago', 'santuario', '🐡', 'Colecionador do lago', 'Pesque {n} tipos de peixe', (c) => c.fishKinds, [[2, 10], [3, 25], [5, 60]]),
  F('partidas', 'jogos', '🕹️', 'Jogador', 'Jogue {n} partidas no Videogame', (c) => c.t.games, [[10, 10], [50, 30], [100, 50]]),
  F('ouro', 'jogos', '🪙', 'Mão de ouro', 'Faça {n} tickets numa Chuva de Ouro', (c) => c.best.gold || 0, [[10, 5], [20, 10], [30, 20]]),
  F('dragao', 'jogos', '🐉', 'Mais rápido que o dragão', 'Faça {n} tickets numa Fuga do Dragão', (c) => c.best.run || 0, [[10, 5], [20, 10], [30, 20]]),
  F('ceu', 'jogos', '🌌', 'Até o espaço', 'Faça {n} tickets numa Escalada das Nuvens', (c) => c.best.sky || 0, [[15, 10], [25, 20], [40, 40]]),
  // 🧠 jogos de palavras e estudo (fixas)
  F('pv_acertos', 'palavras', '🟩', 'Desvendador', 'Acerte {n} palavras do dia no Palavreando', (c) => c.w.pvWins, [[1, 5], [10, 20], [50, 60], [150, 150]]),
  F('pv_seq', 'palavras', '📅', 'Vocabulário em dia', 'Acerte a palavra do dia {n} dias seguidos', (c) => c.w.pvBestStreak, [[3, 10], [7, 30], [30, 100]]),
  F('pv_mosca', 'palavras', '🎯', 'Na mosca', 'Acerte a palavra do dia em até 2 tentativas {n} vezes', (c) => c.w.pvFast, [[1, 10], [5, 30], [20, 80]]),
  F('cp_dias', 'palavras', '🔎', 'Olho de águia', 'Complete {n} caça-palavras do dia sem dica', (c) => c.w.cpNoHint, [[1, 5], [10, 25], [50, 80]]),
  F('cp_veloz', 'palavras', '⚡', 'Caçador veloz', 'Complete o caça-palavras do dia em menos de 2 minutos {n} vezes', (c) => c.w.cpFast, [[1, 15], [10, 40]]),
  F('dg_frases', 'palavras', '⌨️', 'Dedos ágeis', 'Digite {n} frases na Digitação', (c) => c.w.dgRounds, [[10, 10], [100, 30], [500, 80]]),
  F('dg_ppm', 'palavras', '🔥', 'Teclado de fogo', 'Chegue a {n} palavras por minuto na Digitação', (c) => c.w.dgBest, [[40, 10], [60, 25], [80, 60], [100, 120]]),
  F('dg_perfeito', 'palavras', '💯', 'Sem errar uma letra', 'Digite {n} frases sem nenhum erro', (c) => c.w.dgPerfect, [[5, 10], [50, 30], [200, 80]]),
  F('ad_partidas', 'palavras', '✋', 'Stop!', 'Jogue {n} partidas de Adedonha', (c) => c.w.adGames, [[1, 5], [25, 25], [100, 60]]),
  F('ad_pontos', 'palavras', '👑', 'Rei da Adedonha', 'Faça {n} pontos numa partida de Adedonha', (c) => c.w.adBest, [[80, 10], [110, 25], [130, 60]]),
  F('ad_completa', 'palavras', '🧾', 'Tudo preenchido', 'Preencha as 12 categorias da Adedonha {n} vezes', (c) => c.w.adFull, [[1, 10], [10, 30], [50, 80]]),
  // 📚 Biblioteca
  F('lv_livros', 'livros', '📚', 'Leitor', 'Termine {n} livros', (c) => c.lib.books, [[1, 15], [5, 40], [12, 100], [30, 200], [100, 400]]),
  F('lv_paginas', 'livros', '📖', 'Devorador de páginas', 'Leia {n} páginas', (c) => c.lib.pages, [[100, 10], [1000, 40], [5000, 120], [20000, 300]]),
  F('lv_citacoes', 'livros', '🪢', 'Guardião de citações', 'Guarde {n} citações', (c) => c.lib.quotes, [[1, 5], [10, 20], [50, 60]]),
  F('lv_generos', 'livros', '🎭', 'Leitor eclético', 'Termine livros de {n} gêneros diferentes', (c) => c.lib.genres, [[2, 10], [5, 40], [10, 100]]),
  F('lv_quadrinhos', 'livros', '💬', 'Fã de quadrinhos', 'Termine {n} quadrinhos', (c) => c.lib.comics, [[1, 10], [10, 40], [50, 120]])
];

// números da 📚 Biblioteca (por perfil)
function libraryStats(pid) {
  try {
    const v = readProfileValue('orbe-estudos-v1', pid, null) || {};
    const books = Array.isArray(v.books) ? v.books : [];
    const done = books.filter((b) => b.total > 0 && (b.done || 0) >= b.total);
    return {
      books: done.length,
      pages: books.reduce((n, b) => n + Math.max(0, Number(b.done) || 0), 0),
      quotes: Array.isArray(v.quotes) ? v.quotes.length : 0,
      genres: new Set(done.flatMap((b) => b.genres || [])).size,
      comics: done.filter((b) => b.kind === 'quadrinho').length
    };
  } catch {
    return { books: 0, pages: 0, quotes: 0, genres: 0, comics: 0 };
  }
}

// números dos jogos de palavras (cada jogo guarda o seu histórico no perfil)
function wordGames() {
  const pid = getActiveProfileId();
  const get = (k) => readProfileValue(k, pid, {}) || {};
  const pv = get('orbe-jogo-palavreando-v1');
  const pvDaily = (pv.history || []).filter((h) => h.mode !== 'treino');
  const cp = get('orbe-jogo-caca-v1');
  const cpDaily = (cp.history || []).filter((h) => h.mode !== 'treino' && !h.hint);
  const dg = get('orbe-jogo-digitacao-v1');
  const ad = get('orbe-jogo-adedonha-v1');
  const adLog = ad.log || [];
  return {
    pvWins: (pv.stats && pv.stats.won) || pvDaily.filter((h) => h.won).length,
    pvBestStreak: (pv.stats && pv.stats.best) || 0,
    pvFast: pvDaily.filter((h) => h.won && h.tries <= 2 && !h.hint).length,
    cpNoHint: cpDaily.length,
    cpFast: cpDaily.filter((h) => h.ms < 120000).length,
    dgRounds: dg.rounds || 0,
    dgBest: dg.best || 0,
    dgPerfect: (dg.log || []).filter((r) => r.perfect).length,
    adGames: adLog.length,
    adBest: adLog.reduce((n, r) => Math.max(n, r.score || 0), 0),
    adFull: adLog.filter((r) => r.filled >= 12).length
  };
}
// texto do primeiro nível quando a meta é 1 (fica no singular)
const ONE = {
  pomos: 'Termine seu primeiro Pomodoro',
  tarefas: 'Conclua sua primeira tarefa',
  listas: 'Complete sua primeira lista inteira',
  diamantes: 'Ganhe seu primeiro diamante',
  niveis: 'Suba uma habilidade de nível',
  mestria: 'Leve uma habilidade até o nível máximo',
  flash: 'Faça sua primeira sessão de flashcards',
  pesca: 'Pesque seu primeiro peixe',
  pv_acertos: 'Acerte sua primeira palavra do dia no Palavreando',
  pv_mosca: 'Acerte a palavra do dia em até 2 tentativas',
  cp_dias: 'Complete um caça-palavras do dia sem dica',
  cp_veloz: 'Complete o caça-palavras do dia em menos de 2 minutos',
  ad_partidas: 'Jogue sua primeira partida de Adedonha',
  ad_completa: 'Preencha as 12 categorias da Adedonha'
};
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
export const TOTAL_TIERS = ACHIEVEMENTS.reduce((n, a) => n + a.tiers.length, 0);
// cor da medalha pelo nível alcançado (0 = ainda nada)
export const tierColor = (reached, total) => (reached <= 0 ? 'none' : reached >= total && total >= 4 ? 'lenda' : reached >= total ? 'ouro' : reached >= 2 ? 'prata' : 'bronze');

const readBest = () => {
  try {
    return JSON.parse(localStorage.getItem('orbe-videogame-best-v2') || '{}') || {};
  } catch {
    return {};
  }
};

/** Tudo o que as conquistas precisam saber agora. */
export function buildContext() {
  const life = lifetime();
  const prof = readProfile();
  const skills = Array.isArray(prof.skills) ? prof.skills : [];
  const lvlOf = (s) => Number(s.level) || 0;
  const g = loadGarden();
  const fishLog = g.fishLog || {};
  return {
    t: life.totals,
    best: readBest(),
    w: wordGames(),
    lib: libraryStats(getActiveProfileId()),
    // níveis: o maior entre o histórico e os níveis de agora (para quem já tinha antes)
    levels: Math.max(life.totals.levels, skills.reduce((n, s) => n + lvlOf(s), 0)),
    skillsStarted: skills.filter((s) => lvlOf(s) >= 1).length,
    skillsMaxed: skills.filter((s) => lvlOf(s) >= (Number(s.maxLevel) || 10)).length,
    coins: g.coins || 0,
    fish: Object.values(fishLog).reduce((n, v) => n + (Number(v) || 0), 0),
    fishKinds: Object.values(fishLog).filter((v) => v > 0).length,
    current: life.current,
    bestStreak: life.best,
    activeDays: life.activeDays,
    days: life.days
  };
}

/** Cada trilha com o nível alcançado, o próximo e o progresso até ele. */
export function achievementsState() {
  const ctx = buildContext();
  const { unlocked } = readActivity();
  return {
    ctx,
    list: ACHIEVEMENTS.map((a) => {
      const v = Math.max(0, a.value(ctx) || 0);
      const tiers = a.tiers.map(([goal, tickets], i) => ({ i, goal, tickets, at: unlocked[`${a.id}:${i}`] || null, ok: v >= goal }));
      const reached = tiers.filter((t) => t.at).length;
      const next = tiers.find((t) => !t.at) || null;
      const prevGoal = next && next.i > 0 ? a.tiers[next.i - 1][0] : 0;
      const pct = next ? Math.min(1, Math.max(0, (v - prevGoal) / (next.goal - prevGoal))) : 1;
      const show = (n) => (a.fmt ? a.fmt(n) : n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')} mil` : String(n));
      return {
        ...a,
        value: v,
        tiers,
        reached,
        next,
        pct,
        complete: !next,
        nextDesc: next ? (next.goal === 1 && ONE[a.id] ? ONE[a.id] : a.desc.replace('{n}', show(next.goal))) : a.desc.replace('{n}', show(a.tiers[a.tiers.length - 1][0])),
        progressText: next ? `${show(Math.min(v, next.goal))} / ${show(next.goal)}` : '',
        lastAt: tiers.filter((t) => t.at).map((t) => t.at).sort().pop() || null
      };
    })
  };
}

/** Desbloqueia os níveis que chegaram na meta (dá os tickets uma vez só). */
export function checkAchievements() {
  const { list } = achievementsState();
  const act = readActivity();
  const fresh = [];
  list.forEach((a) => a.tiers.forEach((t) => !t.at && t.ok && fresh.push({ a, t })));
  if (!fresh.length) return [];
  const now = new Date().toISOString();
  fresh.forEach(({ a, t }) => (act.unlocked[`${a.id}:${t.i}`] = now));
  writeActivity(act);
  const label = ({ a, t }) => `${a.name} ${ROMAN[t.i]}`;
  if (fresh.length > 2) {
    // vários de uma vez (ex.: primeira vez, com histórico antigo): um aviso só
    const sum = fresh.reduce((n, f) => n + f.t.tickets, 0);
    reward({ tickets: sum, reason: `🏆 ${fresh.length} níveis de conquista desbloqueados!`, key: `ach:${fresh.map((f) => `${f.a.id}:${f.t.i}`).join(',')}` });
  } else fresh.forEach((f) => reward({ tickets: f.t.tickets, reason: `🏆 Conquista: ${label(f)}`, key: `ach:${f.a.id}:${f.t.i}` }));
  return fresh;
}

/** Fica de olho: confere sempre que algo muda (e ao abrir o programa). */
let watching = false;
export function installAchievementWatcher() {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  let t = null;
  const later = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      try {
        checkAchievements();
      } catch {
        /* nada */
      }
    }, 1500);
  };
  window.addEventListener('orbe-activity-changed', later);
  window.addEventListener('orbe-garden-changed', later);
  window.addEventListener('storage', later);
  setTimeout(later, 8000);
  setInterval(later, 5 * 60 * 1000);
}
