// =========================================================
// SKILLS DO PERSONAGEM
// 6 principais (todas as raças), 1 da raça e 1 da habilidade, do nível 1 ao 10.
// A raça começa com 2 em desvantagem e 2 em vantagem (elfo e fada: 3); o mago, com mais 1 em vantagem.
// A Sorte virou parte da Coleta. Cada nível custa ametistas.
// Guardado em cada personagem: `up: { skill: níveis comprados }`.
// =========================================================
import { getHeroClass } from './HeroModels.js';
import { brewOdds } from '../modes/arvore/lib/potions.js';

export const SKILL_MAX = 10;
const START = { up: 4, normal: 2, down: 1 };

const pct = (v) => `${Math.round(v * 1000) / 10}%`.replace('.', ',');
const signed = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${pct(Math.abs(v))}`;

// `gives(nível)`: o valor usado no jogo · `label` e `show`: como aparece na janela
export const MAIN_SKILLS = [
  { id: 'forca', color: '#f2545b', name: 'Força', desc: 'Menos golpes para quebrar minérios e árvores, e mais ataque.', label: 'Força do golpe', gives: (n) => (n - 2) * 0.05, show: signed },
  { id: 'coleta', color: '#7bc950', name: 'Coleta', desc: 'Às vezes vem 1 item a mais ao colher, minerar e cortar, as frutas e verduras soltam mais essências, peixes raros mordem mais e o minério pode trazer uma ametista.', label: 'Chance de item extra', gives: (n) => n * 0.04, show: pct },
  { id: 'velocidade', color: '#4aa8ff', name: 'Velocidade', desc: 'Anda e corre mais rápido.', label: 'Velocidade', gives: (n) => (n - 2) * 0.05, show: signed },
  { id: 'resistencia', color: '#ff9a4a', name: 'Resistência', desc: 'Mais vida. Vai valer quando as batalhas chegarem.', label: 'Vida', gives: (n) => 80 + n * 20, show: String },
  { id: 'botanico', color: '#3fbf8f', name: 'Botânico', desc: 'Tudo na horta rende mais: a colheita soma mais chance de item extra e de essência às da Coleta, as plantas já nascem adiantadas, mais plantas viram gigantes e o regador às vezes não gasta água.', label: 'Item extra na horta', gives: (n) => n * 0.03, show: signed },
  { id: 'alquimia', color: '#ff7ac8', name: 'Alquimia', desc: 'Erra menos no caldeirão e as poções saem com mais estrelas. No nível 10, nunca erra.', label: 'Errar a poção', gives: (n) => brewOdds(n).fail, show: pct }
];
export const RACE_SKILLS = {
  human: { id: 'nado', color: '#d58bff', name: 'Nado', desc: 'Nada e salta na água mais rápido.', label: 'Velocidade na água', gives: (n) => n * 0.06, show: signed },
  elf: { id: 'salto', color: '#d58bff', name: 'Salto élfico', desc: 'Pula mais alto.', label: 'Impulso do pulo', gives: (n) => n * 0.02, show: signed },
  miner: { id: 'mineracao', color: '#d58bff', name: 'Mineração', desc: 'Quebra qualquer minério com 1 ou 2 golpes, e às vezes ele vem em dobro.', label: 'Chance de minério em dobro', gives: (n) => n * 0.05, show: pct },
  fairy: { id: 'voo', color: '#d58bff', name: 'Voo', desc: 'Mais batidas de asa antes de precisar pousar.', label: 'Batidas de asa', gives: (n) => 9 + n, show: String }
};
export const CLASS_SKILLS = {
  mage: { id: 'magia', color: '#45d6c8', name: 'Magia', desc: 'A magia voa mais rápido e mais longe, e dá mais ataque. Todo mago também acha mais essências (+4%).', label: 'Alcance da magia', gives: (n) => (n - 1) * 0.08, show: signed },
  archer: { id: 'pontaria', color: '#45d6c8', name: 'Pontaria', desc: 'A flecha voa mais rápido e mais longe, e dá mais ataque.', label: 'Alcance da flecha', gives: (n) => (n - 1) * 0.08, show: signed },
  warrior: { id: 'combate', color: '#45d6c8', name: 'Combate', desc: 'Golpeia mais rápido e dá mais ataque.', label: 'Rapidez do golpe', gives: (n) => (n - 1) * 0.06, show: signed }
};
// vantagens e desvantagens de cada raça
export const RACE_TRAITS = {
  human: { up: ['resistencia', 'forca'], down: ['coleta', 'velocidade'] },
  elf: { up: ['coleta', 'velocidade', 'botanico'], down: ['forca', 'resistencia'] },
  miner: { up: ['forca', 'resistencia'], down: ['velocidade', 'botanico'] },
  fairy: { up: ['velocidade', 'coleta', 'botanico'], down: ['forca', 'resistencia'] }
};
// vantagem de quem escolhe a habilidade
export const CLASS_TRAITS = { mage: ['alquimia'] };
export const mainSkill = (id) => MAIN_SKILLS.find((s) => s.id === id);

/** 'up', 'down' ou null: como o personagem começa nesta skill, pela raça e pela habilidade. */
export const traitOf = ({ race, skill }, id) => (RACE_TRAITS[race].up.includes(id) || CLASS_TRAITS[skill]?.includes(id) ? 'up' : RACE_TRAITS[race].down.includes(id) ? 'down' : null);
const special = (id) => !mainSkill(id);
const startOf = (kind, id) => (special(id) ? 1 : START[traitOf(kind, id) || 'normal']);
/** As 8 skills do personagem: as principais, a da raça e a da habilidade. */
export const skillsOf = (c) => {
  const { race, skill } = getHeroClass(c.cls);
  return [...MAIN_SKILLS, RACE_SKILLS[race], CLASS_SKILLS[skill]];
};
export const levelOf = (c, id) => Math.min(SKILL_MAX, startOf(getHeroClass(c.cls), id) + Math.max(0, Math.floor(+(c.up || {})[id] || 0)));
/** Ametistas para sair do nível `n` (null = já está no máximo). */
export const upgradeCost = (n) => (n >= SKILL_MAX ? null : Math.ceil(n / 2));
/** Sobe 1 nível (só os dados; quem paga é o heroGems.js). */
export const raised = (c, id) => ({ ...(c.up || {}), [id]: levelOf(c, id) - startOf(getHeroClass(c.cls), id) + 1 });
/** Ametistas já usadas em um personagem. */
export const investedIn = (c) => {
  const kind = getHeroClass(c.cls);
  return skillsOf(c).reduce((sum, s) => {
    let total = sum;
    for (let n = startOf(kind, s.id); n < levelOf(c, s.id); n++) total += upgradeCost(n);
    return total;
  }, 0);
};

/** Nível do personagem: começa no 1 e sobe a cada melhoria. */
export const charLevel = (c) => 1 + skillsOf(c).reduce((sum, s) => sum + levelOf(c, s.id) - startOf(getHeroClass(c.cls), s.id), 0);

/** O que as skills fazem no Santuário (e, depois, nas batalhas). */
export const perksOf = (c) => {
  const { race, skill } = getHeroClass(c.cls);
  const get = (s) => s.gives(levelOf(c, s.id));
  const own = (r) => (race === r ? get(RACE_SKILLS[r]) : 0);
  const coleta = levelOf(c, 'coleta');
  const plants = levelOf(c, 'botanico');
  return {
    hits: 1 - get(mainSkill('forca')),
    extra: get(mainSkill('coleta')),
    // chance de cada fruta ou verdura colhida soltar a essência dela
    essence: 0.05 + coleta * 0.02 + (skill === 'mage' ? 0.04 : 0),
    speed: 1 + get(mainSkill('velocidade')),
    gem: coleta * 0.005, // ametista ao minerar
    fish: 1 + coleta * 0.08, // peixes raros
    swim: 1 + own('human'),
    jump: 1 + own('elf'),
    doubleOre: own('miner'),
    wings: own('fairy'),
    shot: skill === 'warrior' ? 1 : 1 + get(CLASS_SKILLS[skill]),
    swing: skill === 'warrior' ? 1 + get(CLASS_SKILLS.warrior) : 1,
    // Botânico: tudo isto só vale para as plantas da horta, dos potes e os matos
    sprout: Math.max(0, plants - 2) * 0.05, // quanto a planta já nasce crescida
    cropExtra: get(mainSkill('botanico')), // soma com `extra`
    cropEssence: plants * 0.015, // soma com `essence`
    giant: plants * 0.02, // soma com a chance normal de virar gigante
    thrift: plants * 0.05, // chance de regar sem gastar água
    brew: levelOf(c, 'alquimia'), // nível no caldeirão (brewOdds)
    life: get(mainSkill('resistencia')),
    attack: 8 + levelOf(c, 'forca') * 2 + levelOf(c, CLASS_SKILLS[skill].id) * 3
  };
};
/** Golpes para quebrar algo que pede `n`, com a força do personagem (nunca menos de 2). */
export const hitsWith = (n, perks) => Math.max(2, Math.round(n * perks.hits));
