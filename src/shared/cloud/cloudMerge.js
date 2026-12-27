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
 * first: primeira vez que este aparelho se junta à nuvem. A nuvem vence as diferenças (a hora daqui não
 *   vale: os dados iniciais acabaram de ser criados). 'used' = aparelho já usado: as listas com id juntam;
 *   'fresh' = só tem os dados iniciais: não acrescenta os exemplos à nuvem.
 * Devolve: 'same' | 'in' | 'out' | { merged: texto }
 */
export function decideUnit({ L, B, R, mode = 'merge', now = Date.now(), baseVal = null, log = null, first = null, counter = false }) {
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
  if (first && L && Rh) {
    if (first !== 'used' || !isIdListValue(L.v) || !isIdListValue(R.v)) return 'in';
    const merged = mergeIdList('[]', L.v, R.v, 0, 1);
    return merged === mergeIdList('[]', '[]', R.v, 0, 1) ? 'in' : { merged };
  }
  // mudou nos dois lados
  if (L && Rh && baseVal != null && counter) {
    // tickets ganhos num aparelho e gastos no outro: soma as duas mudanças
    const n = [baseVal, L.v, R.v].map(Number);
    if (n.every(Number.isFinite)) {
      const v = JSON.stringify(Math.max(0, n[1] + n[2] - n[0]));
      return v === R.v ? 'in' : v === L.v ? 'out' : { merged: v };
    }
  }
  if (L && Rh && baseVal != null && isIdListValue(L.v) && isIdListValue(R.v)) return { merged: mergeIdList(baseVal, L.v, R.v, L.t || 0, R.t || 0) };
  return (L ? L.t || 0 : now) > (R ? R.t || 0 : 0) ? 'out' : 'in';
}

// ---------- Santuário: um bloco só ----------
// Moedas, bolsa, baú e plantas dependem umas das outras: se cada campo viesse de um
// aparelho, daria para vender a colheita aqui e ainda ter ela na bolsa vinda de lá.
// Quando os dois aparelhos mexeram, vale o Santuário INTEIRO de um deles.
const SEP = '\u0001';
const BLOCK = 'eu-sou-arvore-canteiro';
// ganhos das tarefas e das skills: não dependem da horta, cada um segue a sua regra
const FREE = new Set(['tickets', 'rewarded', 'skillGems']);
// mudam sozinhos com o tempo (só deixar o Santuário aberto não é jogar)
const PASSIVE = new Set(['tiles', 'humus', 'can', 'apples', 'appleAt', 'applesSeeded', 'townAt', 'picked', 'pots', 'blooms', 'melt', 'fx', 'mine', 'woods', 'inv2']);
const blockOf = (id) => {
  const m = /^l[of]:([^\u0001]+)(?:\u0001(.*))?$/.exec(id);
  if (!m || !m[1].startsWith(BLOCK) || FREE.has(m[2])) return null;
  return { key: m[1], field: m[2] || '' };
};
/** Campo que é um contador (as mudanças dos dois aparelhos se somam) */
export const isCounterField = (id) => id.startsWith(`lf:${BLOCK}`) && id.endsWith(`${SEP}tickets`);

/** Map: pedacinho do Santuário → 'in' | 'out', só quando os dois lados mudaram. */
export function decideBlocks({ ids, local, base, remote, now = Date.now(), mode = 'merge', first = null }) {
  const out = new Map();
  if (mode !== 'merge') return out;
  const groups = new Map();
  ids.forEach((id) => {
    const b = blockOf(id);
    if (!b) return;
    if (!groups.has(b.key)) groups.set(b.key, { ids: [], L: 0, R: 0, lt: 0, rt: 0, hasR: false });
    const g = groups.get(b.key);
    g.ids.push(id);
    const L = local.get(id);
    const R = remote[id];
    const Lh = L ? L.h : null;
    const Rh = R && !R.d ? R.h : null;
    const Bh = base[id] ? base[id][0] : null;
    if (Rh) g.hasR = true;
    if (Lh === Rh) return; // os dois fizeram o mesmo
    const weight = PASSIVE.has(b.field) ? 1 : 2;
    if (Lh !== Bh) {
      g.L = Math.max(g.L, weight);
      g.lt = Math.max(g.lt, L ? L.t || 0 : now);
    }
    if (Rh !== Bh) {
      g.R = Math.max(g.R, weight);
      g.rt = Math.max(g.rt, R ? R.t || 0 : 0);
    }
  });
  groups.forEach((g) => {
    if (first ? !g.hasR : !g.L || !g.R) return;
    // quem jogou vence quem só deixou aberto; os dois jogaram: o mais novo
    const side = first ? 'in' : g.L !== g.R ? (g.L > g.R ? 'out' : 'in') : g.lt > g.rt ? 'out' : 'in';
    g.ids.forEach((id) => out.set(id, side));
  });
  return out;
}

/**
 * Este aparelho só tem os dados iniciais (ninguém usou ainda)? get = lê uma chave guardada.
 */
export function isFreshDevice(get) {
  const read = (k) => {
    try {
      return JSON.parse(get(k)) || null;
    } catch {
      return null;
    }
  };
  const list = read('rpg_profiles_list');
  if (Array.isArray(list) && list.length > 1) return false;
  const pid = (Array.isArray(list) && list[0] && list[0].id) || 'profile_default';
  const p = read(`rpg_profile_data_${pid}`);
  if (p) {
    if (p.nickname !== 'Seu Nick' || Number(p.extraXp) > 0 || (p.diamondLog || []).length) return false;
    if ((p.skills || []).length > 2 || (p.skills || []).some((s) => Number(s.level) > 0)) return false;
  }
  if (((read(`neuronios-v1__${pid}`) || {}).notes || []).length > 2) return false;
  const lists = read(`task_update_lists_v1__${pid}`) || [];
  return !Array.isArray(lists) || lists.reduce((a, l) => a + ((l && l.tasks) || []).length, 0) <= 2;
}
