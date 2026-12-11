// =========================================================
// ☁️ DECISÃO DA SINCRONIZAÇÃO (funções puras, com testes em cloudMerge.test.js)
// Cada pedacinho tem 3 versões: aqui (L), na última sincronização (B) e na nuvem (R).
//   igual dos dois lados → nada · só mudou aqui → envia · só mudou lá → traz
//   mudou nos dois → listas com "id" (ex.: habilidades) juntam item por item;
//   registros que só crescem (humor, jogos): juntam tudo, nos dois sentidos;
//   o resto: vence a mudança mais nova.
// =========================================================
import { mergeRecord } from '../logMerge.js';

/** Texto de uma lista de objetos com id (ex.: [{"id":…},{"id":…}]) */
export const isIdListValue = (v) => {
  if (typeof v !== 'string' || v.length < 20 || v[0] !== '[' || v[1] !== '{' || v.indexOf('"id"') === -1) return false;
  try {
    const a = JSON.parse(v);
    return Array.isArray(a) && a.length > 0 && a.every((x) => x && typeof x === 'object' && (typeof x.id === 'string' || typeof x.id === 'number'));
  } catch {
    return false;
  }
};

/**
 * Junta duas listas que mudaram dos dois lados, item por item.
 * base/local/remote: textos JSON das listas · lt/rt: hora da mudança de cada lado
 */
export function mergeIdList(base, local, remote, lt = 0, rt = 0) {
  const parse = (v) => {
    try {
      const a = JSON.parse(v || '[]');
      return Array.isArray(a) ? a : [];
    } catch {
      return [];
    }
  };
  const index = (arr) => {
    const m = new Map();
    arr.forEach((x) => x && x.id != null && m.set(String(x.id), JSON.stringify(x)));
    return m;
  };
  const B = index(parse(base));
  const La = parse(local);
  const Ra = parse(remote);
  const L = index(La);
  const R = index(Ra);
  const out = new Map();
  new Set([...B.keys(), ...L.keys(), ...R.keys()]).forEach((id) => {
    const b = B.get(id);
    const l = L.get(id);
    const r = R.get(id);
    let v;
    if (l === r) v = l;
    else if (l === b) v = r;
    else if (r === b) v = l;
    else if (l === undefined) v = r; // apagou aqui, mas mexeram lá: fica (não perde dado)
    else if (r === undefined) v = l;
    else v = lt >= rt ? l : r;
    if (v !== undefined) out.set(id, v);
  });
  // ordem: a do lado que reordenou; o que faltar vai para o fim
  const idsOf = (arr) => arr.map((x) => String(x && x.id));
  const bOrder = idsOf(parse(base)).join('\u0001');
  const order = idsOf(Ra).join('\u0001') === bOrder ? idsOf(La) : idsOf(Ra);
  const seen = new Set();
  const list = [];
  [...order, ...idsOf(La), ...idsOf(Ra)].forEach((id) => {
    if (seen.has(id) || !out.has(id)) return;
    seen.add(id);
    list.push(out.get(id));
  });
  return `[${list.join(',')}]`;
}

/**
 * Decide um pedacinho. L/R: { h, t, v } (R pode ter d: 1 = apagado) · B: [h, t]
 * baseVal: texto da última sincronização (só para listas com id) · mode: merge | cloud | device
 * log: { key, field } = registro que só cresce: humor, recordes e histórico dos jogos (nunca perde
 * nada, nem ao trocar uma cópia pela outra nem porque sumiu da nuvem)
 * Devolve: 'same' | 'in' | 'out' | { merged: texto }
 */
export function decideUnit({ L, B, R, mode = 'merge', now = Date.now(), baseVal = null, log = null }) {
  const Lh = L ? L.h : null;
  const Bh = B ? B[0] : null;
  const Rh = R && !R.d ? R.h : null;
  if (Lh === Rh) return 'same';
  if (log && L && !Rh) return 'out';
  if (log && L && Rh) {
    const m = mergeRecord(log.key, log.field, L.v, R.v);
    if (m) return m === 'a' ? 'out' : m === 'b' ? 'in' : m;
  }
  if (mode === 'cloud') return 'in';
  if (mode === 'device') return 'out';
  if (Lh === Bh) return 'in';
  if (Rh === Bh) return 'out';
  // mudou nos dois lados
  if (L && Rh && baseVal != null && isIdListValue(L.v) && isIdListValue(R.v)) return { merged: mergeIdList(baseVal, L.v, R.v, L.t || 0, R.t || 0) };
  return (L ? L.t || 0 : now) > (R ? R.t || 0 : 0) ? 'out' : 'in';
}
