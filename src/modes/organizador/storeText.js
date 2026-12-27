// =========================================================
// ⇅ LOJA — importar / exportar / escrever dados (texto simples)
// Igual ao "Importar / exportar" da habilidade: um texto fácil de ler e
// de escrever à mão (ou colar de uma planilha). Também aceita JSON.
//
// [Produtos]
// - 🧁 Brigadeiro | Preço: 3,50 | Custo: 1,20 | Estoque: 40 | Mínimo: 10 | Categoria: Doces
// [Clientes]
// - Ana Souza | Telefone: 11 99999-0000 | Obs: prefere Pix
// [Vendas]
// - #1 | 06/12/2026 | 3x Brigadeiro, 1x Bolo @ 12,00 | Pagamento: Pix | Cliente: Ana | Situação: Pago
// [Compras de estoque]
// - 05/12/2026 | 50x Brigadeiro | Custo: 1,20 | Fornecedor: Atacadão
// [Despesas]
// - 01/12/2026 | Embalagens | 45,00 | Categoria: Embalagem | Situação: Pago
//
// Importar nunca apaga nada: o que já existe é atualizado (produto pelo
// nome/SKU, venda pelo #número, cliente pelo nome) e o resto é adicionado.
// =========================================================
import { uid } from './store.js';
import { tx } from '../../i18n/index.jsx';
import { PAYMENTS, centsToInput, parseMoney, stockOf, syncStoreTx } from './money.js';

const pad = (n) => String(n).padStart(2, '0');
const brDate = (dk) => (dk ? `${dk.slice(8, 10)}/${dk.slice(5, 7)}/${dk.slice(0, 4)}` : '');
const money2 = (c) => centsToInput(c) || '0,00';
const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
const EMOJI_RE = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;

/** dd/mm/aaaa · dd/mm/aa · dd/mm · aaaa-mm-dd → aaaa-mm-dd (ou null) */
export function parseDate(txt, fallbackYear) {
  const s = String(txt || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/);
  if (!m) return null;
  let y = m[3] ? Number(m[3]) : fallbackYear;
  if (y < 100) y += 2000;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12)) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

const payName = (k) => (PAYMENTS.find((x) => x[0] === k) || [])[1] || k;
const payKey = (txt) => {
  const n = norm(txt);
  if (!n) return null;
  const hit = PAYMENTS.find(([k, name]) => norm(name) === n || k === n || norm(name).startsWith(n));
  if (hit) return hit[0];
  if (n.includes('fiado') || n.includes('receber')) return 'fiado';
  if (n.includes('cred')) return 'credito';
  if (n.includes('deb')) return 'debito';
  if (n.includes('din') || n.includes('especie')) return 'dinheiro';
  return null;
};

// ---------------------------------------------------------
// EXPORTAR
// ---------------------------------------------------------
export function storeToText(money) {
  const st = money.store;
  const accName = (id) => (money.accounts.find((a) => a.id === id) || {}).name || '';
  const prodName = (id) => (st.products.find((p) => p.id === id) || {}).name || '?';
  const L = [];
  L.push('# ORBE-G · Loja — dados para importar / exportar');
  L.push('# Cada item começa com "-". Campos separados por "|". Valores em R$ (12,50). Datas: dd/mm/aaaa.');
  L.push('# Ao importar nada é apagado: o que já existe é atualizado e o que é novo é adicionado.');
  L.push('');
  L.push('[Loja]');
  L.push(`Nome: ${st.settings.name || 'Minha loja'}`);
  if (st.settings.goal) L.push(`Meta do mês: ${money2(st.settings.goal)}`);
  if (st.settings.accountId && accName(st.settings.accountId)) L.push(`Conta: ${accName(st.settings.accountId)}`);
  L.push('');
  L.push('[Produtos]');
  st.products.forEach((p) => {
    const f = [`${p.emoji ? `${p.emoji} ` : ''}${p.name}`, `Preço: ${money2(p.price)}`, `Custo: ${money2(p.cost)}`, `Estoque: ${stockOf(st, p)}`];
    if (p.min) f.push(`Mínimo: ${p.min}`);
    if (p.category) f.push(`Categoria: ${p.category}`);
    if (p.sku) f.push(`SKU: ${p.sku}`);
    if (p.unit && p.unit !== 'un') f.push(`Unidade: ${p.unit}`);
    if (p.active === false) f.push('Desativado');
    L.push(`- ${f.join(' | ')}`);
  });
  L.push('');
  L.push('[Clientes]');
  st.customers.forEach((c) => {
    const f = [c.name];
    if (c.phone) f.push(`Telefone: ${c.phone}`);
    if (c.notes) f.push(`Obs: ${String(c.notes).replace(/[|\n]/g, ' ')}`);
    L.push(`- ${f.join(' | ')}`);
  });
  L.push('');
  L.push('[Vendas]');
  [...st.sales]
    .sort((a, b) => (a.n || 0) - (b.n || 0))
    .forEach((s) => {
      const items = (s.items || [])
        .map((it) => {
          const p = st.products.find((x) => x.id === it.productId);
          return `${it.qty}x ${prodName(it.productId)}${!p || p.price !== it.price ? ` @ ${money2(it.price)}` : ''}`;
        })
        .join(', ');
      const f = [`#${s.n}`, brDate(s.date), items, `Pagamento: ${payName(s.payment)}`];
      if (s.customer) f.push(`Cliente: ${s.customer}`);
      if (s.channel) f.push(`Canal: ${s.channel}`);
      if (s.discount) f.push(`Desconto: ${money2(s.discount)}`);
      if (s.shipping) f.push(`Frete: ${money2(s.shipping)}`);
      f.push(`Situação: ${s.status === 'pendente' ? 'A receber' : 'Pago'}`);
      if (s.status === 'pendente' && s.dueDate) f.push(`Receber em: ${brDate(s.dueDate)}`);
      if (accName(s.accountId)) f.push(`Conta: ${accName(s.accountId)}`);
      L.push(`- ${f.join(' | ')}`);
    });
  L.push('');
  L.push('[Compras de estoque]');
  [...st.restocks]
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((r) => {
      const f = [brDate(r.date), `${r.qty}x ${prodName(r.productId)}`];
      if (r.loss) f.push('Perda');
      else f.push(`Custo: ${money2(r.unitCost)}`);
      if (r.supplier) f.push(`Fornecedor: ${r.supplier}`);
      if (r.note) f.push(`Obs: ${r.note}`);
      if (!r.loss && accName(r.accountId)) f.push(`Conta: ${accName(r.accountId)}`);
      L.push(`- ${f.join(' | ')}`);
    });
  L.push('');
  L.push('[Despesas]');
  [...st.expenses]
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((x) => {
      const f = [brDate(x.date), x.desc || 'Despesa', money2(x.amount)];
      if (x.cat) f.push(`Categoria: ${x.cat}`);
      f.push(`Situação: ${x.status === 'pendente' ? 'A pagar' : 'Pago'}`);
      if (x.status === 'pendente' && x.dueDate) f.push(`Vence: ${brDate(x.dueDate)}`);
      if (accName(x.accountId)) f.push(`Conta: ${accName(x.accountId)}`);
      L.push(`- ${f.join(' | ')}`);
    });
  return L.join('\n');
}

// ---------------------------------------------------------
// LER (texto ou JSON) → itens "crus", ainda sem mexer em nada
// ---------------------------------------------------------
const SECTIONS = [
  ['loja', /^(loja|configura)/],
  ['produtos', /^(produto|catalogo|itens)/],
  ['clientes', /^client/],
  ['vendas', /^venda/],
  ['estoque', /^(compra|estoque|entrada|reposi)/],
  ['despesas', /^(despesa|gasto|custo)/]
];
const KEYS = {
  preco: 'price', 'preco de venda': 'price', valor: 'amount', custo: 'cost', 'custo unit': 'cost', 'custo unitario': 'cost',
  estoque: 'stock', minimo: 'min', 'estoque minimo': 'min', categoria: 'cat', sku: 'sku', codigo: 'sku', unidade: 'unit',
  telefone: 'phone', tel: 'phone', whatsapp: 'phone', obs: 'notes', observacao: 'notes', nota: 'notes',
  pagamento: 'pay', forma: 'pay', cliente: 'customer', canal: 'channel', desconto: 'discount', frete: 'shipping',
  situacao: 'status', status: 'status', 'receber em': 'due', vence: 'due', vencimento: 'due', conta: 'account',
  fornecedor: 'supplier', data: 'date', dia: 'date', nome: 'name', 'meta do mes': 'goal', meta: 'goal', descricao: 'desc', emoji: 'emoji'
};
function fieldsOf(line) {
  const pos = [];
  const kv = {};
  const flags = new Set();
  line.split('|').forEach((raw) => {
    const part = raw.trim();
    if (!part) return;
    const m = part.match(/^([^:]{1,24}):\s*(.*)$/);
    const key = m ? KEYS[norm(m[1])] : null;
    if (key) kv[key] = m[2].trim();
    else if (['perda', 'desativado', 'inativo', 'pago', 'a receber', 'a pagar', 'pendente'].includes(norm(part))) flags.add(norm(part));
    else pos.push(part);
  });
  return { pos, kv, flags };
}
const statusOf = (txt, flags) => {
  const n = norm(txt);
  if (n.includes('receber') || n.includes('pagar') || n.includes('pend') || n.includes('aberto') || flags.has('a receber') || flags.has('a pagar') || flags.has('pendente')) return 'pendente';
  return 'pago';
};
/** "3x Brigadeiro, 1 Bolo @ 12,00" → [{ qty, name, price? }] */
function itemsOf(txt) {
  return String(txt || '')
    .split(/[;+]|,(?!\d)/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [left, at] = s.split('@');
      const m = left.trim().match(/^(-?\d+(?:[.,]\d+)?)\s*(?:x|×|un\.?|\*)?\s+(.+)$/i);
      const qty = m ? Number(m[1].replace(',', '.')) : 1;
      const name = (m ? m[2] : left).trim();
      return { qty, name, price: at != null ? parseMoney(at) : null };
    })
    .filter((x) => x.name);
}

export function parseStoreText(text, year) {
  const out = { loja: {}, produtos: [], clientes: [], vendas: [], estoque: [], despesas: [], errors: [] };
  const src = String(text || '').trim();
  if (!src) return out;
  // JSON (backup da loja ou { store: … })
  // "[Produtos]" também começa com "[": só é JSON se der para ler como JSON
  if (src.startsWith('{') || /^\[\s*[{\]]/.test(src)) {
    try {
      const j = JSON.parse(src);
      const st = j.store || (j.money && j.money.store) || j;
      if (st && (st.products || st.sales)) return { ...out, json: st };
    } catch {
      if (src.startsWith('{')) {
        out.errors.push(tx('O JSON não pôde ser lido.'));
        return out;
      }
    }
  }
  let sec = null;
  src.split(/\r?\n/).forEach((rawLine, i) => {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) return;
    const h = line.match(/^\[(.+)\]$/);
    if (h) {
      const n = norm(h[1]);
      const hit = SECTIONS.find(([, re]) => re.test(n));
      sec = hit ? hit[0] : null;
      if (!hit) out.errors.push(tx('Linha {v1}: seção “{v2}” desconhecida.', { v1: i + 1, v2: h[1] }));
      return;
    }
    if (!sec) return out.errors.push(tx('Linha {v1}: fora de uma seção ([Produtos], [Vendas]…).', { v1: i + 1 }));
    if (sec === 'loja') {
      const { kv } = fieldsOf(line.replace(/^[-*]\s*/, ''));
      Object.assign(out.loja, kv);
      return;
    }
    const body = line.replace(/^[-*>•]\s*/, '');
    const f = fieldsOf(body);
    const err = (msg) => out.errors.push(tx('Linha {v1}: {v2}', { v1: i + 1, v2: tx(msg) }));
    if (sec === 'produtos') {
      let name = f.kv.name || f.pos[0] || '';
      let emoji = f.kv.emoji || '';
      const em = name.match(EMOJI_RE);
      if (em) {
        emoji = emoji || em[1];
        name = name.slice(em[0].length).trim();
      }
      if (!name) return err('produto sem nome.');
      out.produtos.push({ name, emoji, price: parseMoney(f.kv.price), cost: parseMoney(f.kv.cost), stock: f.kv.stock != null && f.kv.stock !== '' ? Number(String(f.kv.stock).replace(',', '.')) : null, min: f.kv.min != null ? Number(f.kv.min) || 0 : null, cat: f.kv.cat, sku: f.kv.sku, unit: f.kv.unit, off: f.flags.has('desativado') || f.flags.has('inativo') });
    } else if (sec === 'clientes') {
      const name = f.kv.name || f.pos[0];
      if (!name) return err('cliente sem nome.');
      out.clientes.push({ name, phone: f.kv.phone || '', notes: f.kv.notes || '' });
    } else if (sec === 'vendas') {
      let n = null;
      const pos = [...f.pos];
      if (pos[0] && /^#?\d+$/.test(pos[0]) && !parseDate(pos[0], year)) n = Number(pos.shift().replace('#', ''));
      let date = f.kv.date ? parseDate(f.kv.date, year) : null;
      if (!date && pos[0] && parseDate(pos[0], year)) date = parseDate(pos.shift(), year);
      if (!date) return err('venda sem data (use dd/mm/aaaa).');
      const items = itemsOf(pos[0]);
      if (!items.length) return err('venda sem itens (ex.: 2x Brigadeiro).');
      out.vendas.push({ n, date, items, pay: payKey(f.kv.pay) || 'pix', customer: f.kv.customer || '', channel: f.kv.channel || '', discount: parseMoney(f.kv.discount) || 0, shipping: parseMoney(f.kv.shipping) || 0, status: f.kv.status != null ? statusOf(f.kv.status, f.flags) : payKey(f.kv.pay) === 'fiado' ? 'pendente' : statusOf('', f.flags), due: f.kv.due ? parseDate(f.kv.due, year) : '', account: f.kv.account });
    } else if (sec === 'estoque') {
      const pos = [...f.pos];
      let date = f.kv.date ? parseDate(f.kv.date, year) : null;
      if (!date && pos[0] && parseDate(pos[0], year)) date = parseDate(pos.shift(), year);
      if (!date) return err('compra sem data (use dd/mm/aaaa).');
      const it = itemsOf(pos[0])[0];
      if (!it) return err('compra sem produto (ex.: 50x Brigadeiro).');
      const loss = f.flags.has('perda');
      out.estoque.push({ date, qty: loss ? -Math.abs(it.qty) : it.qty, name: it.name, cost: parseMoney(f.kv.cost) ?? it.price, supplier: f.kv.supplier || '', note: f.kv.notes || '', account: f.kv.account, loss });
    } else if (sec === 'despesas') {
      const pos = [...f.pos];
      let date = f.kv.date ? parseDate(f.kv.date, year) : null;
      if (!date && pos[0] && parseDate(pos[0], year)) date = parseDate(pos.shift(), year);
      if (!date) return err('despesa sem data (use dd/mm/aaaa).');
      let amount = parseMoney(f.kv.amount);
      let desc = f.kv.desc || '';
      pos.forEach((p) => {
        const v = /^(r\$\s*)?-?[\d.,]+$/i.test(p.trim()) ? parseMoney(p) : null;
        if (v != null && amount == null) amount = v;
        else if (!desc) desc = p;
      });
      if (!amount) return err('despesa sem valor.');
      out.despesas.push({ date, desc: desc || 'Despesa', amount: Math.abs(amount), cat: f.kv.cat || '', status: statusOf(f.kv.status || '', f.flags), due: f.kv.due ? parseDate(f.kv.due, year) : '', account: f.kv.account });
    }
  });
  return out;
}

// ---------------------------------------------------------
// APLICAR → { money, summary }
// ---------------------------------------------------------
export function applyStoreImport(money, parsed, today) {
  const sum = { prodNew: 0, prodUpd: 0, cliNew: 0, cliUpd: 0, saleNew: 0, saleUpd: 0, stockNew: 0, expNew: 0, skipped: 0 };
  // JSON completo da loja: junta por id
  if (parsed.json) {
    const j = parsed.json;
    let m = { ...money, store: { ...money.store } };
    const merge = (key, list) => {
      const cur = m.store[key] || [];
      const ids = new Set(cur.map((x) => x.id));
      (Array.isArray(list) ? list : []).forEach((x) => {
        if (!x || !x.id) return;
        if (ids.has(x.id)) m.store[key] = m.store[key].map((y) => (y.id === x.id ? { ...y, ...x } : y));
        else m.store[key] = [...(m.store[key] || []), x];
        if (key === 'products') ids.has(x.id) ? (sum.prodUpd += 1) : (sum.prodNew += 1);
        if (key === 'sales') ids.has(x.id) ? (sum.saleUpd += 1) : (sum.saleNew += 1);
        if (key === 'customers') ids.has(x.id) ? (sum.cliUpd += 1) : (sum.cliNew += 1);
        if (key === 'restocks' && !ids.has(x.id)) sum.stockNew += 1;
        if (key === 'expenses' && !ids.has(x.id)) sum.expNew += 1;
      });
    };
    ['products', 'customers', 'sales', 'restocks', 'expenses'].forEach((k) => merge(k, j[k]));
    if (j.settings) m.store.settings = { ...m.store.settings, ...j.settings };
    // lançamentos no Dinheiro
    const accOk = (id) => m.accounts.some((a) => a.id === id);
    m.store.sales = m.store.sales.map((s) => {
      const s2 = accOk(s.accountId) ? s : { ...s, accountId: (m.accounts[0] || {}).id };
      const r = syncStoreTx(m, 'sale', s2);
      m = { ...m, txs: r.txs };
      return { ...s2, txId: r.txId };
    });
    m.store.restocks = m.store.restocks.map((x) => {
      const r = syncStoreTx(m, 'restock', accOk(x.accountId) ? x : { ...x, accountId: '' });
      m = { ...m, txs: r.txs };
      return { ...x, txId: r.txId };
    });
    m.store.expenses = m.store.expenses.map((x) => {
      const r = syncStoreTx(m, 'expense', accOk(x.accountId) ? x : { ...x, accountId: (m.accounts[0] || {}).id });
      m = { ...m, txs: r.txs };
      return { ...x, txId: r.txId };
    });
    return { money: m, summary: sum };
  }

  let m = { ...money, txs: [...money.txs] };
  const st = { ...money.store, products: [...money.store.products], customers: [...money.store.customers], sales: [...money.store.sales], restocks: [...money.store.restocks], expenses: [...money.store.expenses], settings: { ...money.store.settings }, categories: [...money.store.categories], channels: [...money.store.channels] };
  const accId = (name) => {
    if (name) {
      const a = m.accounts.find((x) => norm(x.name) === norm(name)) || m.accounts.find((x) => norm(x.name).includes(norm(name)));
      if (a) return a.id;
    }
    return st.settings.accountId && m.accounts.some((a) => a.id === st.settings.accountId) ? st.settings.accountId : (m.accounts[0] || {}).id;
  };
  // loja
  if (parsed.loja.name) st.settings.name = parsed.loja.name;
  if (parsed.loja.goal) st.settings.goal = parseMoney(parsed.loja.goal) || 0;
  if (parsed.loja.account) st.settings.accountId = accId(parsed.loja.account);
  // produtos
  const findProd = (name, sku) => st.products.find((p) => (sku && p.sku && norm(p.sku) === norm(sku)) || norm(p.name) === norm(name));
  const wantStock = [];
  parsed.produtos.forEach((x) => {
    const cur = findProd(x.name, x.sku);
    const patch = { name: x.name };
    if (x.emoji) patch.emoji = x.emoji;
    if (x.price != null) patch.price = x.price;
    if (x.cost != null) patch.cost = x.cost;
    if (x.min != null) patch.min = x.min;
    if (x.cat) patch.category = x.cat;
    if (x.sku) patch.sku = x.sku;
    if (x.unit) patch.unit = x.unit;
    patch.active = !x.off;
    if (x.cat && !st.categories.includes(x.cat)) st.categories.push(x.cat);
    if (cur) {
      st.products = st.products.map((p) => (p.id === cur.id ? { ...p, ...patch } : p));
      sum.prodUpd += 1;
      if (x.stock != null) wantStock.push([cur.id, x.stock]);
    } else {
      const p = { id: uid('prod'), emoji: '📦', sku: '', category: st.categories[0] || 'Geral', cost: 0, price: 0, initial: 0, min: 0, unit: 'un', ...patch };
      st.products.push(p);
      sum.prodNew += 1;
      if (x.stock != null) wantStock.push([p.id, x.stock]);
    }
  });
  const prodFor = (name, price) => {
    let p = findProd(name);
    if (!p) {
      p = { id: uid('prod'), name, emoji: '📦', sku: '', category: st.categories[0] || 'Geral', cost: 0, price: price || 0, initial: 0, min: 0, unit: 'un', active: true };
      st.products.push(p);
      sum.prodNew += 1;
    }
    return p;
  };
  // clientes
  parsed.clientes.forEach((x) => {
    const cur = st.customers.find((c) => norm(c.name) === norm(x.name));
    if (cur) {
      st.customers = st.customers.map((c) => (c === cur ? { ...c, phone: x.phone || c.phone, notes: x.notes || c.notes } : c));
      sum.cliUpd += 1;
    } else {
      st.customers.push({ id: uid('cli'), name: x.name, phone: x.phone, notes: x.notes });
      sum.cliNew += 1;
    }
  });
  // vendas
  let nextN = st.sales.reduce((n, s) => Math.max(n, s.n || 0), 0) + 1;
  parsed.vendas.forEach((x) => {
    const items = x.items.map((it) => {
      const p = prodFor(it.name, it.price);
      return { productId: p.id, qty: it.qty, price: it.price != null ? it.price : p.price || 0, cost: p.cost || 0 };
    });
    if (x.channel && !st.channels.includes(x.channel)) st.channels.push(x.channel);
    if (x.customer && !st.customers.some((c) => norm(c.name) === norm(x.customer))) {
      st.customers.push({ id: uid('cli'), name: x.customer, phone: '', notes: '' });
      sum.cliNew += 1;
    }
    const cur = x.n ? st.sales.find((s) => s.n === x.n) : null;
    const n = cur ? cur.n : x.n || nextN;
    nextN = Math.max(nextN, n + 1);
    const sale = { ...(cur || { id: uid('sale'), n }), date: x.date, items, discount: x.discount, shipping: x.shipping, payment: x.pay, channel: x.channel || (cur && cur.channel) || st.channels[0], customer: x.customer, accountId: accId(x.account), status: x.status, dueDate: x.due || '', ...(x.status === 'pago' && cur && cur.status === 'pendente' ? { paidDate: today } : {}) };
    const r = syncStoreTx({ ...m, store: st }, 'sale', sale);
    m.txs = r.txs;
    sale.txId = r.txId;
    if (cur) {
      st.sales = st.sales.map((s) => (s.id === cur.id ? sale : s));
      sum.saleUpd += 1;
    } else {
      st.sales.push(sale);
      sum.saleNew += 1;
    }
  });
  // compras de estoque / perdas (iguais = já importadas, pula)
  parsed.estoque.forEach((x) => {
    const p = prodFor(x.name, null);
    const cost = x.loss ? 0 : x.cost != null ? x.cost : p.cost || 0;
    if (st.restocks.some((r) => r.date === x.date && r.productId === p.id && Number(r.qty) === x.qty && (x.loss || (r.unitCost || 0) === cost))) return (sum.skipped += 1);
    const rs = { id: uid('rs'), date: x.date, productId: p.id, qty: x.qty, unitCost: cost, supplier: x.supplier, note: x.note, accountId: x.loss ? '' : accId(x.account), ...(x.loss ? { loss: true } : {}) };
    const r = syncStoreTx({ ...m, store: st }, 'restock', rs);
    m.txs = r.txs;
    rs.txId = r.txId;
    st.restocks.push(rs);
    sum.stockNew += 1;
  });
  // despesas
  parsed.despesas.forEach((x) => {
    if (st.expenses.some((e) => e.date === x.date && norm(e.desc) === norm(x.desc) && e.amount === x.amount)) return (sum.skipped += 1);
    if (x.cat && !st.settings.expenseCats.includes(x.cat)) st.settings.expenseCats = [...st.settings.expenseCats, x.cat];
    const ex = { id: uid('exp'), date: x.date, desc: x.desc, amount: x.amount, cat: x.cat || 'Outros', accountId: accId(x.account), status: x.status, dueDate: x.due || '' };
    const r = syncStoreTx({ ...m, store: st }, 'expense', ex);
    m.txs = r.txs;
    ex.txId = r.txId;
    st.expenses.push(ex);
    sum.expNew += 1;
  });
  // "Estoque: N" = quanto tem AGORA (depois das vendas e compras acima)
  wantStock.forEach(([id, want]) => {
    const p = st.products.find((x) => x.id === id);
    if (!p) return;
    const diff = want - stockOf(st, p);
    if (diff) st.products = st.products.map((x) => (x.id === id ? { ...x, initial: (Number(x.initial) || 0) + diff } : x));
  });
  return { money: { ...m, store: st }, summary: sum };
}

export function summaryText(s) {
  const parts = [];
  const w = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const both = (a, b, f) => [a ? w(a, ...(f ? [tx('nova'), tx('novas')] : [tx('novo'), tx('novos')])) : '', b ? w(b, ...(f ? [tx('atualizada'), tx('atualizadas')] : [tx('atualizado'), tx('atualizados')])) : ''].filter(Boolean).join(', ');
  if (s.prodNew || s.prodUpd) parts.push(tx('📦 Produtos: {v1}', { v1: both(s.prodNew, s.prodUpd) }));
  if (s.cliNew || s.cliUpd) parts.push(tx('👥 Clientes: {v1}', { v1: both(s.cliNew, s.cliUpd) }));
  if (s.saleNew || s.saleUpd) parts.push(tx('🧾 Vendas: {v1}', { v1: both(s.saleNew, s.saleUpd, true) }));
  if (s.stockNew) parts.push(tx('🏷️ Movimentos de estoque: {v1}', { v1: both(s.stockNew, 0) }));
  if (s.expNew) parts.push(tx('💸 Despesas: {v1}', { v1: both(s.expNew, 0, true) }));
  if (s.skipped) parts.push(tx('↷ {v1} iguais às que já existem (puladas)', { v1: s.skipped }));
  return parts;
}
