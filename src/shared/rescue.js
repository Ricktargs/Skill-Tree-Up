// =========================================================
// 🛟 DADOS ESTRAGADOS NÃO SÃO MAIS TROCADOS EM SILÊNCIO
// Se um dado importante não abre (texto cortado por falta de energia, disco
// cheio…), o programa usava os dados iniciais e gravava por cima. Agora, antes
// de abrir, o texto original é guardado em `orbe-corrompido:<chave>`, a nuvem
// (se ligada) devolve a versão dela, e o programa avisa você.
// =========================================================
export const BROKEN_PREFIX = 'orbe-corrompido:';
export const RECOVER_KEY = 'orbe-sync-recover'; // chaves que a nuvem deve devolver
// arquivos de flashcards que VOCÊ apagou e a nuvem ainda não sabe (sem isto, um que só faltou baixar pareceria apagado)
export const MEDIA_DEL_KEY = 'orbe-sync-media-del';
const KEEP = 8;
const PROFILE = 'rpg_profile_data_';
const LIST = 'rpg_profiles_list';

// lista de perfis, dados de cada perfil e tudo o que é "<chave>__<perfil>"
const important = (k) => !k.startsWith(BROKEN_PREFIX) && (k === LIST || k.startsWith(PROFILE) || /__profile_[\w-]+$/.test(k));
const parses = (v) => {
  try {
    JSON.parse(v);
    return true;
  } catch {
    return false;
  }
};
const keysOf = (ls) => Array.from({ length: ls.length }, (_, i) => ls.key(i)).filter((k) => k != null);

/** Chamado no main.jsx antes da nuvem e do programa. Devolve as chaves estragadas. */
export function rescueBroken(ls = window.localStorage, now = Date.now()) {
  const broken = keysOf(ls).filter((k) => {
    if (!important(k)) return false;
    const v = ls.getItem(k);
    return Boolean(v) && (v[0] === '{' || v[0] === '[') && !parses(v);
  });
  const done = [];
  broken.forEach((k) => {
    // só tira do lugar depois que a cópia foi guardada
    try {
      ls.setItem(`${BROKEN_PREFIX}${now}:${k}`, ls.getItem(k));
    } catch {
      return;
    }
    ls.removeItem(k);
    done.push(k);
  });
  if (!done.length) return done;
  // a lista de perfis dá para refazer: cada perfil tem o próprio registro
  if (done.includes(LIST)) {
    const list = keysOf(ls)
      .filter((k) => k.startsWith(PROFILE) && parses(ls.getItem(k)))
      .map((k) => {
        const p = JSON.parse(ls.getItem(k)) || {};
        return { id: k.slice(PROFILE.length), name: p.nickname || 'Perfil', avatar: p.avatar || '🛡️' };
      });
    if (list.length) ls.setItem(LIST, JSON.stringify(list));
  }
  if (ls.getItem('orbe-cloud-v1')) {
    let old = [];
    try {
      old = JSON.parse(ls.getItem(RECOVER_KEY)) || [];
    } catch {
      /* começa de novo */
    }
    ls.setItem(RECOVER_KEY, JSON.stringify([...new Set([...old, ...done])]));
  }
  keysOf(ls)
    .filter((k) => k.startsWith(BROKEN_PREFIX))
    .sort((a, b) => Number(b.slice(BROKEN_PREFIX.length).split(':')[0]) - Number(a.slice(BROKEN_PREFIX.length).split(':')[0]))
    .slice(Math.max(KEEP, done.length))
    .forEach((k) => ls.removeItem(k));
  return done;
}

let found = [];
export const runRescue = () => {
  found = rescueBroken();
  if (found.length) console.warn('[resgate] dados estragados guardados à parte:', found);
};
/** O que foi resgatado nesta abertura (uma vez só). */
export const takeRescued = () => {
  const f = found;
  found = [];
  return f;
};
const NAMES = [[PROFILE, 'perfil e habilidades'], [LIST, 'lista de perfis'], ['task_update_lists', 'tarefas'], ['neuronios', 'notas e Kanban'], ['orbe-organizador', 'Organizador e Dinheiro'], ['rpg_flashcards', 'flashcards'], ['eu-sou-arvore', 'Santuário e Árvore'], ['orbe-planilhas', 'planilhas'], ['orbe-vault', 'cofre'], ['orbe-estudos', 'Biblioteca'], ['orbe-rotinas', 'rotinas']];
export const rescuedNames = (keys) => [...new Set(keys.map((k) => (NAMES.find(([p]) => k.startsWith(p)) || [0, 'outros dados'])[1]))].join(', ');
