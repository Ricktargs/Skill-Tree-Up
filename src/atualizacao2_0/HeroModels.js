// =========================================================
// PERSONAGENS 2D — dados (o desenho fica em Hero2D.js)
// Cada personagem criado tem uma RAÇA (corpo, tamanho e poder) e uma
// HABILIDADE (arma e ataque). As 12 combinações são os moldes (HERO_CLASSES);
// o gênero troca o molde da raça, e por cima vai a aparência própria.
// =========================================================

export const DEFAULT_HERO = { cls: 'wizard', looks2d: {}, stats: {}, customs: [] };

// ---------- Raças e habilidades ----------
// `g`: o gênero de quando não se escolhe nenhum; `names`: como se chama em cada um
export const GENDERS = [
  { id: 'm', name: 'Masculino' },
  { id: 'f', name: 'Feminino' }
];
export const RACES = [
  { id: 'human', g: 'm', names: { m: 'Humano', f: 'Humana' }, desc: 'Tamanho normal. Pula, nada e escala.' },
  { id: 'elf', g: 'f', names: { m: 'Elfo', f: 'Elfa' }, desc: 'Orelhas pontudas. Na magia, usa o cajado de folhas.' },
  { id: 'miner', g: 'm', names: { m: 'Mineiro', f: 'Mineira' }, size: 0.86, desc: 'Baixinho e forte. Pula, nada e escala.' },
  { id: 'fairy', g: 'f', names: { m: 'Fada', f: 'Fada' }, size: 0.7, desc: 'Tem asas. Voa e não entra na água.' }
];
export const SKILLS = [
  { id: 'mage', names: { m: 'Mago', f: 'Maga' }, desc: 'Lança magia de longe.' },
  { id: 'archer', names: { m: 'Arqueiro', f: 'Arqueira' }, desc: 'Atira flechas que caem com a distância.' },
  { id: 'warrior', names: { m: 'Guerreiro', f: 'Guerreira' }, desc: 'Golpeia de perto.' }
];
// nome de cada arma (o desenho é o `weapon:<id>` de itemArt.js)
export const WEAPON_NAMES = { wizard: 'Cajado', archer: 'Arco', warrior: 'Espada e escudo', elf: 'Cajado de folhas', miner: 'Picareta de safira', fairy: 'Varinha de estrela' };

// ---------- Moldes ----------
const SKIN = '#fde28f';
const BODY = {
  human: { skin: SKIN, eye: '#0b0b0d', eyes: 'grande', mouth: 'sorriso', cut: 'tunica' },
  elf: {
    skin: '#fde2cf', hair: '#fde68a', hairStyle: 'longo', beard: 'nenhuma', eye: '#15803d', eyes: 'cilios', mouth: 'batom', blush: true, ears: 'elfo',
    outfit: '#166534', outfit2: '#78350f', shirt: '#d9f99d', pants: '#14532d', shoes: '#78350f', trim: '#facc15', hat: 'tiara', cut: 'tunica', chest: 'alca'
  },
  miner: {
    skin: '#7b4a2d', hair: '#20110b', hairStyle: 'curto', beard: 'curta', beardMouth: true, eye: '#2f8fe8', eyes: 'grande', mouth: 'sorriso',
    outfit: '#a63d26', outfit2: '#5a3519', shirt: '#d9c7a3', pants: '#4a4038', shoes: '#2f1d11', trim: '#f2b632', hat: 'capacete-chifres', cut: 'couro', chest: 'nada'
  },
  fairy: {
    skin: '#d6eefc', hair: '#f9a8d4', hairStyle: 'longo', beard: 'nenhuma', eye: '#7c3aed', eyes: 'cilios', mouth: 'leve', blush: true, ears: 'elfo', wings: '#bfe9ff',
    outfit: '#8f6fe6', outfit2: '#f79ccb', shirt: '#fce7f3', pants: '#e9e2ff', shoes: '#6b48c8', trim: '#fde047', hat: 'coroa-flores', cut: 'petalas', chest: 'nada'
  }
};
// o outro gênero de cada raça: o que muda no molde (`by`: só naquela habilidade)
const OTHER = {
  human: { beard: 'nenhuma', eyes: 'cilios', mouth: 'batom', blush: true, hairStyle: 'longo', by: { mage: { hair: '#b4532a' }, archer: { hairStyle: 'rabo' } } },
  elf: { eyes: 'grande', mouth: 'leve', blush: false, hairStyle: 'franja' },
  miner: { beard: 'nenhuma', beardMouth: false, eyes: 'cilios', mouth: 'batom', blush: true, hairStyle: 'longo' },
  fairy: { eyes: 'grande', mouth: 'sorriso', blush: false, hair: '#e3e8f0', hairStyle: 'franja', cut: 'tunica', headgear: false }
};
// [id, raça, habilidade, arma, o que muda no corpo da raça]. Os 6 primeiros são os personagens de antes (ids iguais).
const MOLDS = [
  ['wizard', 'human', 'mage', 'wizard', {
    hair: '#e5e7eb', hairStyle: 'longo', beard: 'longa', outfit: '#4c1d95', outfit2: '#2e1065', shirt: '#ede9fe', pants: '#2e1065', shoes: '#3b2416', trim: '#facc15', hat: 'chapeu-mago', chest: 'alca'
  }],
  // o personagem desenhado pelo Ricardo
  ['archer', 'human', 'archer', 'archer', {
    hair: '#4a1010', hairStyle: 'topete', beard: 'nenhuma', outfit: '#0b2530', outfit2: '#3a2a1e', shirt: '#e7e7e7', pants: '#141a1c', shoes: '#3b2c22', trim: '#dc2626', hat: null, headgear: false, chest: 'alca'
  }],
  ['warrior', 'human', 'warrior', 'warrior', {
    skin: '#c08552', hair: '#7c2d12', hairStyle: 'curto', beard: 'curta', outfit: '#7f1d1d', outfit2: '#3f2814', shirt: '#e7e7e7', pants: '#27272a', shoes: '#3b2416', trim: '#facc15', hat: 'elmo', chest: 'peitoral'
  }],
  ['elf', 'elf', 'mage', 'elf', {}],
  ['miner', 'miner', 'warrior', 'miner', {}],
  ['fairy', 'fairy', 'mage', 'fairy', {}],
  ['elf-archer', 'elf', 'archer', 'archer', { hairStyle: 'rabo', outfit: '#4d7c0f', outfit2: '#5b3a1e', pants: '#3f3a1e', shoes: '#4a2c14' }],
  ['elf-warrior', 'elf', 'warrior', 'warrior', { outfit: '#0f5c4a', outfit2: '#4a3218', pants: '#1f3b36', chest: 'peitoral' }],
  ['miner-mage', 'miner', 'mage', 'wizard', { outfit: '#5b2a86', outfit2: '#33204a', pants: '#2f2740' }],
  ['miner-archer', 'miner', 'archer', 'archer', { outfit: '#5c6f2b', outfit2: '#4a2f17', pants: '#3d3a2a', chest: 'alca' }],
  ['fairy-archer', 'fairy', 'archer', 'archer', { outfit: '#3fa66a', outfit2: '#f6cf5a', pants: '#e6f7e4', shoes: '#2c7a4b', chest: 'alca' }],
  ['fairy-warrior', 'fairy', 'warrior', 'warrior', { outfit: '#cf3f68', outfit2: '#f9b0c5', pants: '#fde4ea', shoes: '#8f2547', chest: 'peitoral' }]
];
export const HERO_CLASSES = MOLDS.map(([id, race, skill, weapon, own]) => {
  const R = RACES.find((x) => x.id === race);
  const S = SKILLS.find((x) => x.id === skill);
  return { id, race, skill, weapon, size: R.size || 1, name: `${R.names[R.g]} ${S.names[R.g].toLowerCase()}`, itemName: WEAPON_NAMES[weapon], look: { headgear: true, item: true, ...BODY[race], ...own } };
});
const known = (id) => HERO_CLASSES.some((c) => c.id === id);
export const getHeroClass = (id) => HERO_CLASSES.find((c) => c.id === id) || HERO_CLASSES[1];
/** O molde de uma raça com uma habilidade. */
export const moldOf = (race, skill) => HERO_CLASSES.find((c) => c.race === race && c.skill === skill) || HERO_CLASSES[0];
/** O personagem padrão da raça: humano mago, elfa maga, mineiro guerreiro (com a picareta) e fada maga. */
export const raceMold = (race) => HERO_CLASSES.find((c) => c.race === race) || HERO_CLASSES[0];
export const raceOf = (cls) => getHeroClass(cls).race;
/** Desenho e ataque da arma: 'wizard', 'archer', 'warrior', 'elf', 'miner' ou 'fairy'. */
export const weaponOf = (cls) => getHeroClass(cls).weapon;
/** Tamanho do personagem (1 = normal). */
export const heroSize = (cls) => getHeroClass(cls).size;
const raceInfo = (cls) => RACES.find((x) => x.id === raceOf(cls));
/** Gênero do personagem (ou da raça, se ele não escolheu). */
export const genderOf = (c) => (c.g === 'm' || c.g === 'f' ? c.g : raceInfo(c.cls).g);
/** Está no outro gênero da raça? (usa o molde OTHER e a imagem dele) */
export const isOther = (cls, g) => (g === 'm' || g === 'f') && g !== raceInfo(cls).g;
export const raceName = (c) => raceInfo(c.cls).names[genderOf(c)];
export const skillName = (c) => SKILLS.find((x) => x.id === getHeroClass(c.cls).skill).names[genderOf(c)];

// ---------- Personagens criados ----------
// { id, name, cls (molde), g (gênero), looks: { raça e gênero: aparência própria }, px: { molde e gênero: desenho feito à mão } }
// A raça é escolhida ao criar; a classe pode mudar depois, em Editar. Trocar o gênero mostra o outro molde; ao voltar, o que foi feito nele continua lá.
export const lookKey = (c) => `${raceOf(c.cls)}${isOther(c.cls, c.g) ? `-${c.g}` : ''}`;
export const pxKey = (c) => `${c.cls}${isOther(c.cls, c.g) ? `-${c.g}` : ''}`;
export const newCharId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

// de antes: um personagem por classe (com cores próprias ou em uso) e os desenhados do zero
function oldChars(h) {
  const list = Array.isArray(h.customs) ? h.customs.filter((c) => c && c.id && c.pixels).map((c) => ({ id: String(c.id), name: c.name || '', cls: 'warrior', looks: {}, px: { warrior: c.pixels } })) : [];
  const cur = String(h.cls || '').startsWith('custom:') && list.some((c) => `custom:${c.id}` === h.cls) ? h.cls.slice(7) : null;
  const used = known(h.cls) ? h.cls : 'wizard';
  const own = HERO_CLASSES.filter((c) => (!cur && c.id === used) || Object.keys(obj(obj(h.looks2d)[c.id])).length || obj(h.pixelOverrides)[c.id]).map((c) => {
    const pixels = obj(h.pixelOverrides)[c.id];
    const me = { cls: c.id, ...(c.id === used && h.g ? { g: h.g } : {}) };
    return { id: `m-${c.id}`, name: '', ...me, looks: { [lookKey(me)]: obj(obj(h.looks2d)[c.id]) }, px: pixels ? { [pxKey(me)]: pixels } : {} };
  });
  return { chars: [...own, ...list], cur: cur || `m-${used}` };
}

/** Confere os dados e completa com o personagem em uso: `cls`, `g`, `looks2d` e `pixelOverrides` são sempre os dele. */
// até 30/12/2026 o mineiro novo começava como mago, sem querer: os que ficaram assim, sem nome, voltam a guerreiro
const MINER_FIX = 1798630000000;
const minerFix = (c) => (c.cls === 'miner-mage' && !c.name && parseInt(String(c.id).slice(1, 9), 36) < MINER_FIX && String(c.id)[0] === 'c' ? { ...c, cls: 'miner' } : c);
export const normalizeHero = (raw) => {
  const h = obj(raw);
  const made = Array.isArray(h.chars) ? h.chars.filter((c) => c && c.id && known(c.cls)).map(minerFix).map((c) => ({ ...c, name: String(c.name || ''), looks: obj(c.looks), px: obj(c.px) })) : [];
  const { chars, cur } = made.length ? { chars: made, cur: h.cur } : oldChars(h);
  const me = chars.find((c) => c.id === cur) || chars[0];
  const drawn = me.px[pxKey(me)];
  return { chars, cur: me.id, cls: me.cls, g: genderOf(me), looks2d: { [me.cls]: obj(me.looks[lookKey(me)]) }, pixelOverrides: drawn ? { [me.cls]: drawn } : {}, customs: [], stats: obj(h.stats) };
};
/** Os mesmos dados, com outro personagem em uso. */
export const heroAs = (hero, id) => normalizeHero({ ...hero, cur: id });
export const currentChar = (hero) => hero.chars.find((c) => c.id === hero.cur);
/** O nome dado ao personagem; sem um, o da raça. */
export const charName = (c, tx = (s) => s) => c.name || tx(raceName(c));
/** Um personagem pronto de cada raça que ainda não foi criada (só entra na lista quando for escolhido). */
export const readyChars = (hero) =>
  RACES.filter((r) => !hero.chars.some((c) => raceOf(c.cls) === r.id)).map((r) => ({ id: `pronto-${r.id}`, ready: true, name: '', cls: raceMold(r.id).id, g: r.g, looks: {}, px: {} }));
/** Muda o personagem em uso. */
export const patchChar = (hero, fields) => normalizeHero({ ...hero, chars: hero.chars.map((c) => (c.id === hero.cur ? { ...c, ...fields } : c)) });
/** Cria com a raça e a habilidade escolhidas e já põe em uso. */
export const addChar = (hero, { cls, g, name = '', id = newCharId() }) => normalizeHero({ ...hero, chars: [...hero.chars, { id, name, cls, g, looks: {}, px: {} }], cur: id });
/** Apaga (sempre sobra pelo menos um); o vizinho entra em uso. */
export const removeChar = (hero, id) => {
  if (hero.chars.length < 2) return hero;
  const i = hero.chars.findIndex((c) => c.id === id);
  const chars = hero.chars.filter((c) => c.id !== id);
  return normalizeHero({ ...hero, chars, cur: hero.cur === id ? chars[Math.max(0, i - 1)].id : hero.cur });
};

/** Aparência final: o molde (da raça, da habilidade e do gênero) + o que foi personalizado */
export const getLook = (hero, cls) => {
  const c = getHeroClass(cls || hero.cls);
  const { by, ...other } = isOther(c.id, c.id === hero.cls ? hero.g : null) ? OTHER[c.race] : {};
  return { ...c.look, ...other, ...(by && by[c.skill]), ...((hero.looks2d || {})[c.id] || {}) };
};

// ---------- Paletas para o editor ----------
export const OUTFIT_COLORS = [
  { hex: '#0b2530', name: 'Petróleo' },
  { hex: '#18181b', name: 'Preto' },
  { hex: '#52525b', name: 'Grafite' },
  { hex: '#e5e7eb', name: 'Branco' },
  { hex: '#7f1d1d', name: 'Vinho' },
  { hex: '#b91c1c', name: 'Vermelho' },
  { hex: '#c2410c', name: 'Laranja' },
  { hex: '#a16207', name: 'Âmbar' },
  { hex: '#166534', name: 'Verde' },
  { hex: '#0f766e', name: 'Turquesa' },
  { hex: '#1d4ed8', name: 'Azul' },
  { hex: '#1e3a8a', name: 'Marinho' },
  { hex: '#4c1d95', name: 'Roxo' },
  { hex: '#be185d', name: 'Magenta' }
];
export const DETAIL_COLORS = [
  { hex: '#3a2a1e', name: 'Couro' },
  { hex: '#5b3a1e', name: 'Marrom' },
  { hex: '#2e1065', name: 'Roxo-escuro' },
  { hex: '#14532d', name: 'Verde-escuro' },
  { hex: '#1f2937', name: 'Cinza-escuro' },
  { hex: '#78350f', name: 'Caramelo' },
  { hex: '#7f1d1d', name: 'Vinho' },
  { hex: '#0b2530', name: 'Petróleo' }
];
export const PANTS_COLORS = [
  { hex: '#141a1c', name: 'Preto' },
  { hex: '#27272a', name: 'Grafite' },
  { hex: '#1e3a8a', name: 'Jeans' },
  { hex: '#3f2814', name: 'Marrom' },
  { hex: '#2e1065', name: 'Roxo-escuro' },
  { hex: '#14532d', name: 'Verde-escuro' },
  { hex: '#a8a29e', name: 'Bege' },
  { hex: '#e5e7eb', name: 'Branco' }
];
export const SHOE_COLORS = [
  { hex: '#3b2c22', name: 'Marrom' },
  { hex: '#18181b', name: 'Preto' },
  { hex: '#78350f', name: 'Caramelo' },
  { hex: '#e5e7eb', name: 'Branco' },
  { hex: '#7f1d1d', name: 'Vinho' },
  { hex: '#1e3a8a', name: 'Azul' }
];
export const WING_COLORS = [
  { hex: '#bfe9ff', name: 'Azul-céu' },
  { hex: '#ffffff', name: 'Branco' },
  { hex: '#ffb8dc', name: 'Rosa' },
  { hex: '#d3b4ff', name: 'Lilás' },
  { hex: '#a8f0c0', name: 'Verde-folha' },
  { hex: '#ffe58a', name: 'Dourado' },
  { hex: '#ffb27a', name: 'Pôr do sol' },
  { hex: '#ff8a8a', name: 'Vermelho' },
  { hex: '#7de3e0', name: 'Turquesa' },
  { hex: '#6b7280', name: 'Noite' }
];
export const TRIM_COLORS = [
  { hex: '#facc15', name: 'Ouro' },
  { hex: '#e5e7eb', name: 'Prata' },
  { hex: '#dc2626', name: 'Rubi' },
  { hex: '#34d399', name: 'Esmeralda' },
  { hex: '#60a5fa', name: 'Safira' },
  { hex: '#c084fc', name: 'Ametista' },
  { hex: '#fb923c', name: 'Âmbar' }
];
export const SKIN_COLORS = [
  { hex: '#fde28f', name: 'Amarelo (desenho)' },
  { hex: '#fde2cf', name: 'Porcelana' },
  { hex: '#f5d0b0', name: 'Marfim' },
  { hex: '#f1c193', name: 'Bege' },
  { hex: '#e8b48a', name: 'Pêssego' },
  { hex: '#c08552', name: 'Parda' },
  { hex: '#c68642', name: 'Caramelo' },
  { hex: '#8d5524', name: 'Canela' },
  { hex: '#6b4226', name: 'Café' },
  { hex: '#3d2314', name: 'Ébano' },
  { hex: '#a7e3a1', name: 'Verde-claro' },
  { hex: '#93c5fd', name: 'Azul-gelo' }
];
export const EYE_COLORS = [
  { hex: '#0b0b0d', name: 'Preto' },
  { hex: '#78350f', name: 'Castanho' },
  { hex: '#1e3a8a', name: 'Azul-marinho' },
  { hex: '#1d4ed8', name: 'Azul' },
  { hex: '#0891b2', name: 'Turquesa' },
  { hex: '#15803d', name: 'Verde' },
  { hex: '#7c3aed', name: 'Violeta' },
  { hex: '#be123c', name: 'Vermelho' }
];
export const HAIR_COLORS = [
  { hex: '#4a1010', name: 'Vinho' },
  { hex: '#111827', name: 'Preto' },
  { hex: '#3f2a1d', name: 'Castanho-escuro' },
  { hex: '#78350f', name: 'Castanho' },
  { hex: '#7c2d12', name: 'Ruivo-escuro' },
  { hex: '#c2410c', name: 'Ruivo' },
  { hex: '#fde68a', name: 'Loiro' },
  { hex: '#e5e7eb', name: 'Grisalho' },
  { hex: '#f9a8d4', name: 'Rosa' },
  { hex: '#60a5fa', name: 'Azul' },
  { hex: '#a78bfa', name: 'Lilás' },
  { hex: '#34d399', name: 'Verde-menta' }
];
