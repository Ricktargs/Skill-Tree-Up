// =========================================================
// 📓 REGISTROS QUE SÓ CRESCEM (diário de humor, recordes e histórico dos jogos)
// São listas do que já aconteceu ([{ at, … }], sem "id"). Quando duas cópias
// diferentes se encontram (outro aparelho na nuvem, um backup restaurado),
// elas se JUNTAM: ninguém perde o que anotou. Antes valia só a cópia mais
// nova, e os registros que só existiam na outra sumiam.
// Recordes (Fliperama, melhor da Digitação…): fica sempre o melhor dos dois.
// =========================================================
const LOG_KEYS = /^(orbe-mood-log-v1|orbe-jogo-|orbe-videogame-best)/;
/** A chave guarda um registro desses? (aceita também o pedacinho da nuvem: ls:… / lo:… / lf:…) */
export const isLogKey = (k) => LOG_KEYS.test(String(k).replace(/^l[sfo]:/, ''));

const parse = (v) => {
  try {
    const a = JSON.parse(v);
    return Array.isArray(a) && a.every((x) => x && typeof x === 'object' && x.at) ? a : null;
  } catch {
    return null;
  }
};
export const isLogValue = (v) => typeof v === 'string' && v[0] === '[' && parse(v) !== null;

const time = (x) => new Date(x.at).getTime() || 0;
/**
 * Junta dois registros (textos JSON), sem repetir, na ordem do tempo.
 * Devolve 'a' (a já tem tudo de b), 'b' (b já tem tudo de a) ou { merged: texto };
 * null = não são registros.
 */
export function mergeLogs(a, b) {
  const A = parse(a);
  const B = parse(b);
  if (!A || !B) return null;
  const inA = new Set(A.map((x) => JSON.stringify(x)));
  const inB = new Set(B.map((x) => JSON.stringify(x)));
  if ([...inB].every((x) => inA.has(x))) return 'a';
  if ([...inA].every((x) => inB.has(x))) return 'b';
  const big = A.length >= B.length ? A : B;
  const newestFirst = big.length > 1 && time(big[0]) > time(big[big.length - 1]); // os jogos guardam do mais novo para o mais antigo
  const all = [...A, ...B.filter((x) => !inA.has(JSON.stringify(x)))].sort((x, y) => (newestFirst ? time(y) - time(x) : time(x) - time(y)));
  return { merged: JSON.stringify(all) };
}

const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const read = (v) => {
  try {
    return JSON.parse(v);
  } catch {
    return undefined;
  }
};
/**
 * Junta um campo de um registro (key = chave do localStorage, field = campo do objeto; sem campo = o valor inteiro).
 * Mesmo retorno de mergeLogs; null = campo comum (ex.: a partida de hoje), sem regra própria.
 */
export function mergeRecord(key, field, a, b) {
  const logs = mergeLogs(a, b);
  if (logs) return logs;
  if (!field) return null;
  const x = read(a);
  const y = read(b);
  // Drops Idiomas: palavra por palavra (vale a revisada por último) e dia por dia (o que treinou mais)
  if (key.includes('orbe-jogo-drops') && isObj(x) && isObj(y)) {
    const rank = field === 'days' ? (c) => (c.ok || 0) + (c.no || 0) : (c) => c.at || 0;
    const out = { ...y };
    Object.keys(x).forEach((k) => {
      if (!isObj(out[k]) || (isObj(x[k]) && rank(x[k]) >= rank(out[k]))) out[k] = x[k];
    });
    return { merged: JSON.stringify(out) };
  }
  if (typeof x === 'number' && typeof y === 'number') {
    if (key.startsWith('orbe-jogo-caca') && field === 'best') return !y || (x && x <= y) ? 'a' : 'b'; // é tempo: menor é melhor (0 = nenhum)
    if (key.startsWith('orbe-videogame-best') || field === 'best' || field === 'rounds') return x >= y ? 'a' : 'b';
  }
  if (field === 'stats' && isObj(x) && isObj(y) && (x.played || 0) !== (y.played || 0)) return (x.played || 0) > (y.played || 0) ? 'a' : 'b';
  return null;
}

/** Backup restaurado por cima do que estava no aparelho: devolve o texto a guardar (nada de recorde/histórico se perde) */
export function keepRecords(key, now, back) {
  if (back === null || back === undefined) return now;
  const pick = (m, x, y) => (m === 'a' ? x : m === 'b' || !m ? y : m.merged);
  const A = read(now);
  const B = read(back);
  if (!isObj(A) || !isObj(B)) return pick(mergeRecord(key, '', now, back), now, back);
  const out = { ...B };
  const newer = String(A.day || '') > String(B.day || ''); // a partida do dia: a mais nova
  Object.keys(A).forEach((f) => {
    const x = JSON.stringify(A[f]);
    if (x === undefined) return;
    if (!(f in B)) out[f] = A[f];
    else out[f] = JSON.parse(pick(mergeRecord(key, f, x, JSON.stringify(B[f])) || (newer ? 'a' : 'b'), x, JSON.stringify(B[f])));
  });
  return JSON.stringify(out);
}
