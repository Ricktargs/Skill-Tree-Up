// =========================================================
// PLANILHAS — células, endereços e fórmulas
// Fórmulas como no Google Planilhas: =SOMA(A1:A5), =SE(B2>7;"Passou";"Não")…
// Nomes em português e em inglês. Separador ; ou , (com ; a vírgula
// também serve de decimal: =ARRED(2,5;0)).
// =========================================================

// ---------- endereços ----------
export const colName = (i) => {
  let s = '';
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};
export const colIndex = (name) => {
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};
export const addr = (r, c) => `${colName(c)}${r + 1}`;
export const parseAddr = (a) => {
  const m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(String(a).trim());
  return m ? { r: Number(m[2]) - 1, c: colIndex(m[1]) } : null;
};

// ---------- números à brasileira ----------
// "1.234,56" · "1234.56" · "R$ 10" · "50%" · "12/03/2024" → número
export const parseInput = (raw) => {
  const s = String(raw ?? '').trim();
  if (!s) return { kind: 'empty' };
  if (/^(verdadeiro|true)$/i.test(s)) return { kind: 'bool', value: true };
  if (/^(falso|false)$/i.test(s)) return { kind: 'bool', value: false };
  const date = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);
  if (date) {
    const y = Number(date[3].length === 2 ? `20${date[3]}` : date[3]);
    const d = new Date(Date.UTC(y, Number(date[2]) - 1, Number(date[1])));
    if (d.getUTCDate() !== Number(date[1]) || d.getUTCMonth() !== Number(date[2]) - 1) return { kind: 'text', value: s }; // 31/02 não existe
    return { kind: 'num', value: toSerial(d), fmt: 'date' };
  }
  let t = s.replace(/^-\s*R\$\s*(?=\d)/i, 'R$ -'); // "-R$ 5" = "R$ -5"
  let fmt = null;
  if (/^R\$\s*/i.test(t)) {
    t = t.replace(/^R\$\s*/i, '');
    fmt = 'brl';
  }
  let pct = false;
  if (/%$/.test(t)) {
    t = t.slice(0, -1);
    pct = true;
    fmt = 'pct';
  }
  t = t.replace(/\s/g, '');
  let num = null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) num = Number(t.replace(/\./g, '').replace(',', '.'));
  else if (/^-?\d+,\d+$/.test(t)) num = Number(t.replace(',', '.'));
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) num = Number(t.replace(/,/g, ''));
  else if (/^-?\d*\.?\d+$/.test(t)) num = Number(t);
  if (num === null || Number.isNaN(num)) return { kind: 'text', value: s };
  return { kind: 'num', value: pct ? num / 100 : num, fmt };
};

// datas como número de dias (igual às planilhas: 1 = 31/12/1899)
const EPOCH = Date.UTC(1899, 11, 30);
export const toSerial = (d) => Math.round((d.getTime() - EPOCH) / 86400000);
export const fromSerial = (n) => new Date(EPOCH + Math.round(n) * 86400000);

// ---------- mostrar ----------
const nf = (dec) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const nfAuto = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 10 });
export const formatValue = (v, st = {}) => {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'object' && v.error) return v.error;
  if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO';
  if (typeof v !== 'number') return String(v);
  const fmt = st.fmt;
  const dec = typeof st.dec === 'number' ? st.dec : null;
  if (fmt === 'brl') return `R$ ${nf(dec ?? 2).format(v)}`;
  if (fmt === 'pct') return `${nf(dec ?? 0).format(v * 100)}%`;
  if (fmt === 'date') {
    const d = fromSerial(v);
    return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
  }
  if (fmt === 'num') return nf(dec ?? 2).format(v);
  if (dec !== null) return nf(dec).format(v);
  return nfAuto.format(Math.round(v * 1e10) / 1e10);
};

// ---------- fórmulas ----------
const ERR = (code) => ({ error: code });
const isErr = (v) => v && typeof v === 'object' && v.error;

function tokenize(src) {
  const semi = src.includes(';');
  const calls = []; // parênteses abertos: true = de uma função (ali a vírgula separa)
  const out = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      let s = '';
      while (j < src.length) {
        if (src[j] === '"' && src[j + 1] === '"') {
          s += '"';
          j += 2;
        } else if (src[j] === '"') break;
        else s += src[j++];
      }
      out.push({ t: 'str', v: s });
      i = j + 1;
      continue;
    }
    const num = (semi || !calls.includes(true) ? /^\d+(?:[.,]\d+)?(?:[eE][+-]?\d+)?/ : /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/).exec(src.slice(i)) || (/^\.\d+/.exec(src.slice(i)));
    if (num) {
      out.push({ t: 'num', v: Number(num[0].replace(',', '.')) });
      i += num[0].length;
      continue;
    }
    const ref = /^\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?/.exec(src.slice(i));
    const name = /^[A-Za-zÀ-ú_][A-Za-zÀ-ú0-9_.]*/.exec(src.slice(i));
    if (ref && (!name || name[0].length <= ref[0].length) && src[i + ref[0].length] !== '(') {
      out.push({ t: 'ref', v: ref[0].toUpperCase() });
      i += ref[0].length;
      continue;
    }
    if (name) {
      out.push({ t: 'name', v: name[0].toUpperCase() });
      i += name[0].length;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (['<=', '>=', '<>'].includes(two)) {
      out.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if ('+-*/^&=<>%(),;:'.includes(ch)) {
      if (ch === '(') calls.push(Boolean(out.length && out[out.length - 1].t === 'name'));
      if (ch === ')') calls.pop();
      out.push({ t: ch === '(' || ch === ')' ? ch : ch === ',' || ch === ';' ? 'sep' : 'op', v: ch });
      i += 1;
      continue;
    }
    throw new Error('#ERRO!');
  }
  return out;
}

function parse(tokens) {
  let p = 0;
  const peek = () => tokens[p];
  const eat = (t, v) => {
    const k = tokens[p];
    if (!k || k.t !== t || (v !== undefined && k.v !== v)) throw new Error('#ERRO!');
    p += 1;
    return k;
  };
  const binary = (next, ops) => () => {
    let left = next();
    while (peek() && peek().t === 'op' && ops.includes(peek().v)) {
      const op = tokens[p++].v;
      left = { k: 'bin', op, a: left, b: next() };
    }
    return left;
  };
  const primary = () => {
    const k = peek();
    if (!k) throw new Error('#ERRO!');
    if (k.t === 'num') {
      p += 1;
      return { k: 'num', v: k.v };
    }
    if (k.t === 'str') {
      p += 1;
      return { k: 'str', v: k.v };
    }
    if (k.t === 'ref') {
      p += 1;
      return k.v.includes(':') ? { k: 'range', v: k.v } : { k: 'ref', v: k.v };
    }
    if (k.t === 'name') {
      p += 1;
      if (peek() && peek().t === '(') {
        p += 1;
        const args = [];
        if (!(peek() && peek().t === ')')) {
          args.push(cmp());
          while (peek() && peek().t === 'sep') {
            p += 1;
            args.push(cmp());
          }
        }
        eat(')');
        return { k: 'fn', name: k.v, args };
      }
      if (k.v === 'TRUE' || k.v === 'VERDADEIRO') return { k: 'bool', v: true };
      if (k.v === 'FALSE' || k.v === 'FALSO') return { k: 'bool', v: false };
      return { k: 'name', v: k.v };
    }
    if (k.t === '(') {
      p += 1;
      const e = cmp();
      eat(')');
      return e;
    }
    if (k.t === 'op' && (k.v === '-' || k.v === '+')) {
      p += 1;
      return { k: 'neg', sign: k.v, a: postfix() };
    }
    throw new Error('#ERRO!');
  };
  const postfix = () => {
    let e = primary();
    while (peek() && peek().t === 'op' && peek().v === '%') {
      p += 1;
      e = { k: 'pct', a: e };
    }
    return e;
  };
  const pow = binary(postfix, ['^']);
  const mul = binary(pow, ['*', '/']);
  const add = binary(mul, ['+', '-']);
  const cat = binary(add, ['&']);
  const cmp = binary(cat, ['=', '<>', '<', '>', '<=', '>=']);
  const e = cmp();
  if (p < tokens.length) throw new Error('#ERRO!');
  return e;
}

const astCache = new Map();
const compile = (src) => {
  if (astCache.has(src)) return astCache.get(src);
  let ast;
  try {
    ast = parse(tokenize(src));
  } catch (e) {
    ast = { k: 'err', v: String(e.message || '#ERRO!') };
  }
  if (astCache.size > 4000) astCache.clear();
  astCache.set(src, ast);
  return ast;
};

const toNum = (v) => {
  if (isErr(v)) return v;
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const p = parseInput(v);
  return p.kind === 'num' ? p.value : ERR('#VALOR!');
};
const toStr = (v) => (v === null || v === undefined ? '' : typeof v === 'number' ? formatValue(v) : typeof v === 'boolean' ? (v ? 'VERDADEIRO' : 'FALSO') : String(v));
const toBool = (v) => (typeof v === 'boolean' ? v : typeof v === 'number' ? v !== 0 : /^(verdadeiro|true)$/i.test(String(v || '')));
const flat = (args) => args.flatMap((a) => (Array.isArray(a) ? a.flat() : [a]));
const nums = (args) => flat(args).filter((v) => typeof v === 'number');

// critério de SOMASE/CONT.SE: ">5", "<>0", "maçã", 3
const matchCrit = (v, crit) => {
  const m = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(String(crit));
  const op = m[1] || '=';
  const raw = m[2];
  const pn = parseInput(raw);
  const target = typeof crit === 'number' ? crit : pn.kind === 'num' ? pn.value : raw;
  const val = typeof target === 'number' ? (typeof v === 'number' ? v : parseInput(v).kind === 'num' ? parseInput(v).value : null) : toStr(v).toLowerCase();
  const t = typeof target === 'number' ? target : String(target).toLowerCase();
  if (val === null) return op === '<>';
  switch (op) {
    case '<':
      return val < t;
    case '>':
      return val > t;
    case '<=':
      return val <= t;
    case '>=':
      return val >= t;
    case '<>':
      return val !== t;
    default:
      return typeof t === 'string' && t.includes('*') ? new RegExp(`^${t.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`).test(val) : val === t;
  }
};

// arredonda sem o erro das casas binárias (0,07×100 dá 7,000000000000001) e igual para negativos
const roundTo = (x, d, how) => {
  const k = 10 ** d;
  return (Math.sign(x) * Number((how(Number((Math.abs(x) * k).toPrecision(15))) / k).toPrecision(15))) || 0;
};
// funções de conta: um texto no lugar do número mostra o erro, em vez de um resultado errado
const calc = (f) => (args) => {
  const n = args.map((a) => toNum(Array.isArray(a) ? (a[0] || [])[0] : a));
  return n.find(isErr) || f(...n);
};
const finite = (v) => (typeof v === 'number' && !Number.isFinite(v) ? ERR('#NÚM!') : v);

const FN = {
  SUM: (a) => nums(a).reduce((s, x) => s + x, 0),
  AVERAGE: (a) => {
    const n = nums(a);
    return n.length ? n.reduce((s, x) => s + x, 0) / n.length : ERR('#DIV/0!');
  },
  MIN: (a) => nums(a).reduce((m, x) => (m === null || x < m ? x : m), null) ?? 0,
  MAX: (a) => nums(a).reduce((m, x) => (m === null || x > m ? x : m), null) ?? 0,
  COUNT: (a) => nums(a).length,
  COUNTA: (a) => flat(a).filter((v) => v !== '' && v !== null && v !== undefined).length,
  COUNTBLANK: (a) => flat(a).filter((v) => v === '' || v === null || v === undefined).length,
  ROUND: calc((x, d = 0) => roundTo(x, d, Math.round)),
  ROUNDUP: calc((x, d = 0) => roundTo(x, d, Math.ceil)),
  ROUNDDOWN: calc((x, d = 0) => roundTo(x, d, Math.floor)),
  ABS: calc((x) => Math.abs(x)),
  SQRT: calc((x) => (x < 0 ? ERR('#NÚM!') : Math.sqrt(x))),
  POWER: calc((x, y) => x ** y),
  MOD: calc((x, y) => (y === 0 ? ERR('#DIV/0!') : x - y * Math.floor(x / y))),
  INT: calc((x) => Math.floor(x)),
  CONCAT: (a) => flat(a).map(toStr).join(''),
  UPPER: ([x]) => toStr(x).toUpperCase(),
  LOWER: ([x]) => toStr(x).toLowerCase(),
  PROPER: ([x]) => toStr(x).toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()),
  LEN: ([x]) => toStr(x).length,
  TRIM: ([x]) => toStr(x).trim().replace(/\s+/g, ' '),
  LEFT: ([x, n]) => toStr(x).slice(0, n === undefined ? 1 : toNum(n)),
  RIGHT: ([x, n]) => (toNum(n ?? 1) > 0 ? toStr(x).slice(-toNum(n ?? 1)) : ''),
  TODAY: () => toSerial(new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()))),
  NOW: () => (Date.now() - EPOCH) / 86400000,
  AND: (a) => flat(a).every(toBool),
  OR: (a) => flat(a).some(toBool),
  NOT: ([x]) => !toBool(x),
  SUMIF: ([range, crit, sumRange]) => {
    const r = flat([range]);
    const s = sumRange ? flat([sumRange]) : r;
    return r.reduce((acc, v, i) => (matchCrit(v, crit) && typeof s[i] === 'number' ? acc + s[i] : acc), 0);
  },
  COUNTIF: ([range, crit]) => flat([range]).filter((v) => matchCrit(v, crit)).length,
  AVERAGEIF: ([range, crit, avgRange]) => {
    const r = flat([range]);
    const s = avgRange ? flat([avgRange]) : r;
    const pick = r.map((v, i) => (matchCrit(v, crit) && typeof s[i] === 'number' ? s[i] : null)).filter((x) => x !== null);
    return pick.length ? pick.reduce((a, b) => a + b, 0) / pick.length : ERR('#DIV/0!');
  },
  VLOOKUP: ([key, table, col, exact]) => {
    if (!Array.isArray(table)) return ERR('#N/D');
    const c = toNum(col) - 1;
    const approx = exact !== undefined && toBool(exact);
    const k = typeof key === 'number' ? key : toStr(key).toLowerCase();
    let found = null;
    for (const row of table) {
      const v = row[0];
      const vv = typeof v === 'number' ? v : toStr(v).toLowerCase();
      if (vv === k) {
        found = row;
        break;
      }
      if (approx && typeof vv === 'number' && typeof k === 'number' && vv <= k) found = row;
    }
    return found ? (found[c] ?? ERR('#REF!')) : ERR('#N/D');
  }
};
const ALIAS = {
  SOMA: 'SUM', MÉDIA: 'AVERAGE', MEDIA: 'AVERAGE', MÍNIMO: 'MIN', MINIMO: 'MIN', MÁXIMO: 'MAX', MAXIMO: 'MAX',
  'CONT.NÚM': 'COUNT', 'CONT.NUM': 'COUNT', 'CONT.VALORES': 'COUNTA', 'CONTAR.VAZIO': 'COUNTBLANK',
  ARRED: 'ROUND', ARREDONDAR: 'ROUND', 'ARREDONDAR.PARA.CIMA': 'ROUNDUP', 'ARREDONDAR.PARA.BAIXO': 'ROUNDDOWN',
  RAIZ: 'SQRT', POTÊNCIA: 'POWER', POTENCIA: 'POWER', RESTO: 'MOD', INTEIRO: 'INT',
  CONCATENAR: 'CONCAT', MAIÚSCULA: 'UPPER', MAIUSCULA: 'UPPER', MINÚSCULA: 'LOWER', MINUSCULA: 'LOWER',
  'PRI.MAIÚSCULA': 'PROPER', 'NÚM.CARACT': 'LEN', 'NUM.CARACT': 'LEN', ARRUMAR: 'TRIM', ESQUERDA: 'LEFT', DIREITA: 'RIGHT',
  HOJE: 'TODAY', AGORA: 'NOW', E: 'AND', OU: 'OR', NÃO: 'NOT', NAO: 'NOT',
  SOMASE: 'SUMIF', 'CONT.SE': 'COUNTIF', MÉDIASE: 'AVERAGEIF', MEDIASE: 'AVERAGEIF', PROCV: 'VLOOKUP',
  SE: 'IF', SEERRO: 'IFERROR'
};
export const FUNCTION_LIST = [
  ['SOMA', 'Soma os números', '=SOMA(B2:B10)'],
  ['MÉDIA', 'Média dos números', '=MÉDIA(B2:B10)'],
  ['MÍNIMO', 'O menor número', '=MÍNIMO(B2:B10)'],
  ['MÁXIMO', 'O maior número', '=MÁXIMO(B2:B10)'],
  ['CONT.VALORES', 'Quantas células têm algo', '=CONT.VALORES(A2:A50)'],
  ['SE', 'Se… então… senão…', '=SE(B2>=7;"Passou";"Recuperação")'],
  ['SOMASE', 'Soma só o que combina', '=SOMASE(A2:A20;"Mercado";B2:B20)'],
  ['CONT.SE', 'Conta só o que combina', '=CONT.SE(C2:C20;"Feito")'],
  ['PROCV', 'Procura numa tabela', '=PROCV(E2;A2:C20;3;FALSO)'],
  ['ARRED', 'Arredonda', '=ARRED(B2;2)'],
  ['CONCATENAR', 'Junta textos', '=CONCATENAR(A2;" ";B2)'],
  ['HOJE', 'Data de hoje', '=HOJE()'],
  ['SEERRO', 'Se der erro, mostra outra coisa', '=SEERRO(B2/C2;0)']
];

/**
 * Calcula todas as células de uma aba.
 * getRaw(r, c) → texto digitado. Devolve compute(r, c) com cache.
 */
export function makeEvaluator(getRaw) {
  const cache = new Map();
  const visiting = new Set();
  // corrente comprida (saldo que soma a linha de cima, 2000 vezes): resolve em pedaços
  const DEEP = 150;
  const top = (r, c) => {
    const todo = [[r, c]];
    while (todo.length) {
      const [y, x] = todo[todo.length - 1];
      try {
        const v = valueAt(y, x);
        todo.pop();
        if (!todo.length) return v;
      } catch (e) {
        visiting.clear();
        if (!e.deep) throw e;
        const key = `${e.deep[0]},${e.deep[1]}`;
        if (todo.some(([a, b]) => `${a},${b}` === key)) cache.set(key, ERR('#CIRC!'));
        else todo.push(e.deep);
      }
    }
    return '';
  };
  const valueAt = (r, c) => {
    if (r < 0 || c < 0) return ERR('#REF!');
    const key = `${r},${c}`;
    if (cache.has(key)) return cache.get(key);
    if (visiting.has(key)) return ERR('#CIRC!');
    const raw = getRaw(r, c);
    let out;
    if (raw === undefined || raw === null || raw === '') out = '';
    else if (typeof raw === 'string' && raw.startsWith('=')) {
      if (visiting.size >= DEEP) throw Object.assign(new Error('deep'), { deep: [r, c] });
      visiting.add(key);
      try {
        out = evalAst(compile(raw.slice(1)));
      } catch (e) {
        if (e.deep) throw e;
        out = ERR('#ERRO!');
      }
      visiting.delete(key);
      if (Array.isArray(out)) out = out[0] ? out[0][0] : '';
    } else {
      const p = parseInput(raw);
      out = p.kind === 'num' ? p.value : p.kind === 'bool' ? p.value : p.kind === 'empty' ? '' : p.value;
    }
    cache.set(key, out);
    return out;
  };
  const rangeValues = (ref) => {
    const [a, b] = ref.split(':');
    const A = parseAddr(a);
    const B = parseAddr(b);
    if (!A || !B) return ERR('#REF!');
    const r1 = Math.min(A.r, B.r);
    const r2 = Math.max(A.r, B.r);
    const c1 = Math.min(A.c, B.c);
    const c2 = Math.max(A.c, B.c);
    if ((r2 - r1 + 1) * (c2 - c1 + 1) > 200000) return ERR('#REF!');
    const rows = [];
    for (let r = r1; r <= r2; r += 1) {
      const row = [];
      for (let c = c1; c <= c2; c += 1) row.push(valueAt(r, c));
      rows.push(row);
    }
    return rows;
  };
  const evalAst = (n) => {
    switch (n.k) {
      case 'err':
        return ERR(n.v);
      case 'num':
      case 'str':
      case 'bool':
        return n.v;
      case 'ref': {
        const a = parseAddr(n.v);
        return a ? valueAt(a.r, a.c) : ERR('#REF!');
      }
      case 'range':
        return rangeValues(n.v);
      case 'name':
        return ERR('#NOME?');
      case 'neg': {
        const v = toNum(evalAst(n.a));
        return isErr(v) ? v : n.sign === '-' ? -v : v;
      }
      case 'pct': {
        const v = toNum(evalAst(n.a));
        return isErr(v) ? v : v / 100;
      }
      case 'bin': {
        const a = evalAst(n.a);
        const b = evalAst(n.b);
        if (isErr(a)) return a;
        if (isErr(b)) return b;
        if (n.op === '&') return toStr(a) + toStr(b);
        if (['=', '<>', '<', '>', '<=', '>='].includes(n.op)) {
          const bothNum = typeof a === 'number' && typeof b === 'number';
          const x = bothNum ? a : toStr(a).toLowerCase();
          const y = bothNum ? b : toStr(b).toLowerCase();
          return { '=': x === y, '<>': x !== y, '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y }[n.op];
        }
        const x = toNum(Array.isArray(a) ? a[0]?.[0] : a);
        const y = toNum(Array.isArray(b) ? b[0]?.[0] : b);
        if (isErr(x)) return x;
        if (isErr(y)) return y;
        if (n.op === '+') return finite(x + y);
        if (n.op === '-') return finite(x - y);
        if (n.op === '*') return finite(x * y);
        if (n.op === '/') return y === 0 ? ERR('#DIV/0!') : finite(x / y);
        if (n.op === '^') return finite(x ** y);
        return ERR('#ERRO!');
      }
      case 'fn': {
        const name = ALIAS[n.name] || n.name;
        // SE e SEERRO: só calculam o lado que vale
        if (name === 'IF') {
          const c = evalAst(n.args[0]);
          if (isErr(c)) return c;
          return toBool(c) ? (n.args[1] ? evalAst(n.args[1]) : true) : n.args[2] ? evalAst(n.args[2]) : false;
        }
        if (name === 'IFERROR') {
          const v = evalAst(n.args[0]);
          return isErr(v) ? (n.args[1] ? evalAst(n.args[1]) : '') : v;
        }
        const f = FN[name];
        if (!f) return ERR('#NOME?');
        const args = n.args.map(evalAst);
        const bad = args.find((a) => isErr(a));
        if (bad && !['COUNT', 'COUNTA', 'COUNTBLANK'].includes(name)) return bad;
        return finite(f(args));
      }
      default:
        return ERR('#ERRO!');
    }
  };
  return top;
}

// ---------- copiar fórmulas: as referências andam junto ----------
export const shiftFormula = (raw, dr, dc) => {
  if (typeof raw !== 'string' || !raw.startsWith('=')) return raw;
  return raw.replace(/("[^"]*")|(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/g, (m, str, d1, col, d2, row) => {
    if (str) return str;
    const c = d1 ? colIndex(col) : colIndex(col) + dc;
    const r = d2 ? Number(row) - 1 : Number(row) - 1 + dr;
    if (c < 0 || r < 0) return '#REF!';
    return `${d1}${colName(c)}${d2}${r + 1}`;
  });
};
// excluir n linhas/colunas a partir de `at`: o intervalo (A1:A10) encolhe; só vira #REF! se sumiu inteiro
const shrinkRefs = (raw, axis, at, n) => {
  const REF = '(\\$?)([A-Za-z]{1,3})(\\$?)(\\d+)';
  const pos = (col, row) => (axis === 'row' ? Number(row) - 1 : colIndex(col));
  const put = (d1, col, d2, row, p) => (axis === 'row' ? `${d1}${col}${d2}${p + 1}` : `${d1}${colName(p)}${d2}${row}`);
  return raw.replace(new RegExp(`("[^"]*")|${REF}(?::${REF})?(?![A-Za-z0-9_(])`, 'g'), (m, str, d1, col, d2, row, e1, ecol, e2, erow) => {
    if (str) return str;
    const a = pos(col, row);
    if (!erow) return a < at ? m : a < at + n ? '#REF!' : put(d1, col, d2, row, a - n);
    const b = pos(ecol, erow);
    const first = (p) => (p < at ? p : Math.max(at, p - n));
    const last = (p) => (p < at ? p : p < at + n ? at - 1 : p - n);
    const a2 = a <= b ? first(a) : last(a);
    const b2 = a <= b ? last(b) : first(b);
    if (a <= b ? a2 > b2 : b2 > a2) return '#REF!';
    return `${put(d1, col, d2, row, a2)}:${put(e1, ecol, e2, erow, b2)}`;
  });
};
// inserir/excluir linha ou coluna: as fórmulas acompanham
export const remapFormula = (raw, axis, at, delta) => {
  if (typeof raw !== 'string' || !raw.startsWith('=')) return raw;
  if (delta < 0) return shrinkRefs(raw, axis, at, -delta);
  return raw.replace(/("[^"]*")|(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/g, (m, str, d1, col, d2, row) => {
    if (str) return str;
    let c = colIndex(col);
    let r = Number(row) - 1;
    if (axis === 'row' && r >= at) r += delta;
    if (axis === 'col' && c >= at) c += delta;
    if (r < 0 || c < 0 || (delta < 0 && ((axis === 'row' && Number(row) - 1 >= at && Number(row) - 1 < at - delta) || (axis === 'col' && colIndex(col) >= at && colIndex(col) < at - delta)))) return '#REF!';
    return `${d1}${colName(c)}${d2}${r + 1}`;
  });
};
