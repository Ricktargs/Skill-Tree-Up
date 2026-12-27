// =========================================================
// 🧹 PERFIS EXCLUÍDOS
// Excluir um perfil tira ele da lista na hora; as tarefas, notas, Santuário…
// dele (chaves "<chave>__<perfil>") são apagadas só na próxima vez que o
// programa abre. Assim o Ctrl+Z logo depois de excluir traz TUDO de volta.
// Só apaga perfis que você excluiu (marcados aqui) e que não voltaram à lista.
// =========================================================
const MARK = 'orbe-sync-perfis-apagados'; // deste aparelho: não viaja na nuvem nem no backup

const readMarks = () => {
  try {
    const a = JSON.parse(localStorage.getItem(MARK));
    return Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x) : [];
  } catch {
    return [];
  }
};

export function markDeletedProfile(id) {
  if (id) localStorage.setItem(MARK, JSON.stringify([...new Set([...readMarks(), id])]));
}

/** Chaves que são só do perfil (nunca as de outro perfil nem as do programa inteiro) */
export function profileKeysOf(id, keys) {
  return keys.filter((k) => k === `rpg_profile_data_${id}` || k.endsWith(`__${id}`));
}

export function purgeDeletedProfiles() {
  const marks = readMarks();
  if (!marks.length) return [];
  let list;
  try {
    list = JSON.parse(localStorage.getItem('rpg_profiles_list'));
  } catch {
    return []; // lista ilegível: não arrisca
  }
  if (!Array.isArray(list) || !list.length) return [];
  const active = localStorage.getItem('rpg_active_profile_id');
  const gone = marks.filter((id) => id !== active && !list.some((p) => p && p.id === id));
  gone.forEach((id) => {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(Boolean);
    profileKeysOf(id, keys).forEach((k) => localStorage.removeItem(k));
    // dados de quando só existia um perfil, que eram dele: sem isto, o próximo perfil novo os herdaria
    keys.forEach((k) => k.endsWith('__claimed_by') && localStorage.getItem(k) === id && localStorage.removeItem(k.slice(0, -'__claimed_by'.length)));
    // pontos de restauração da Árvore dele
    if (typeof indexedDB !== 'undefined') {
      indexedDB.deleteDatabase(`eu-sou-arvore__${id}`);
      if (localStorage.getItem('eu-sou-arvore-tree__claimed_by') === id) indexedDB.deleteDatabase('eu-sou-arvore');
    }
  });
  localStorage.removeItem(MARK);
  return gone;
}
