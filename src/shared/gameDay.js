// =========================================================
// 🌅 DIA DO ORBE-G: vira às 04:00 da madrugada (não à meia-noite)
// Vale para tudo: missões, energia, hábitos, tarefas que repetem,
// flashcards, Espelho, Santuário, jogos, estatísticas e diário de humor.
// Quem fica acordado até 1h da manhã ainda está no "dia de ontem".
// =========================================================
export const DAY_START_HOUR = 4;

/** A data "do jogo": a hora real menos 4 horas (só o dia importa). */
export const gameNow = (t = Date.now()) => new Date(new Date(t).getTime() - DAY_START_HOUR * 3600 * 1000);

/** 'aaaa-mm-dd' do dia do jogo (de agora ou de um momento qualquer). */
export const gameDayKey = (t = Date.now()) => {
  const d = gameNow(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
