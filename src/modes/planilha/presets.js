// =========================================================
// PLANILHAS — estilos prontos (com prévia) e modelos com exemplos
// =========================================================
import { addr } from './formulas.js';

// ---------- estilos prontos: aplicam na área escolhida ----------
// header: 1ª linha · stripe: linhas pares · rules: cores automáticas
export const STYLE_PRESETS = [
  {
    id: 'azul',
    name: 'Azul clássico',
    header: { bg: '#1a73e8', c: '#ffffff', b: true },
    odd: { bg: '#ffffff', c: '#202124' },
    even: { bg: '#e8f0fe', c: '#202124' },
    border: '#c6dafc'
  },
  {
    id: 'verde',
    name: 'Verde',
    header: { bg: '#188038', c: '#ffffff', b: true },
    odd: { bg: '#ffffff', c: '#202124' },
    even: { bg: '#e6f4ea', c: '#202124' },
    border: '#ceead6'
  },
  {
    id: 'cinza',
    name: 'Cinza limpo',
    header: { bg: '#f1f3f4', c: '#202124', b: true },
    odd: { bg: '#ffffff', c: '#3c4043' },
    even: { bg: '#f8f9fa', c: '#3c4043' },
    border: '#dadce0'
  },
  {
    id: 'escuro',
    name: 'Escuro',
    header: { bg: '#202124', c: '#ffffff', b: true },
    odd: { bg: '#303134', c: '#e8eaed' },
    even: { bg: '#3c4043', c: '#e8eaed' },
    border: '#5f6368'
  },
  {
    id: 'amarelo',
    name: 'Destaque amarelo',
    header: { bg: '#fbbc04', c: '#202124', b: true },
    odd: { bg: '#ffffff', c: '#202124' },
    even: { bg: '#fef7e0', c: '#202124' },
    border: '#fde293'
  },
  {
    id: 'financeiro',
    name: 'Financeiro (R$)',
    header: { bg: '#3c4043', c: '#ffffff', b: true },
    odd: { bg: '#ffffff', c: '#202124' },
    even: { bg: '#f1f3f4', c: '#202124' },
    border: '#dadce0',
    money: true // colunas de números viram R$
  },
  {
    id: 'semaforo',
    name: 'Semáforo de notas',
    header: { bg: '#4285f4', c: '#ffffff', b: true },
    odd: { bg: '#ffffff', c: '#202124' },
    even: { bg: '#ffffff', c: '#202124' },
    border: '#dadce0',
    // números: < 5 vermelho · 5 a 6,9 amarelo · 7 ou mais verde
    rules: [
      { op: 'lt', a: 5, bg: '#fce8e6', c: '#c5221f' },
      { op: 'between', a: 5, b: 6.99, bg: '#fef7e0', c: '#b06000' },
      { op: 'gte', a: 7, bg: '#e6f4ea', c: '#137333' }
    ]
  },
  {
    id: 'tarefas',
    name: 'Lista de tarefas',
    header: { bg: '#a142f4', c: '#ffffff', b: true },
    odd: { bg: '#ffffff', c: '#202124' },
    even: { bg: '#f3e8fd', c: '#202124' },
    border: '#e9d2fd',
    checkFirst: true // 1ª coluna vira caixa de seleção ☑
  }
];

// exemplo que aparece na prévia de cada estilo
export const PREVIEW_ROWS = [
  ['Item', 'Valor', 'Nota'],
  ['Mercado', 320.5, 8.5],
  ['Luz', 180, 4],
  ['Internet', 99.9, 6]
];

// ---------- formatos de número (com exemplo) ----------
export const NUMBER_FORMATS = [
  ['auto', 'Automático', '1234,5'],
  ['num', 'Número', '1.234,50'],
  ['brl', 'Moeda (R$)', 'R$ 1.234,50'],
  ['pct', 'Porcentagem', '12%'],
  ['date', 'Data', '01/12/2026'],
  ['text', 'Texto simples', '00123']
];

// ---------- cores das paletas ----------
export const PALETTE = [
  '#000000', '#434343', '#666666', '#999999', '#cccccc', '#efefef', '#ffffff',
  '#c5221f', '#e8710a', '#f9ab00', '#188038', '#1a73e8', '#9334e6', '#d01884',
  '#fce8e6', '#feefe3', '#fef7e0', '#e6f4ea', '#e8f0fe', '#f3e8fd', '#fde7f3'
];

// ---------- modelos (planilha nova já com exemplo) ----------
const cell = (v, s) => (s ? { v, s } : { v });
const fill = (rows, styles = {}) => {
  const cells = {};
  rows.forEach((row, r) =>
    row.forEach((v, c) => {
      if (v === null || v === undefined || v === '') return;
      cells[addr(r, c)] = cell(String(v), styles[addr(r, c)]);
    })
  );
  Object.entries(styles).forEach(([k, s]) => {
    if (!cells[k]) cells[k] = { v: '', s };
  });
  return cells;
};
const head = (cols, bg, c = '#ffffff') => Object.fromEntries(cols.map((k) => [k, { bg, c, b: true }]));

export const TEMPLATES = [
  { id: 'blank', name: 'Em branco', icon: '⬜', desc: 'Planilha vazia', make: () => ({ cells: {} }) },
  {
    id: 'orcamento',
    name: 'Orçamento do mês',
    icon: '💰',
    desc: 'Planejado × gasto, com total e diferença em R$',
    make: () => {
      const rows = [
        ['Categoria', 'Planejado', 'Gasto', 'Diferença'],
        ['Mercado', '800', '742,30', '=B2-C2'],
        ['Contas da casa', '450', '468,90', '=B3-C3'],
        ['Transporte', '300', '255', '=B4-C4'],
        ['Lazer', '200', '310', '=B5-C5'],
        ['Total', '=SOMA(B2:B5)', '=SOMA(C2:C5)', '=SOMA(D2:D5)']
      ];
      const s = { ...head(['A1', 'B1', 'C1', 'D1'], '#3c4043') };
      ['B', 'C', 'D'].forEach((col) => {
        for (let r = 2; r <= 6; r += 1) s[`${col}${r}`] = { fmt: 'brl', ...(r === 6 ? { b: true, bd: { t: true } } : {}) };
      });
      s.A6 = { b: true, bd: { t: true } };
      return {
        cells: fill(rows, s),
        colW: { A: 160, B: 120, C: 120, D: 120 },
        rules: [{ range: 'D2:D5', op: 'lt', a: 0, bg: '#fce8e6', c: '#c5221f' }]
      };
    }
  },
  {
    id: 'tarefas',
    name: 'Lista de tarefas',
    icon: '✅',
    desc: 'Caixas de seleção, prazo e quanto já foi feito',
    make: () => {
      const rows = [
        ['Feito', 'Tarefa', 'Prazo', 'Quem'],
        ['VERDADEIRO', 'Comprar material', '05/12/2026', 'Eu'],
        ['FALSO', 'Ligar para o dentista', '08/12/2026', 'Eu'],
        ['FALSO', 'Revisar o projeto', '12/12/2026', 'Ana'],
        ['', '', '', ''],
        ['Feitas', '=CONT.SE(A2:A4;VERDADEIRO)/CONT.VALORES(B2:B4)']
      ];
      const s = { ...head(['A1', 'B1', 'C1', 'D1'], '#a142f4') };
      for (let r = 2; r <= 4; r += 1) {
        s[`A${r}`] = { chk: true, al: 'center' };
        s[`C${r}`] = { fmt: 'date' };
      }
      s.A6 = { b: true };
      s.B6 = { fmt: 'pct', b: true };
      return { cells: fill(rows, s), colW: { A: 70, B: 220, C: 110, D: 100 } };
    }
  },
  {
    id: 'boletim',
    name: 'Notas da escola',
    icon: '📚',
    desc: 'Média automática, situação e cores por nota',
    make: () => {
      const rows = [
        ['Matéria', '1º bim', '2º bim', '3º bim', 'Média', 'Situação'],
        ['Matemática', '7,5', '6', '8', '=MÉDIA(B2:D2)', '=SE(E2>=7;"Aprovado";"Recuperação")'],
        ['Português', '8', '9', '7,5', '=MÉDIA(B3:D3)', '=SE(E3>=7;"Aprovado";"Recuperação")'],
        ['História', '5', '6,5', '6', '=MÉDIA(B4:D4)', '=SE(E4>=7;"Aprovado";"Recuperação")'],
        ['Ciências', '9', '8,5', '9,5', '=MÉDIA(B5:D5)', '=SE(E5>=7;"Aprovado";"Recuperação")']
      ];
      const s = { ...head(['A1', 'B1', 'C1', 'D1', 'E1', 'F1'], '#4285f4') };
      for (let r = 2; r <= 5; r += 1) s[`E${r}`] = { fmt: 'num', dec: 1, b: true };
      return {
        cells: fill(rows, s),
        colW: { A: 140, F: 130 },
        rules: [
          { range: 'B2:E5', op: 'lt', a: 5, bg: '#fce8e6', c: '#c5221f' },
          { range: 'B2:E5', op: 'between', a: 5, b: 6.99, bg: '#fef7e0', c: '#b06000' },
          { range: 'B2:E5', op: 'gte', a: 7, bg: '#e6f4ea', c: '#137333' },
          { range: 'F2:F5', op: 'contains', a: 'Recup', bg: '#fce8e6', c: '#c5221f' }
        ]
      };
    }
  },
  {
    id: 'habitos',
    name: 'Hábitos da semana',
    icon: '🔁',
    desc: 'Marque os dias e veja a porcentagem de cada hábito',
    make: () => {
      const rows = [
        ['Hábito', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom', '%'],
        ['Beber água', 'VERDADEIRO', 'VERDADEIRO', 'FALSO', 'VERDADEIRO', 'FALSO', 'FALSO', 'FALSO', '=CONT.SE(B2:H2;VERDADEIRO)/7'],
        ['Ler 20 min', 'VERDADEIRO', 'FALSO', 'VERDADEIRO', 'FALSO', 'FALSO', 'FALSO', 'FALSO', '=CONT.SE(B3:H3;VERDADEIRO)/7'],
        ['Exercício', 'FALSO', 'VERDADEIRO', 'FALSO', 'VERDADEIRO', 'FALSO', 'FALSO', 'FALSO', '=CONT.SE(B4:H4;VERDADEIRO)/7']
      ];
      const s = { ...head(['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1', 'I1'], '#188038') };
      for (let r = 2; r <= 4; r += 1) {
        ['B', 'C', 'D', 'E', 'F', 'G', 'H'].forEach((c) => (s[`${c}${r}`] = { chk: true, al: 'center' }));
        s[`I${r}`] = { fmt: 'pct', b: true };
      }
      const colW = { A: 130, I: 70 };
      ['B', 'C', 'D', 'E', 'F', 'G', 'H'].forEach((c) => (colW[c] = 52));
      return { cells: fill(rows, s), colW, rules: [{ range: 'I2:I4', op: 'gte', a: 0.7, bg: '#e6f4ea', c: '#137333' }] };
    }
  }
];

// regra de cor automática: o valor combina?
export const ruleMatches = (rule, v) => {
  const num = typeof v === 'number' ? v : null;
  const a = typeof rule.a === 'string' && rule.a !== '' && !Number.isNaN(Number(String(rule.a).replace(',', '.'))) ? Number(String(rule.a).replace(',', '.')) : rule.a;
  const b = typeof rule.b === 'string' && rule.b !== '' ? Number(String(rule.b).replace(',', '.')) : rule.b;
  switch (rule.op) {
    case 'gt':
      return num !== null && num > a;
    case 'gte':
      return num !== null && num >= a;
    case 'lt':
      return num !== null && num < a;
    case 'lte':
      return num !== null && num <= a;
    case 'eq':
      return num !== null ? num === a : String(v ?? '').toLowerCase() === String(a ?? '').toLowerCase();
    case 'between':
      return num !== null && num >= Math.min(a, b) && num <= Math.max(a, b);
    case 'contains':
      return String(v ?? '').toLowerCase().includes(String(a ?? '').toLowerCase());
    case 'empty':
      return v === '' || v === null || v === undefined;
    case 'notempty':
      return !(v === '' || v === null || v === undefined);
    case 'true':
      return v === true;
    default:
      return false;
  }
};
export const RULE_OPS = [
  ['gt', 'Maior que'],
  ['gte', 'Maior ou igual a'],
  ['lt', 'Menor que'],
  ['lte', 'Menor ou igual a'],
  ['eq', 'Igual a'],
  ['between', 'Entre'],
  ['contains', 'Texto contém'],
  ['notempty', 'Não está vazia'],
  ['empty', 'Está vazia'],
  ['true', 'Caixa marcada ☑']
];
