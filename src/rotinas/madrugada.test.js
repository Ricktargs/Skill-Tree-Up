import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// o motor roda dentro de um useEffect: aqui ele liga na hora, sem tela
vi.mock('react', async (orig) => {
  const m = await orig();
  return { ...m, default: m.default, useEffect: (fn) => fn() };
});

const RT = 'orbe-rotinas-v1__p';
const DAY = 'orbe-rotinas-dia-v1__p';
// dezembro de 2026: dia 11 é sexta. A rotina é de sexta, 22:00 → 02:00
const base = { id: 'r1', name: 'Turno', days: [5], start: '22:00', end: '02:00', nightOn: '2026-12-01', createdOn: '2026-12-01', gemsMiss: 3, gemsDone: 2 };
const at = (d, h, m = 0) => vi.setSystemTime(new Date(2026, 11, d, h, m));
let store;
let R;
let gems;
const boot = async (over = {}, extra = {}) => {
  store = new Map([
    ['rpg_active_profile_id', 'p'],
    [RT, JSON.stringify({ routines: [{ ...base, ...over }] })],
    ...Object.entries(extra)
  ]);
  vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) });
  R = await import('./rotinasStore.js');
  gems = 0;
  const { bridgeActions } = await import('../shared/appBridge.js');
  bridgeActions.takeDiamonds = (n) => ((gems -= n), n);
  bridgeActions.grantDiamonds = (n) => (gems += n);
};
const engine = async () => (await import('./rotinasEngine.js')).useRotinasEngine('p', null);
const r = () => R.getRotinas().data.routines[0];
const log = (type) => R.getRotinas().log.filter((a) => a.type === type);
/** o relógio andando de verdade até o dia/hora, com o motor conferindo a cada 5 s */
const runTo = (d, h, m = 0) => vi.advanceTimersByTime(new Date(2026, 11, d, h, m).getTime() - Date.now());

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('rotina que passa da meia-noite', { timeout: 30000 }, () => {
  it('a madrugada conta no dia em que ela começou', async () => {
    at(11, 21);
    await boot();
    expect(R.statusOf(r()).status).toBe('waiting');
    at(12, 1);
    expect(R.routineDay(r())).toBe('2026-12-11');
    expect(R.nowMinOf(r())).toBe(25 * 60);
    const w = R.windowOf(r());
    expect(new Date(w.start)).toEqual(new Date(2026, 11, 11, 22));
    expect(new Date(w.end)).toEqual(new Date(2026, 11, 12, 2));
    at(12, 12);
    expect(R.statusOf(r()).status).toBe('off'); // sábado não é dia dela
    at(11, 1); // madrugada de sexta: a de quinta não existe
    expect(R.routineDay(r())).toBe('2026-12-11');
    expect(R.statusOf(r()).status).toBe('waiting');
  });

  it('feita inteira: 4 horas na sexta, um atraso, um prêmio e nenhuma falta', async () => {
    at(11, 21, 50);
    await boot({ auto: false });
    await engine();
    runTo(11, 22, 10);
    R.startNow(r());
    runTo(12, 14);
    expect(log('run')).toMatchObject([{ workedMin: 230, date: '2026-12-11' }]);
    expect(log('delay')).toMatchObject([{ delayMin: 10, date: '2026-12-11' }]);
    expect(R.missedOf()).toHaveLength(0);
    expect(gems).toBe(2);
    expect(R.runOf('r1')).toBe(null);
  });

  it('não feita: uma falta só, na sexta, e os diamantes saem uma vez', async () => {
    at(11, 21, 50);
    await boot({ auto: false });
    await engine();
    runTo(13, 14);
    expect(R.missedOf()).toMatchObject([{ delayMin: 240, date: '2026-12-11' }]);
    expect(gems).toBe(-3);
  });

  it('ligou sozinha e ninguém clicou: também é uma falta só', async () => {
    at(11, 21, 50);
    await boot();
    await engine();
    runTo(13, 14);
    expect(R.missedOf()).toMatchObject([{ delayMin: 240, date: '2026-12-11' }]);
    expect(gems).toBe(-3);
  });

  it('pausa atravessando a meia-noite e concluir antes: tempo e hora extra certos', async () => {
    at(11, 21, 50);
    await boot({ auto: false });
    await engine();
    runTo(11, 22);
    R.startNow(r());
    runTo(11, 23, 30);
    R.pauseRun(r());
    runTo(12, 0, 30);
    expect(R.statusOf(r()).status).toBe('paused');
    R.resumeRun(r());
    runTo(12, 1);
    R.finishRun(r());
    runTo(12, 13);
    expect(log('run')).toMatchObject([{ workedMin: 120, date: '2026-12-11' }]);
    expect(log('extra')).toMatchObject([{ extraMin: 60, date: '2026-12-11' }]);
    expect(gems).toBe(2);
  });

  it('todas as noites: cada noite tem a sua vez', async () => {
    at(7, 21, 50);
    await boot({ auto: false, days: [0, 1, 2, 3, 4, 5, 6] });
    await engine();
    for (let d = 7; d < 12; d += 1) {
      runTo(d, 22);
      if (d !== 9) R.startNow(r());
    }
    runTo(12, 12);
    expect(log('run').map((a) => [a.date, a.workedMin])).toEqual([7, 8, 10, 11].map((d) => [`2026-12-${String(d).padStart(2, '0')}`, 240]));
    expect(R.missedOf().map((a) => a.date)).toEqual(['2026-12-09']);
    expect(gems).toBe(4 * 2 - 3);
  });

  it('fechou o programa às 23:00 e voltou de manhã: o tempo fica na sexta, sem falta', async () => {
    at(11, 22);
    await boot({ auto: false });
    R.startNow(r());
    at(12, 9);
    await engine();
    runTo(12, 10);
    expect(log('run')).toMatchObject([{ workedMin: 240, date: '2026-12-11' }]);
    expect(R.missedOf()).toHaveLength(0);
    expect(gems).toBe(0);
  });

  it('programa fechado a noite toda: vira uma falta da sexta', async () => {
    at(12, 9);
    await boot({}, { 'orbe-chefe-rt': JSON.stringify({ r1: { faltaTo: '2026-12-10' } }) });
    await engine();
    runTo(12, 10);
    expect(R.missedOf()).toMatchObject([{ delayMin: 240, date: '2026-12-11' }]);
  });

  it('abriu de madrugada: a noite de agora ainda não é falta', async () => {
    at(12, 0, 30);
    await boot({ auto: false }, { 'orbe-chefe-rt': JSON.stringify({ r1: { faltaTo: '2026-12-10' } }) });
    await engine();
    runTo(12, 1);
    expect(R.missedOf()).toHaveLength(0);
    expect(R.statusOf(r()).status).toBe('ready');
    expect(R.delayNow(r())).toBe(180);
  });

  it('mudou para virar a noite só hoje: a noite de ontem não é cobrada', async () => {
    at(12, 0, 30);
    await boot({ auto: false, nightOn: '2026-12-12' });
    await engine();
    expect(R.statusOf(r()).status).toBe('off');
    runTo(12, 14);
    expect(R.missedOf()).toHaveLength(0);
    expect(gems).toBe(0);
  });

  it('folga na sexta vale para a madrugada de sábado; banco de horas encurta o fim', async () => {
    at(12, 1);
    await boot({ offDates: ['2026-12-11'] });
    expect(R.statusOf(r()).status).toBe('off');
    R.updateRoutine('r1', { offDates: [], shortDates: { '2026-12-11': 90 } });
    expect(R.statusOf(r()).status).toBe('missed'); // acabou 00:30
  });

  it('marcar uma atividade de madrugada vale para a sexta', async () => {
    at(12, 1);
    await boot({ items: [{ id: 'i1', type: 'activity', label: 'Relatório' }] });
    R.logAnswer({ rid: 'r1', itemId: 'i1', ans: 'sim' });
    expect(log(undefined)[0].date).toBe('2026-12-11');
    expect(R.answeredToday('r1', 'i1')).toHaveLength(1);
    at(12, 12);
    expect(R.answeredToday('r1', 'i1')).toHaveLength(0);
  });

  it('calendários: a noite na sexta e a sobra no sábado', async () => {
    at(11, 12);
    await boot();
    const s = (dk) => R.slotsOn(r(), dk).map((x) => [x.start, x.end, x.tail]);
    expect(s('2026-12-11')).toEqual([[1320, 1440, false]]);
    expect(s('2026-12-12')).toEqual([[0, 120, true]]);
    expect(s('2026-12-13')).toEqual([]);
    expect(R.routinesOn([r()], '2026-12-12')).toEqual([]);
  });

  it('fim antes do começo salvo por engano (sem escolher no editor) continua sem valer', async () => {
    at(11, 23);
    await boot({ nightOn: undefined });
    expect(R.statusOf(r()).status).toBe('off');
  });

  it('dados do dia guardados por uma versão antiga continuam valendo', async () => {
    at(11, 10);
    await boot({ start: '08:00', end: '12:00', nightOn: null }, { [DAY]: JSON.stringify({ date: '2026-12-11', runs: { r1: { status: 'running', startedAt: Date.now() - 3600000 } } }) });
    expect(R.statusOf(r()).status).toBe('running');
    at(12, 9);
    expect(R.runOf('r1')).toBe(null);
  });
});
