import { useState, useEffect, useCallback, useRef } from 'react';
import { useUndoRestore } from './GlobalUndo.js';
import { isLogKey, keepRecords } from '../shared/logMerge.js';

// =========================================================
// ARMAZENAMENTO POR PERFIL
// Antes, checklists e pastas eram salvos uma vez só para o app inteiro,
// então todos os perfis enxergavam os mesmos dados. Agora cada perfil tem
// a sua própria cópia: `<chave>__<idDoPerfil>`.
// =========================================================

// Dados que pertencem a cada perfil
export const PER_PROFILE_KEYS = [
  'task_update_lists_v1', // listas e tarefas do Checklist
  'task_update_view_v1', // filtro/ordenação do Checklist
  'rpg_custom_folder_order_v1', // ordem das pastas
  'rpg_deleted_folders_v1', // pastas excluídas
  'selected_folder_filters_v1', // filtros de pastas
  'rpg_favorite_themes_v1', // temas favoritos
  'rpg_hero_v1', // personagem (classe e cores)
  'orbe-mood-phrases-v1', // frases do balão de humor
  'orbe-vault-v1', // cofre de senhas (chaves criptografadas)
  'orbe-vault-boxes-v1', // senhas guardadas no cofre (criptografadas)
  'rpg_flashcards_v1', // decks, cartas e progresso dos flashcards
  'orbe-organizador-v1', // Organizador (O): semana, mês, rotina, hábitos, dinheiro
  'orbe-planilhas-v1', // Planilhas
  'orbe-certificados-v1', // 🎓 certificados: nome completo e quem assina
  'orbe-espelho-v1', // 🪞 Espelho: perguntas do dia já respondidas
  'orbe-mood-log-v1', // 📓 diário de humor (balão de pensamentos)
  'orbe-estudos-v1', // 📚 Biblioteca: livros, citações e gêneros
  'orbe-stickers-v1', // 🏷️ figurinhas do fundo das Habilidades
  'orbe-stickers-v2', // 🏷️ layouts de figurinhas
  'orbe-rotinas-v1', // ⏱️ rotinas (horários, itens ligados)
  'orbe-rotinas-dia-v1', // ⏱️ rotinas: estado de hoje (rodando, pausada…)
  'orbe-drops-banco-v1', // Drops Idiomas: pastas e palavras criadas ou editadas
  'orbe-chefe-log-v1', // 🧠 Chefe Cérebro: respostas (estatísticas)
  // Árvore
  'eu-sou-arvore-tree',
  'eu-sou-arvore-records',
  'eu-sou-arvore-offsets',
  'eu-sou-arvore-folders-all-v1',
  'eu-sou-arvore-historico-pontos',
  'eu-sou-arvore-xp-sync', // pontos antigos da Árvore já viraram XP
  'eu-sou-arvore-santuario', // Santuário: decoração e estação
  'eu-sou-arvore-canteiro', // Santuário: canteiro (plantas e colheita)
  'eu-sou-arvore-growth', // permissões de crescimento (dividir tronco, árvores novas)
  // Neurônios
  'neuronios-v1'
];

// Dados do app inteiro que também vão no backup
export const GLOBAL_BACKUP_KEYS = [
  'eu-sou-arvore-theme',
  'ui_visual_theme_v1',
  'ui_nanquim_theme_v1',
  'eu-sou-arvore-show-points',
  'rpg_language_v1',
  'rpg_custom_themes_v1',
  'pomodoro_mode_presets_v3',
  'pomodoro_saved_sound_option',
  'pomodoro_saved_target_time',
  'pomodoro_extra_timers_v1',
  'task_update_lang_v1',
  'eu-sou-arvore-sound', // 🔊 som (volumes e música)
  'nr-forces-v1', // forças do mapa dos Neurônios
  'est-sort', // ordem dos livros na Biblioteca
  'orbe-rt-times-v1', 'orbe-rt-alarm-v1' // ⏱️ tempos salvos para as rotinas (aba Rotina do Pomodoro)
];

export const profileKey = (base, profileId) => `${base}__${profileId}`;

const claimKey = (base) => `${base}__claimed_by`;

// Lê o valor do perfil. Na primeira vez, se existir o dado antigo (global),
// ele é entregue ao perfil que estiver ativo naquele momento.
const profileExists = (pid) => {
  try {
    const list = JSON.parse(localStorage.getItem('rpg_profiles_list')) || [];
    return list.some((p) => p.id === pid);
  } catch (e) {
    return false;
  }
};

// Só o perfil ativo de verdade pode "herdar" os dados antigos
const isActiveProfile = (pid) => {
  const active = localStorage.getItem('rpg_active_profile_id');
  return !active || active === pid;
};

export const readProfileRaw = (base, profileId) => {
  if (!profileId) return null;
  try {
    const own = localStorage.getItem(profileKey(base, profileId));
    if (own !== null) return own;
    const legacy = localStorage.getItem(base);
    const claimedBy = localStorage.getItem(claimKey(base));
    const claimFree = !claimedBy || claimedBy === profileId || !profileExists(claimedBy);
    if (legacy !== null && claimFree && isActiveProfile(profileId)) {
      localStorage.setItem(claimKey(base), profileId);
      localStorage.setItem(profileKey(base, profileId), legacy);
      return legacy;
    }
  } catch (e) {}
  return null;
};

export const readProfileValue = (base, profileId, fallback) => {
  const raw = readProfileRaw(base, profileId);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
};

export const writeProfileValue = (base, profileId, value) => {
  if (!profileId) return;
  try {
    localStorage.setItem(profileKey(base, profileId), JSON.stringify(value));
  } catch (e) {}
};

// useState que salva por perfil e recarrega sozinho ao trocar de perfil
export function useProfileStoredState(base, profileId, fallback) {
  const [state, setState] = useState(() => ({ pid: profileId, value: readProfileValue(base, profileId, fallback) }));

  let current = state;
  if (state.pid !== profileId) {
    // Troca de perfil: carrega os dados do novo perfil já nesta renderização
    current = { pid: profileId, value: readProfileValue(base, profileId, fallback) };
    setState(current);
  }

  const setValue = useCallback(
    (updater) =>
      setState((s) => ({ pid: s.pid, value: typeof updater === 'function' ? updater(s.value) : updater })),
    []
  );

  useEffect(() => {
    writeProfileValue(base, state.pid, state.value);
  }, [base, state]);

  useUndoRestore(
    (k) => k === profileKey(base, current.pid),
    () => setState((s) => ({ pid: s.pid, value: readProfileValue(base, s.pid, fallback) }))
  );

  // 🪟 outra janela do programa (Tarefas, Flashcards… soltos no desktop) salvou:
  // recarrega daqui também, para esta janela não gravar por cima o que a outra fez
  const pidRef = useRef(current.pid);
  pidRef.current = current.pid;
  useEffect(() => {
    const onRemote = (key) => {
      if (key !== profileKey(base, pidRef.current)) return;
      setState((s) => ({ pid: s.pid, value: readProfileValue(base, s.pid, fallback) }));
    };
    const a = (e) => onRemote(e.detail && e.detail.key);
    const b = (e) => onRemote(e.key);
    window.addEventListener('orbe-remote-change', a);
    window.addEventListener('storage', b);
    return () => {
      window.removeEventListener('orbe-remote-change', a);
      window.removeEventListener('storage', b);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fallback é só o valor padrão
  }, [base]);

  return [current.value, setValue];
}

// ---------- Backup ----------
export const collectBackupExtras = (profileIds) => {
  const perProfile = {};
  profileIds.forEach((pid) => {
    const bundle = {};
    PER_PROFILE_KEYS.forEach((base) => {
      const raw = readProfileRaw(base, pid);
      if (raw !== null) {
        try {
          bundle[base] = JSON.parse(raw);
        } catch (e) {}
      }
    });
    perProfile[pid] = bundle;
  });

  const globals = {};
  GLOBAL_BACKUP_KEYS.forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) globals[key] = raw;
    } catch (e) {}
  });

  return { perProfileData: perProfile, globalSettings: globals };
};

// Restaura o backup. Aceita também backups antigos (dados globais),
// que vão para o perfil ativo do backup.
export const applyBackupExtras = (data, activeProfileId) => {
  try {
    if (data.perProfileData && typeof data.perProfileData === 'object') {
      Object.entries(data.perProfileData).forEach(([pid, bundle]) => {
        Object.entries(bundle || {}).forEach(([base, value]) => {
          if (PER_PROFILE_KEYS.includes(base)) writeProfileValue(base, pid, value);
        });
      });
    } else if (activeProfileId) {
      const legacy = {
        task_update_lists_v1: data.taskUpdateLists,
        rpg_custom_folder_order_v1: data.folderCustomOrder,
        rpg_deleted_folders_v1: data.folderDeletedList,
        selected_folder_filters_v1: data.folderFilters
      };
      Object.entries(legacy).forEach(([base, value]) => {
        if (value !== undefined) writeProfileValue(base, activeProfileId, value);
      });
    }

    if (data.globalSettings && typeof data.globalSettings === 'object') {
      Object.entries(data.globalSettings).forEach(([key, raw]) => {
        if (GLOBAL_BACKUP_KEYS.includes(key) && typeof raw === 'string') localStorage.setItem(key, raw);
      });
    } else {
      if (data.pomodoroPresets) localStorage.setItem('pomodoro_mode_presets_v3', JSON.stringify(data.pomodoroPresets));
      if (data.pomodoroSound) localStorage.setItem('pomodoro_saved_sound_option', data.pomodoroSound);
      if (Array.isArray(data.customThemes)) localStorage.setItem('rpg_custom_themes_v1', JSON.stringify(data.customThemes));
      if (data.taskUpdateLang) localStorage.setItem('task_update_lang_v1', data.taskUpdateLang);
    }
  } catch (e) {
    console.error('Erro ao restaurar dados extras do backup:', e);
  }
};

// ---------- Backup completo (formato 4) ----------
// Uma cópia de TUDO o que o programa guarda no navegador: perfis, habilidades,
// missões, tarefas, flashcards, Pomodoro, Neurônios, Santuário, temas, sons,
// idioma... Assim nada fica de fora, mesmo coisas novas que forem criadas depois.
export const collectFullStorage = () => {
  const all = {};
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key !== null) all[key] = localStorage.getItem(key);
    }
  } catch (e) {}
  return all;
};

// Coisas DESTE aparelho, que não vão no arquivo de backup nem são trocadas ao
// restaurar: o login do Google (chaves de acesso — não podem vazar num arquivo),
// o controle da sincronização com a nuvem e as cópias automáticas.
const DEVICE_ONLY = [/^orbe-cloud/, /^orbe-sync/, /^orbe-autobackup/, /^orbe-corrompido/, /^orbe-error-log$/];
export const isDeviceOnlyKey = (k) => DEVICE_ONLY.some((r) => r.test(k));

/** O que vai no arquivo de backup: tudo, menos as coisas deste aparelho. */
export const collectBackupStorage = () => {
  const all = collectFullStorage();
  Object.keys(all).forEach((k) => isDeviceOnlyKey(k) && delete all[k]);
  return all;
};

// Depois de restaurar, até recarregar a página, o programa que ainda está aberto
// não pode gravar os dados antigos da memória por cima do backup (ex.: um
// salvamento automático durante os segundos em que as fotos voltam).
let frozen = false;
export const isStorageFrozen = () => frozen;
export function freezeLocalStorage() {
  if (frozen || typeof window === 'undefined') return;
  frozen = true;
  const proto = Object.getPrototypeOf(window.localStorage);
  const set = proto.setItem;
  const rem = proto.removeItem;
  const clr = proto.clear;
  proto.setItem = function setItem(k, v) {
    if (this === window.localStorage) return undefined;
    return set.call(this, k, v);
  };
  proto.removeItem = function removeItem(k) {
    if (this === window.localStorage) return undefined;
    return rem.call(this, k);
  };
  proto.clear = function clear() {
    if (this === window.localStorage) return undefined;
    return clr.call(this);
  };
}

// Volta tudo exatamente como estava no backup (o que não estava nele é removido).
// As coisas deste aparelho (login e sincronização da nuvem) continuam as daqui;
// com a nuvem ligada, o backup restaurado passa a valer também na nuvem.
// Se não couber (falta de espaço no meio), devolve TUDO como estava antes —
// antes apagava os dados e parava no meio.
export let lastRestoreError = null;
export const restoreFullStorage = (all) => {
  lastRestoreError = null;
  if (!all || typeof all !== 'object') return false;
  const entries = Object.entries(all).filter(([k, v]) => typeof v === 'string' && !isDeviceOnlyKey(k));
  if (!entries.length) return false;
  const before = collectFullStorage();
  const keep = Object.entries(before).filter(([k]) => isDeviceOnlyKey(k));
  try {
    localStorage.clear();
    entries.forEach(([key, value]) => localStorage.setItem(key, value));
    // diário de humor, recordes e histórico dos jogos: restaurar um backup não apaga o que veio depois (junta os dois)
    Object.entries(before).forEach(([key, value]) => isLogKey(key) && localStorage.setItem(key, keepRecords(key, value, localStorage.getItem(key))));
    keep.forEach(([key, value]) => localStorage.setItem(key, value));
    // nuvem ligada: na próxima sincronização ela fica igual ao backup restaurado
    if (keep.some(([k]) => k === 'orbe-cloud-v1')) localStorage.setItem('orbe-sync-push-device', '1');
    freezeLocalStorage();
    return true;
  } catch (e) {
    console.error('Erro ao restaurar o backup completo:', e);
    lastRestoreError = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message))) ? 'quota' : 'write';
    try {
      localStorage.clear();
      Object.entries(before).forEach(([key, value]) => localStorage.setItem(key, value));
    } catch {
      /* fica o que deu */
    }
    return false;
  }
};
