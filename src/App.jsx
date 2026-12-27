import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { registerModeActions } from './shared/modeBridge.js';
import { getMode, isSkillsMode, useMode } from './modes/modeState.js';
import { useUiTheme, toggleDark, getPadraoAccent, setStyle as setUiStyle } from './shared/uiTheme.js';
import { accentLight, lightVars, darkNeutralVars } from './shared/lightTheme.js';
import { tx } from './i18n/index.jsx';
import { useGameData, PRESET_DECKS, getXpNeededForLevel, getGameDayKey } from './hooks/useGameData';
import EmojiPicker from './shared/EmojiPickerLazy.jsx'; // a tabela de emojis só carrega quando abre
import confetti from 'canvas-confetti';
import './App.css';
import './SetMobileGrande.css';
import './SetMobilePequeno.css';
import { EditMissionsModal } from './EditMissionsModal.jsx';
import MissionsPanel from './missions/MissionsPanel.jsx';
import { usePomodoro, PomodoroModal, PomodoroWidget } from './atualizacao2_0/Update_2.jsx';
import { useTaskUpdate } from './atualizacao2_0/TaskUpdate.js';
import { rewardFlashcards, rewardList, rewardTask } from './shared/rewards.js';
import { autoSnapshot, daysSince, installAutoBackup, lastBackupAt, listSnapshots, markBackupDone, needsReminder, readSnapshot, snoozeReminder } from './shared/autoBackup.js';
import { rescuedNames, takeRescued } from './shared/rescue.js';
import { purgeMediaTrash } from './shared/mediaStore.js';
import XpPanel from './shared/XpPanel.jsx';
import LevelsPanel from './shared/LevelsPanel.jsx';
import { useLanguage } from './atualizacao2_0/UpIdioma.jsx';
import { SettingsModal, CommandsModal } from './atualizacao2_0/Settings.jsx';
import SkillsManager from './atualizacao2_0/SkillsManager.jsx';
import ModuleTabs, { openModule } from './atualizacao2_0/ModuleTabs.jsx';
import AppIcon from './shared/AppIcon.jsx';
import { registerAppActions } from './shared/globalContextMenu.js';
import { bridgeActions, publishAppData, setBridgeActions } from './shared/appBridge.js';
import { focusDock, focusMainWindow, onDock, registerDockCall, shareAppData, useDocked } from './shared/dockWindows.js';
import { raiseWindow } from './shared/windowManager.js';
import { useHabitReminders } from './modes/organizador/habitReminders.js';
import { summonChefe, useRotinasEngine } from './rotinas/rotinasEngine.js';
import { setRotinasOpen, useRotinasOpen } from './rotinas/rotinasStore.js';
import { ChefeOverlay } from './rotinas/ChefeCerebro.jsx';
import RoutineFloats from './rotinas/RoutineFloat.jsx';
import HubZoom from './shared/HubZoom.jsx';
import { openItem as openRotinaItem } from './rotinas/rotinasItems.js';
import { routineAlarm } from './rotinas/RoutineTimes.jsx';
const RotinasWindow = lazy(() => import('./rotinas/RotinasWindow.jsx'));
import { habitFromMission, triggerHabits } from './modes/organizador/habits.js';
import { ThemeModal } from './atualizacao2_0/Themes.jsx';
import { HeroStage, HeroMenu } from './atualizacao2_0/Hero.jsx';
import { DEFAULT_HERO } from './atualizacao2_0/HeroModels.js';
import { useCustomThemes, getThemeById, onAccentColor, makePadraoTheme } from './atualizacao2_0/Themes.js';
import { useProfileStoredState, applyBackupExtras, restoreFullStorage, lastRestoreError } from './atualizacao2_0/ProfileStorage.js';
import { flushImageStore } from './shared/imageStore.js';
import { setOrganizadorOpen, toggleOrganizador, toggleHabits } from './shared/organizadorPanel.js';
import { toggleQuadro } from './shared/quadroPanel.js';
import { sfx, uiSound } from './modes/arvore/lib/sound.js';
import SoundQuick from './shared/SoundQuick.jsx';
import Estudos from './estudos/Estudos.jsx';
import ReleaseNotes from './shared/ReleaseNotes.jsx';
import MobileHub, { useMobile as useMobileLayout } from './shared/MobileHub.jsx';
import TopLeftCalendar from './shared/TopLeftCalendar.jsx';
import DiamondIcon from './shared/DiamondIcon.jsx';
import { useMissionsBadgeMuted } from './shared/missionsBadge.js';
import { FlashSide, SideArrow, TasksSide, announceSide, useSideExclusive } from './shared/DeskSidePanels.jsx';
import DeskToolButtons from './shared/DeskToolButtons.jsx';
import ToolIcon from './shared/ToolIcon.jsx';
import { HabitsMini, KanbanMini, NotesMini, NotificationsMini, RotinasMini } from './shared/DeskPreviews.jsx';
import Stickers, { pasteSticker, setStickerEditing, hasStickers, setStickerLayoutsOpen } from './shared/Stickers.jsx';
import { setEstudosOpen, readEstudos, bookTaskProgress } from './estudos/estudos.js';
import BookTaskPicker, { BookTaskBadge } from './estudos/BookTaskPicker.jsx';
import HackCoins from './shared/HackCoins.jsx';
import { HackMenu } from './atualizacao2_0/HackMenu.jsx';
import { createPortal } from 'react-dom';
import { setNotesPanelOpen, toggleNotesPanel, useNotesPanelOpen } from './shared/notesPanel.js';
import { toggleKanban } from './shared/kanbanPanel.js';
import { useFloatingWindow, useIsMobile } from './shared/useFloatingWindow.js';
import { restoreIndexedDb, restoreDesktopSettings } from './shared/fullBackup.js';
import { cloudAccount } from './shared/cloud/cloudAuth.js';
import { fileToBytes, backupFileName, prettySize } from './shared/backupHelpers.js';
// o .zip (jszip) só carrega na hora de fazer ou ler um backup
const buildBackupZip = async (...a) => (await import('./shared/backupFile.js')).buildBackupZip(...a);
const readBackupFile = async (...a) => (await import('./shared/backupFile.js')).readBackupFile(...a);
import { hasUpdate, useUpdate, APP_VERSION } from './shared/updater.js';
import { globalUndo, globalRedo } from './atualizacao2_0/GlobalUndo.js';
import UndoToast from './atualizacao2_0/UndoToast.jsx';
import ColorDeckModal from './atualizacao2_0/ColorDeck.jsx';
import { ask, inform, choose } from './shared/Dialog.jsx';
import { useFlashcards } from './atualizacao2_0/Flashcards.js';
import { FlashcardsModal } from './atualizacao2_0/Flashcards.jsx';
import { TaskModal, TaskAlert, TaskBadge } from './atualizacao2_0/TaskUpdate.jsx';
import { DiamondHistoryModal, MissionHistoryModal } from './atualizacao2_0/DiamondHistory.jsx';
import MissionInfo from './shared/MissionInfo.jsx';
import ProfilesWindow from './profiles/ProfilesWindow.jsx';
import ProfilePhoto from './profiles/ProfilePhoto.jsx';
import { Floaty } from './shared/useOrbDrag.jsx';
import { saveTextFile, saveBlobFile, isNativeApp, isPhoneLike, isIOS, listPhoneBackups, readPhoneBackup } from './shared/saveFile.js';
import { AlarmClockHost } from './atualizacao2_0/AlarmClock.jsx';
import { DictionaryHost } from './shared/spell/DictionaryWindow.jsx';
import { startLongPressReorder } from './shared/longPressReorder.js';
import CertificateEditor from './certificados/CertificateEditor.jsx';
import Espelho from './espelho/Espelho.jsx';
import { HabitLink } from './missions/MissionHabits.jsx';
import { habitOfMission, linkMission } from './modes/organizador/habits.js';
import { OG_KEY, normalize as normalizeOrganizer } from './modes/organizador/store.js';
import { readProfileValue } from './atualizacao2_0/ProfileStorage.js';
import { answeredToday, setEspelhoOpen } from './espelho/espelho.js';
import { certOf, issueCert } from './certificados/certificate.js';


// Fecha apenas a janela que está por cima de todas, apertando o ✕ dela
// (ou clicando fora dela, se não houver ✕). Antes o Esc fechava tudo de uma vez.
const CLOSE_BUTTON_SELECTOR =
  '.close-modal-x-btn, .close-popup-btn, .st-close, .dh-close, .th-icon-btn.close, .ck-icon-btn.close, .pomo-icon-btn.close';

// Janelas soltas (não são .modal-backdrop) que o Esc também fecha, cada uma
// pelo próprio ✕: notas, janelas extras de nota, Kanban, Planilhas
const PANEL_WINDOWS = [
  ['.nw-win', '.nw-btn[data-tk="Fechar"]'],
  ['.np-panel', '.np-head .nr-window-close, .nr-window-close'],
  ['.kb-root', '.kb-top .nr-window-close'],
  ['.pl-root', '.pl-top .nr-window-close'],
  ['.og-root', '.og-top .nr-window-close'],
  ['.rt-root', '.rt-head .nr-window-close'],
  ['.vg-root', '.vg-close'],
  ['.pg-root', '.pg-close']
];
const zOf = (el) => {
  // a camada de verdade: o maior z-index entre ele e quem o contém
  let z = 0;
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const v = parseInt(getComputedStyle(n).zIndex, 10);
    if (!Number.isNaN(v)) z = Math.max(z, v);
  }
  return z;
};
/** A janela que está na frente de todas (ou null) */
function topmostWindow() {
  const list = [];
  document.querySelectorAll('.modal-backdrop').forEach((el) => list.push({ el, kind: 'modal' }));
  PANEL_WINDOWS.forEach(([sel, close]) => document.querySelectorAll(sel).forEach((el) => list.push({ el, kind: sel, close })));
  let top = null;
  let topZ = -Infinity;
  list.forEach((w) => {
    const z = zOf(w.el);
    // empate: a que vem depois no HTML aparece por cima
    if (z > topZ || (z === topZ && top && top.el.compareDocumentPosition(w.el) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      topZ = z;
      top = w;
    }
  });
  return top;
}

function closeTopmostWindow() {
  // Configurações: a janelinha da categoria fecha primeiro (volta para a principal)
  const subBack = document.querySelector('.st-sub-backdrop .st-back');
  if (subBack) {
    subBack.click();
    return true;
  }
  const top = topmostWindow();
  if (!top) return false;
  if (top.kind === 'modal') {
    const closeBtn = [...top.el.querySelectorAll(CLOSE_BUTTON_SELECTOR)].find((el) => el.closest('.modal-backdrop') === top.el);
    (closeBtn || top.el).click();
    return true;
  }
  const btn = top.el.querySelector(top.close);
  if (btn) btn.click();
  return true;
}

// 🌐 REGRA GLOBAL: clicar fora das janelas fecha todas as janelas abertas.
// "Fora" = no fundo do programa (mapa, Santuário, tela de habilidades…).
// Não conta: clicar dentro de qualquer janela, em botões/campos, ou em menus e
// janelinhas que estão por cima das janelas (emojis, dicionário, diálogos…).
const ANY_WINDOW =
  '.modal-backdrop, .nw-win, .np-panel, .kb-root, .pl-root, .og-root, .rt-root, .vg-root, .pg-root, .qd-root, .floating-window, .nr-map-float, .modal-window, .nt-window, .np-preset-window, .pw-panel, [role="dialog"], [role="menu"], [role="listbox"]';
const INTERACTIVE = 'button, a, input, textarea, select, label, [contenteditable="true"], [role="button"], [role="tab"], summary';
function closeAllWindows() {
  let n = 0;
  document.querySelectorAll('.modal-backdrop').forEach((el) => {
    const btn = [...el.querySelectorAll(CLOSE_BUTTON_SELECTOR)].find((b) => b.closest('.modal-backdrop') === el);
    (btn || el).click();
    n += 1;
  });
  // janelas de nota/neurônio soltas (.nw-win) ficam abertas: são para deixar lado a lado
  PANEL_WINDOWS.filter(([sel]) => sel !== '.nw-win').forEach(([sel, close]) =>
    document.querySelectorAll(sel).forEach((el) => {
      const btn = el.querySelector(close);
      if (btn) {
        btn.click();
        n += 1;
      }
    })
  );
  return n;
}
function isOutsideClick(target) {
  if (!(target instanceof Element) || !document.contains(target)) return false;
  if (target.closest(ANY_WINDOW) || target.closest(INTERACTIVE)) return false;
  const top = topmostWindow();
  if (!top) return false;
  // algo solto (fixo) que está por cima das janelas: é um menu/popup, não o fundo
  const topZ = zOf(top.el);
  for (let el = target; el && el !== document.body; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (cs.position === 'fixed' && (parseInt(cs.zIndex, 10) || 0) >= topZ) return false;
  }
  return true;
}

const LEVEL_PRESETS = [5, 10, 15, 20, 25, 30, 40, 50, 80, 100];

// ---------- Nível máximo da habilidade ----------
// Diminuir o máximo APAGA as metas, tarefas e informações dos níveis que saíram
// (antes ficavam guardadas e voltavam ao aumentar de novo). Aumentar começa os
// níveis novos vazios (limpa sobras antigas que estivessem guardadas lá em cima).
const keepLevels = (obj, max) => (obj ? Object.fromEntries(Object.entries(obj).filter(([k]) => Number(k) <= max)) : obj);
const pruneLevelsAbove = (s, max) => ({ ...s, levelDescriptions: keepLevels(s.levelDescriptions, max), levelTasks: keepLevels(s.levelTasks, max), levelInfos: keepLevels(s.levelInfos, max) });
const withMaxLevel = (prev, n) => {
  const max = Math.max(1, Math.min(500, Math.round(Number(n)) || 1));
  const old = prev.maxLevel || 1;
  const base = pruneLevelsAbove(prev, Math.min(max, old));
  return { ...base, maxLevel: max, level: Math.min(prev.level || 0, max) };
};
// algum dos níveis de (de, até] tem algo escrito?
const levelsWithContent = (s, from, to) => {
  const out = [];
  for (let l = from + 1; l <= to; l += 1) {
    const d = (s.levelDescriptions || {})[l];
    const i = (s.levelInfos || {})[l];
    const t = (s.levelTasks || {})[l];
    if ((d && String(d).trim()) || (i && String(i).trim()) || (Array.isArray(t) && t.some((x) => x && String(x.text || '').trim()))) out.push(l);
  }
  return out;
};

// Sons da interface: agora passam pelo mixer do programa (volume, liga/desliga,
// limitador e no tom da música). Antes cada som criava um áudio novo, sem volume.
const playSound = (type) => uiSound(type);

const getRankTitle = (lvl) => {
  if (lvl < 40) return 'Aprendiz I';
  if (lvl < 80) return 'Aprendiz II';
  if (lvl < 120) return 'Aprendiz III';
  if (lvl < 160) return 'Intermediário I';
  if (lvl < 200) return 'Intermediário II';
  if (lvl < 240) return 'Intermediário III';
  if (lvl < 280) return 'Especialista I';
  if (lvl < 320) return 'Especialista II';
  if (lvl < 360) return 'Especialista III';
  if (lvl < 400) return 'Mestre I';
  if (lvl < 440) return 'Mestre II';
  if (lvl < 500) return 'Mestre III';
  return 'Mago Supremo';
};

const getClampedMenuPos = (clientX, clientY, width = 220, height = 200) => {
  const padding = 12;
  const screenWidth = window.innerWidth;
  const screenHeight = window.innerHeight;

  let x = clientX;
  let y = clientY;

  if (x + width > screenWidth - padding) {
    x = Math.max(padding, screenWidth - width - padding);
  }
  if (y + height > screenHeight - padding) {
    y = Math.max(padding, screenHeight - height - padding);
  }

  return { x, y };
};

export default function App() {
  // Estado para controlar a janela popup de "info" do nível
  const [levelInfoModal, setLevelInfoModal] = useState({ isOpen: false, levelNumber: null });

  const pomodoro = usePomodoro();
  // celular (tela inicial do MobileHub) ou PC/tablet: muda o canto superior esquerdo
  const mobileLayout = useMobileLayout();
  // 🔔 o sino da janela de Missões pode silenciar o contador vermelho do botão
  const missionsBadgeMuted = useMissionsBadgeMuted();
  useLanguage(); // re-renderiza o app inteiro quando o idioma muda
  const [customThemes, setCustomThemes] = useCustomThemes();
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);

  const {
    profiles,
    activeProfileId,
    switchProfile,
    createProfile,
    deleteProfile,
    updateProfile,
    getProfileStats,
    skills,
    setSkills,
    nickname,
    setNickname,
    avatar,
    setAvatar,
    currentTheme,
    setCurrentTheme,
    boxColorType,
    setBoxColorType,
    linkSkillsByCategory,
    setLinkSkillsByCategory,
    extraXp,
    grantBonusXp,
    setExtraXp,
    xpHistory,
    setXpHistory,
    folders,
    addFolder,
    deleteFolder,
    moveSkillToFolder,
    pendingTransfers,
    sendTransferRequest,
    acceptTransfer,
    rejectTransfer,
    reorderSkills,
    activeDeckId,
    setActiveDeckId,
    getActiveDeckColors,
    customColorDeck,
    addCustomColorToDeck,
    removeCustomColorFromDeck,
    hiddenSkillIds,
    toggleHideSkill,
    applySkillLayout,
    playerLevel,
    totalXp,
    currentXpProgress,
    xpNeededForNext,
    trainSkill: trainSkillRaw,
    downgradeSkill,
    toggleChecktask,
    updateSkill,
    updateSkills,
    grantExchangeDiamonds,
    deleteSkill,
    addSkill,
    exportAllData,
    importData,
    diamonds,
    setDiamonds,
    diamondLog,
    adjustDiamonds,
    grantTaskDiamond,
    grantHabitDiamonds,
    spendDiamonds,
    penalizeDiamonds,
    setDiamondsTo,
    dailyMissions,
    dailyRefreshesLeft,
    refreshDailyMissions,
    resetDailyMissionsHack,
    addExtraRefreshesHack,
    resetRefreshesCountHack,
    completeMission: completeMissionRaw,
    addMiniMissionToSkill,
    deleteMiniMissionFromSkill,
    dailyMissionsQuota,
    setDailyMissionsQuota,
    prioritizedMissions,
    togglePrioritizeMission,
    updateMiniMissionText,
    setMiniMissionInfo,
    setMiniMissionOdds,
    reorderDailyMissions,
    milestones,
    addMilestone,
    updateMilestone,
    deleteMilestone,
    completeMilestone: completeMilestoneRaw,
    reopenMilestone,
    reorderMilestones
  } = useGameData();
  // 📝 Hábitos que se completam sozinhos: subir habilidade e concluir missão ligada
  const trainSkill = (skillId) => {
    const r = trainSkillRaw(skillId);
    const sk = (skills || []).find((x) => x.id === skillId);
    triggerHabits(activeProfileId, 'skill', { skillId, label: `⬆️ ${sk ? sk.title || sk.name : 'Habilidade'}` });
    return r;
  };
  const completeMilestone = (id) => {
    const m = (milestones || []).find((x) => x.id === id);
    completeMilestoneRaw(id);
    if (m && !m.completed) habitFromMission(activeProfileId, { skillId: 'marco', text: m.id, title: m.title });
  };
  const completeMission = (missionId) => {
    const m = (dailyMissions || []).find((x) => x.id === missionId);
    completeMissionRaw(missionId);
    if (m && !m.completed) habitFromMission(activeProfileId, m);
  };

  // Checklists de cada perfil (antes eram os mesmos para todos)
  // Tarefas rendem 2 XP; completar uma lista inteira rende 1 diamante
  const notesPanelOpen = useNotesPanelOpen();
  const updateAvailable = hasUpdate(useUpdate());
  const taskState = useTaskUpdate(activeProfileId, {
    onTaskXp: (xp, title, _list, ids) => {
      grantBonusXp(xp, `✅ Tarefa: ${title}`, 'Tarefas');
      triggerHabits(activeProfileId, 'task', { ...ids, label: `✅ ${title}` });
      rewardTask(title);
    },
    onListComplete: (listTitle) => {
      grantTaskDiamond(listTitle);
      rewardList(listTitle);
      sfx.play('grow');
    }
  });
  // Flashcards: sessões de estudo rendem XP (na categoria da habilidade ligada ao deck)
  const mode = useMode();
  const inSkills = mode === 'skills';
  const uiTheme = useUiTheme();
  const flashcards = useFlashcards(activeProfileId, {
    onReward: (xp, deckName, skill) => {
      grantBonusXp(xp, `🎴 Flashcards: ${deckName}`, skill?.category || 'Flashcards');
      rewardFlashcards(deckName);
    },
    onStudied: (deckName, deckIds) => triggerHabits(activeProfileId, 'flashcards', { deckIds, label: `🎴 ${deckName}` })
  });
  // Neurônios e galhos da Árvore podem se ligar a uma habilidade
  const skillsRef = useRef(skills);
  useEffect(() => {
    skillsRef.current = skills;
  });
  // Temas favoritos (botão direito num tema), salvos por perfil
  const [favoriteThemes, setFavoriteThemes] = useProfileStoredState('rpg_favorite_themes_v1', activeProfileId, []);
  // Personagem (classe e cores), salvo por perfil
  const [hero, setHero] = useProfileStoredState('rpg_hero_v1', activeProfileId, DEFAULT_HERO);
  // 💭 frases do balão de humor (cada perfil tem as suas; vão no backup)
  const [moodPhrases, setMoodPhrases] = useProfileStoredState('orbe-mood-phrases-v1', activeProfileId, {
    auto: true,
    every: 16,
    custom: ['Um passo de cada vez.', 'Bora treinar uma habilidade?', 'Foco no que importa.', 'Pequenas vitórias contam!']
  });
  const [isHeroMenuOpen, setIsHeroMenuOpen] = useState(false);
  const [heroTab, setHeroTab] = useState('chars'); // onde a janela abre (o guarda-roupa do Santuário vai direto na aparência)
  // Santuário: o personagem acompanha as mudanças, e os móveis da casa abrem as janelas
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('orbe-hero-changed', { detail: hero }));
  }, [hero]);
  useEffect(() => {
    const onDown = (e) => {
      if (e.button !== 0 || !isOutsideClick(e.target)) return;
      if (closeAllWindows()) playSound('click');
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, []);
  // 🐸 o Sapo da vila troca moedas por diamantes (mesma regra da janela dos diamantes)
  const exchangeRef = useRef(null);
  exchangeRef.current = grantExchangeDiamonds;
  useEffect(() => {
    const on = (e) => {
      const { n, reason } = e.detail || {};
      if (n > 0 && exchangeRef.current) exchangeRef.current(n, reason);
    };
    window.addEventListener('orbe-exchange-diamonds', on);
    return () => window.removeEventListener('orbe-exchange-diamonds', on);
  }, []);
  // 🌅 v3.13: o visual novo (Retrowave Brutal) entra uma vez para todo mundo;
  // depois é só trocar no menu de temas, se quiser
  useEffect(() => {
    try {
      if (localStorage.getItem('orbe-retrowave-intro-v1')) return;
      localStorage.setItem('orbe-retrowave-intro-v1', '1');
    } catch {
      return;
    }
    setUiStyle('gamificado');
    setCurrentTheme('retro_retrowave');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pomodoroToggleRef = useRef(null);
  pomodoroToggleRef.current = pomodoro.toggleModal;
  // 💭 pensamento do balão → tarefa (lista aberta) ou flashcard (deck "💭 Pensamentos")
  const thoughtTargetsRef = useRef(null);
  thoughtTargetsRef.current = { taskState, flashcards };
  useEffect(() => {
    const on = (ev) => {
      const { kind, text, back } = ev.detail || {};
      const { taskState: ts, flashcards: fc } = thoughtTargetsRef.current || {};
      if (!text) return;
      if (kind === 'task' && ts) ts.addTask(String(text).slice(0, 200));
      if (kind === 'flash' && fc) {
        const deck = (fc.decks || []).find((d) => d.thoughts || d.name === '💭 Pensamentos');
        const card = { front: text, back: back || '' };
        if (deck) fc.addCards(deck.id, [card]);
        else {
          const id = fc.addDeck({ name: '💭 Pensamentos', emoji: '💭', cards: [card] });
          fc.updateDeck(id, { thoughts: true });
        }
      }
    };
    // Drops Idiomas → Flashcards (o deck é criado na primeira vez; carta repetida não entra)
    const onCards = (ev) => {
      const { deck: name, cards = [] } = ev.detail || {};
      const { flashcards: fc } = thoughtTargetsRef.current || {};
      if (!fc || !name || !cards.length) return;
      const deck = (fc.decks || []).find((d) => d.name === name);
      if (!deck) return void fc.addDeck({ name, emoji: '💧', cards });
      const have = new Set((fc.cards || []).filter((c) => c.deckId === deck.id).map((c) => c.front));
      fc.addCards(deck.id, cards.filter((c) => !have.has(c.front)));
    };
    window.addEventListener('orbe-thought-to', on);
    window.addEventListener('orbe-cards-to', onCards);
    return () => {
      window.removeEventListener('orbe-thought-to', on);
      window.removeEventListener('orbe-cards-to', onCards);
    };
  }, []);
  useEffect(() => {
    const onHero = (e) => {
      setHeroTab(e.detail === 'edit' ? 'edit' : 'chars');
      setIsHeroMenuOpen(true);
    };
    const onNotes = () => setNotesPanelOpen(true);
    const onPomodoro = () => pomodoroToggleRef.current && pomodoroToggleRef.current();
    window.addEventListener('orbe-open-hero-menu', onHero);
    window.addEventListener('orbe-open-notes', onNotes);
    window.addEventListener('orbe-open-pomodoro', onPomodoro);
    return () => {
      window.removeEventListener('orbe-open-hero-menu', onHero);
      window.removeEventListener('orbe-open-notes', onNotes);
      window.removeEventListener('orbe-open-pomodoro', onPomodoro);
    };
  }, []);

  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [tempNickname, setTempNickname] = useState(nickname);

  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [deletingProfileId, setDeletingProfileId] = useState(null);

  const [transferSourceId, setTransferSourceId] = useState(null);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferStep, setTransferStep] = useState('choose_type');
  const [transferNoticeMessage, setTransferNoticeMessage] = useState('');

  const [isMailModalOpen, setIsMailModalOpen] = useState(false);
  const [isXpHistoryModalOpen, setIsXpHistoryModalOpen] = useState(false);

  const [isNewProfileModalOpen, setIsNewProfileModalOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileAvatar, setNewProfileAvatar] = useState('🛡️');
  const [isNewProfileEmojiPickerOpen, setIsNewProfileEmojiPickerOpen] = useState(false);

  const [isLevelInfoModalOpen, setIsLevelInfoModalOpen] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isBoxColorModalOpen, setIsBoxColorModalOpen] = useState(false);
  const [isSkillSettingsModalOpen, setIsSkillSettingsModalOpen] = useState(false);
  const [isCommandsModalOpen, setIsCommandsModalOpen] = useState(false);
  const [isCustomColorModalOpen, setIsCustomColorModalOpen] = useState(false);
  const [isLayoutEditorOpen, setIsLayoutEditorOpen] = useState(false);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [isMissionsModalOpen, setIsMissionsModalOpen] = useState(false);
  const [isEditMissionsModalOpen, setIsEditMissionsModalOpen] = useState(false);
  const [editMissionsTab, setEditMissionsTab] = useState('daily');
  const [isMissionsHistoryModalOpen, setIsMissionsHistoryModalOpen] = useState(false);
  const [isDiamondHistoryOpen, setIsDiamondHistoryOpen] = useState(false);
  const [isMiniMissionsModalOpen, setIsMiniMissionsModalOpen] = useState(false);
  const [miniMissionsModalTab, setMiniMissionsModalTab] = useState('list');
  const [newMiniMissionText, setNewMiniMissionText] = useState('');
  const [editingMiniIdx, setEditingMiniIdx] = useState(null);
const [tempMiniText, setTempMiniText] = useState('');

  const [isHackModalOpen, setIsHackModalOpen] = useState(false);
  const [hackXpInput, setHackXpInput] = useState('');
  const [hackDiamondsInput, setHackDiamondsInput] = useState('');

  const [isCategoryFilterModalOpen, setIsCategoryFilterModalOpen] = useState(false);
  // Salvo por perfil (antes era o mesmo para todos os perfis)
  const [selectedFolderFilters, setSelectedFolderFilters] = useProfileStoredState('selected_folder_filters_v1', activeProfileId, []);

  const [selectedFolderInList, setSelectedFolderInList] = useState('');
  
  const [isFolderDropdownOpen, setIsFolderDropdownOpen] = useState(false);
  const [deletingFolderName, setDeletingFolderName] = useState(null);
  // Salvo por perfil (antes era o mesmo para todos os perfis)
  const [deletedFolders, setDeletedFolders] = useProfileStoredState('rpg_deleted_folders_v1', activeProfileId, []);

  const [editingFolderName, setEditingFolderName] = useState(null);
  const [tempFolderNameInput, setTempFolderNameInput] = useState('');

  const handleRenameFolder = (oldName, newName) => {
    const trimmed = newName.trim();
    if (!trimmed || oldName === 'Geral' || oldName === trimmed) {
      setEditingFolderName(null);
      return;
    }
    playSound('click');

    setSkills((prevSkills) =>
      prevSkills.map((s) => {
        if ((s.folder || 'Geral').trim() === oldName) {
          return { ...s, folder: trimmed };
        }
        return s;
      })
    );

    setDeletedFolders((prev) => [...new Set([...prev, oldName])].filter((f) => f !== trimmed));

    if (addFolder) addFolder(trimmed);

    setSelectedFolderFilters((prev) =>
      prev.map((f) => (f === oldName ? trimmed : f))
    );

    setEditingFolderName(null);
  };

  const [draggedFolderName, setDraggedFolderName] = useState(null);
  const [dragOverFolderName, setDragOverFolderName] = useState(null);

  // Salvo por perfil (antes era o mesmo para todos os perfis)
  const [customFolderOrder, setCustomFolderOrder] = useProfileStoredState('rpg_custom_folder_order_v1', activeProfileId, []);

  const reorderFolders = (fromFolder, toFolder) => {
    if (fromFolder === toFolder) return;
    playSound('train');

    const rawList = Array.from(
      new Set([...(folders || []), 'Geral', ...skills.map((s) => s.folder || 'Geral')])
    ).filter((f) => Boolean(f) && !deletedFolders.includes(f));

    const currentOthers = rawList.filter((f) => f.toLowerCase() !== 'geral');

    if (customFolderOrder && customFolderOrder.length > 0) {
      currentOthers.sort((a, b) => {
        const idxA = customFolderOrder.indexOf(a);
        const idxB = customFolderOrder.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return 0;
      });
    }

    const fromIndex = currentOthers.indexOf(fromFolder);
    if (fromIndex === -1) return;

    currentOthers.splice(fromIndex, 1);

    if (toFolder.toLowerCase() === 'geral') {
      currentOthers.unshift(fromFolder);
    } else {
      const toIndex = currentOthers.indexOf(toFolder);
      if (toIndex !== -1) {
        currentOthers.splice(toIndex, 0, fromFolder);
      } else {
        currentOthers.push(fromFolder);
      }
    }

    setCustomFolderOrder(currentOthers);
    setFolderSortOrder('default');
  };

  const handleDeleteFolder = (folderName) => {
    if (folderName === 'Geral') return;
    playSound('delete');

    setSkills((prevSkills) =>
      prevSkills.map((s) => {
        if ((s.folder || 'Geral').trim() === folderName) {
          return { ...s, folder: 'Geral' };
        }
        return s;
      })
    );

    setDeletedFolders((prev) => [...new Set([...prev, folderName])]);
    setSelectedFolderFilters((prev) => prev.filter((f) => f !== folderName));
  };

  const [draggedSkillId, setDraggedSkillId] = useState(null);
  const [dragOverFolder, setDragOverFolder] = useState(null);
  const [folderSortOrder, setFolderSortOrder] = useState('default');
  const [folderCardContextMenu, setFolderCardContextMenu] = useState(null);


  const [folderSearchQuery, setFolderSearchQuery] = useState('');
  const [isCreateFolderModalOpen, setIsCreateFolderModalOpen] = useState(false);
  const [newFolderNameModalInput, setNewFolderNameModalInput] = useState('');

  const [colorPickerTarget, setColorPickerTarget] = useState('new');
  const [pickedColorHex, setPickedColorHex] = useState('#ff007f');
  const [newColorName, setNewColorName] = useState('');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newFolderSelect, setNewFolderSelect] = useState('Geral');
  const [isCreatingFolderInModal, setIsCreatingFolderInModal] = useState(false);
  const [newCustomFolderInput, setNewCustomFolderInput] = useState('');
  const [newMaxLevel, setNewMaxLevel] = useState(10);
  const [newColor, setNewColor] = useState('#3b82f6');

  const [editingSkill, setEditingSkill] = useState(null);
  // nível máximo: valor quando o campo ganhou o foco (para saber o que saiu)
  const maxLevelAtFocus = useRef(null);
  const commitMaxLevel = async (from, to) => {
    const before = Number(from) || 1;
    const after = Math.max(1, Math.min(500, Math.round(Number(to)) || 1));
    if (after < before) {
      const lost = levelsWithContent(editingSkill || {}, after, before);
      if (lost.length) {
        const ok = await ask({
          title: tx('Apagar os níveis {a} a {b}?', { a: after + 1, b: before }),
          message:
            lost.length === 1
              ? tx('O nível {n} tem metas, tarefas ou informações escritas. Elas serão apagadas.', { n: lost[0] })
              : tx('Os níveis {list} têm metas, tarefas ou informações escritas. Elas serão apagadas.', { list: lost.join(', ') }),
          yes: tx('Apagar'),
          danger: true
        });
        if (!ok) {
          setEditingSkill((prev) => (prev ? { ...prev, maxLevel: before } : prev));
          return;
        }
      }
    }
    setEditingSkill((prev) => (prev ? withMaxLevel({ ...prev, maxLevel: before }, after) : prev));
  };
  // 🎓 certificado: { skillId, fromEdit (editando na janela da habilidade), celebrate }
  const [certEditor, setCertEditor] = useState(null);
  // 🪞 Espelho: pontinho no botão enquanto a reflexão de hoje não foi feita
  const [espelhoPending, setEspelhoPending] = useState(() => !answeredToday());
  useEffect(() => {
    const on = () => setEspelhoPending(!answeredToday());
    window.addEventListener('orbe-espelho-changed', on);
    const t = setInterval(on, 60000); // virou o dia
    return () => {
      window.removeEventListener('orbe-espelho-changed', on);
      clearInterval(t);
    };
  }, []);
  // trocou de perfil: cada perfil tem as próprias reflexões
  useEffect(() => setEspelhoPending(!answeredToday()), [activeProfileId]);
  // Janela da habilidade: arrastável (posição e tamanho salvos) e com 2 tamanhos
  const skillWinRef = useRef(null);
  const isMobileUi = useIsMobile();
  const skillWin = useFloatingWindow('skill-edit-window', { disabled: isMobileUi, minW: 560, minH: 420 });
  const [skillFull, setSkillFull] = useState(() => {
    try {
      return localStorage.getItem('skill-edit-full') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('skill-edit-full', skillFull ? '1' : '0');
    } catch {
      /* só não lembra */
    }
  }, [skillFull]);
  const [showImportOptions, setShowImportOptions] = useState(false);
const [isWriteDataOpen, setIsWriteDataOpen] = useState(false);
const [writtenDataText, setWrittenDataText] = useState('');
const importDataFileRef = useRef(null);

const generateTextFromSkill = (skill) => {
  if (!skill) return '';
  let lines = [];
  const maxLvl = skill.maxLevel || 10;

  for (let i = 1; i <= maxLvl; i++) {
    const desc = skill.levelDescriptions?.[i];
    const info = skill.levelInfos?.[i];
    const tasks = skill.levelTasks?.[i] || [];

    if (desc || info || tasks.length > 0) {
      lines.push(`[Nível ${i}]`);
      if (desc) lines.push(`Meta: ${desc}`);
      if (info) lines.push(`Info: ${info}`);
      tasks.forEach((t) => {
        if (t.text) lines.push(`- ${t.text}`);
      });
      lines.push('');
    }
  }
  return lines.join('\n').trim();
};

const handleFileImport = (event) => {
  const file = event.target.files[0];
  if (!file || !editingSkill) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const content = e.target.result;
      processAndApplySkillData(content);
    } catch (err) {
      inform({ title: tx("Erro"), message: tx("Erro ao ler o arquivo importado.") });
    }
  };
  reader.readAsText(file);
};

const processAndApplySkillData = (textData) => {
  if (!textData.trim() || !editingSkill) return;

  let newDescriptions = { ...(editingSkill.levelDescriptions || {}) };
  let newInfos = { ...(editingSkill.levelInfos || {}) };
  let newTasks = { ...(editingSkill.levelTasks || {}) };
  let maxLvlFound = editingSkill.maxLevel || 1;

  let parsedDescriptions = {};
  let parsedInfos = {};
  let parsedTasks = {};

  try {
    const parsed = JSON.parse(textData);
    if (parsed.levelDescriptions) {
      parsedDescriptions = parsed.levelDescriptions;
      Object.keys(parsed.levelDescriptions).forEach((k) => {
        const num = parseInt(k, 10);
        if (num > maxLvlFound) maxLvlFound = num;
      });
    }
    if (parsed.levelInfos) {
      parsedInfos = parsed.levelInfos;
      Object.keys(parsed.levelInfos).forEach((k) => {
        const num = parseInt(k, 10);
        if (num > maxLvlFound) maxLvlFound = num;
      });
    }
    if (parsed.levelTasks) {
      Object.keys(parsed.levelTasks).forEach((k) => {
        const num = parseInt(k, 10);
        if (num > maxLvlFound) maxLvlFound = num;
        parsedTasks[num] = parsed.levelTasks[k].map((t) => ({
          text: typeof t === 'string' ? t : t.text || '',
          done: typeof t === 'object' && t.done !== undefined ? t.done : undefined
        }));
      });
    }
  } catch (e) {
    let currentLvl = null;
    const lines = textData.split('\n');

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      const lvlMatch = trimmed.match(/^(?:\[?\s*(?:nivel|nível|lvl)\s*(\d+)\s*\]?|(\d+)\s*:)/i);
      if (lvlMatch) {
        currentLvl = parseInt(lvlMatch[1] || lvlMatch[2], 10);
        if (currentLvl > maxLvlFound) maxLvlFound = currentLvl;
        if (!parsedTasks[currentLvl]) parsedTasks[currentLvl] = [];
        return;
      }

      if (currentLvl) {
        if (trimmed.toLowerCase().startsWith('meta:') || trimmed.toLowerCase().startsWith('desc:')) {
          parsedDescriptions[currentLvl] = trimmed.replace(/^(meta|desc|descrição|descricao):\s*/i, '');
        } else if (trimmed.toLowerCase().startsWith('info:') || trimmed.toLowerCase().startsWith('informação:') || trimmed.toLowerCase().startsWith('informacao:') || trimmed.toLowerCase().startsWith('detalhes:')) {
          parsedInfos[currentLvl] = trimmed.replace(/^(info|informação|informacao|detalhes):\s*/i, '');
        } else if (trimmed.startsWith('-') || trimmed.startsWith('*') || trimmed.startsWith('>')) {
          const taskText = trimmed.replace(/^[-*>]\s*/, '');
          if (!parsedTasks[currentLvl]) parsedTasks[currentLvl] = [];
          parsedTasks[currentLvl].push({
            text: taskText,
            done: undefined
          });
        }
      }
    });
  }

  Object.keys(parsedDescriptions).forEach((lvl) => {
    newDescriptions[lvl] = parsedDescriptions[lvl];
  });

  Object.keys(parsedInfos).forEach((lvl) => {
    newInfos[lvl] = parsedInfos[lvl];
  });

  Object.keys(parsedTasks).forEach((lvl) => {
    const existingList = editingSkill.levelTasks?.[lvl] || [];
    const incomingList = parsedTasks[lvl];

    const mergedList = incomingList.map((incTask, idx) => {
      const exactMatch = existingList.find(
        (ex) => ex.text && ex.text.trim().toLowerCase() === incTask.text.trim().toLowerCase()
      );
      const indexMatch = existingList[idx];

      let isDone = false;
      let id = `task_${Date.now()}_${Math.random().toString(36).substring(2, 7)}_${idx}`;

      if (incTask.done !== undefined) {
        isDone = Boolean(incTask.done);
      } else if (exactMatch) {
        isDone = Boolean(exactMatch.done);
        id = exactMatch.id || id;
      } else if (indexMatch) {
        isDone = Boolean(indexMatch.done);
        id = indexMatch.id || id;
      }

      return {
        id,
        text: incTask.text,
        done: isDone
      };
    });

    newTasks[lvl] = mergedList;
  });

  const updatedSkill = {
    ...editingSkill,
    maxLevel: maxLvlFound,
    levelDescriptions: newDescriptions,
    levelInfos: newInfos,
    levelTasks: newTasks
  };

  setEditingSkill(updatedSkill);
  updateSkill(updatedSkill.id, updatedSkill);
  if (playSound) playSound('train');
};

const handleSaveWrittenData = () => {
  processAndApplySkillData(writtenDataText);
  setIsWriteDataOpen(false);
};
const handleExportSkillData = () => {
  if (!editingSkill) return;
  const textContent = generateTextFromSkill(editingSkill);
  const fileName = `${(editingSkill.title || editingSkill.name || 'habilidade').replace(/\s+/g, '_')}_dados.txt`;
  saveTextFile(fileName, textContent, { mime: 'text/plain;charset=utf-8', question: tx('Onde salvar os dados da habilidade?') });
  if (playSound) playSound('click');
};
const handleSaveMiniEdit = (idx, oldText) => {
  const trimmed = tempMiniText.trim();
  if (trimmed && trimmed !== oldText.trim()) {
    if (playSound) playSound('train');
    if (updateMiniMissionText) {
      updateMiniMissionText(editingSkill.id, oldText, trimmed);
    }
    // o hábito ligado acompanha o texto novo da mini missão
    try {
      const og = normalizeOrganizer(readProfileValue(OG_KEY, activeProfileId, {}));
      const hid = habitOfMission(og, { skillId: editingSkill.id, text: oldText });
      if (hid) {
        linkMission(activeProfileId, { skillId: editingSkill.id, text: trimmed }, hid);
        linkMission(activeProfileId, { skillId: editingSkill.id, text: oldText }, null);
      }
    } catch {
      /* só não move a ligação */
    }
    setEditingSkill((prev) => {
      if (!prev || !prev.miniMissions) return prev;
      const updated = [...prev.miniMissions];
      updated[idx] = trimmed;
      return { ...prev, miniMissions: updated };
    });
  }
  setEditingMiniIdx(null);
  setTempMiniText('');
};

  const [shakingSkillId, setShakingSkillId] = useState(null);
  const [activeTasksSkill, setActiveTasksSkill] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [globalContextMenu, setGlobalContextMenu] = useState(null);


  const fileInputRef = useRef(null);
  const holdIntervalRef = useRef(null);
  const holdTimeoutRef = useRef(null);
  const touchTimerRef = useRef(null);

  const closeAllModals = () => {
    let closedSomething = false;

    if (
      isSearchOpen ||
      isHackModalOpen ||
      isMissionsModalOpen ||
      isMissionsHistoryModalOpen ||
      isDiamondHistoryOpen ||
      isMiniMissionsModalOpen ||
      isCategoryFilterModalOpen ||
      isCreateFolderModalOpen ||
      isXpHistoryModalOpen ||
      isMailModalOpen ||
      isProfileModalOpen ||
      isNewProfileModalOpen ||
      isNewProfileEmojiPickerOpen ||
      isEmojiPickerOpen ||
      isSettingsModalOpen ||
      isBoxColorModalOpen ||
      isSkillSettingsModalOpen ||
      isCommandsModalOpen ||
      isLevelInfoModalOpen ||
      isCustomColorModalOpen ||
      isThemeModalOpen ||
      activeTasksSkill ||
      isAddModalOpen ||
      editingSkill ||
      isLayoutEditorOpen ||
      contextMenu ||
      folderCardContextMenu ||
      globalContextMenu
    ) {
      closedSomething = true;
    }

    setIsSearchOpen(false);
    setIsHackModalOpen(false);
    setIsMissionsModalOpen(false);
    setIsMissionsHistoryModalOpen(false);
    setIsDiamondHistoryOpen(false);
    setIsEditMissionsModalOpen(false);
    setIsMiniMissionsModalOpen(false);
    setIsCategoryFilterModalOpen(false);
    setIsCreateFolderModalOpen(false);
    setIsXpHistoryModalOpen(false);
    setIsMailModalOpen(false);
    setIsProfileModalOpen(false);
    setIsNewProfileModalOpen(false);
    setIsNewProfileEmojiPickerOpen(false);
    setIsEmojiPickerOpen(false);
    setIsSettingsModalOpen(false);
    setIsBoxColorModalOpen(false);
    setIsSkillSettingsModalOpen(false);
    setIsCommandsModalOpen(false);
    setIsLevelInfoModalOpen(false);
    setIsCustomColorModalOpen(false);
    setIsThemeModalOpen(false);
    setActiveTasksSkill(null);
    setIsAddModalOpen(false);
    setEditingSkill(null);
    setIsLayoutEditorOpen(false);
    setContextMenu(null);
    setFolderCardContextMenu(null);
    setGlobalContextMenu(null);

    return closedSomething;
  };

  const handleCardTouchStart = (e, skill, isFolderCard = false) => {
    if (!e.touches || e.touches.length === 0) return;
    const touch = e.touches[0];
    const clientX = touch.clientX;
    const clientY = touch.clientY;

    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);

    touchTimerRef.current = setTimeout(() => {
      playSound('click');
      const pos = getClampedMenuPos(clientX, clientY, 220, 180);
      if (isFolderCard) {
        setFolderCardContextMenu({ x: pos.x, y: pos.y, skill });
      } else {
        setContextMenu({ x: pos.x, y: pos.y, skill, confirmDelete: false });
      }
    }, 500);
  };

  const handleCardTouchEndOrMove = () => {
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  };

  useEffect(() => {
    setTempNickname(nickname);
  }, [nickname]);

  useEffect(() => {
    // Mesmo "dia do jogo" usado pelas missões (horário local, vira às 04:00)
    const currentGameDay = getGameDayKey();
    const lastResetGameDay = localStorage.getItem('last_daily_missions_reset_day');

    if (!lastResetGameDay || lastResetGameDay < currentGameDay) {
      resetDailyMissionsHack();
      resetRefreshesCountHack();
      localStorage.setItem('last_daily_missions_reset_day', currentGameDay);
    }
  }, [resetDailyMissionsHack, resetRefreshesCountHack]);
  
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Criador de pixel art aberto: as teclas são dele (desfazer, ferramentas, Esc)
      if (document.querySelector('.px-window, .pwd-editor')) return;
      // As ferramentas (Perfil, Configurações, janelas) valem em todos os modos;
      // o resto dos atalhos é só do modo Habilidades
      const inSkills = isSkillsMode();
      const isCtrlOrCmd = e.ctrlKey || e.metaKey;
      const keyLower = e.key ? e.key.toLowerCase() : '';

      // Menu Hack: Ctrl+Shift+H em qualquer modo (de propósito, não aparece na lista de comandos)
      const isHackTrigger = isCtrlOrCmd && e.shiftKey && (e.code === 'KeyH' || keyLower === 'h');

      if (isHackTrigger) {
        e.preventDefault();
        e.stopPropagation();
        playSound('train');
        setIsHackModalOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        // Janelinha aberta (emoji, menu do Kanban, foto…): o Esc é só dela
        if (document.querySelector('.ch-backdrop, .nr-chart-dates, .nr-color-pop, .kb-pop, .iv-backdrop, .iv-menu, .kbt-backdrop, .nr-balloon-pop, .og-pop')) return;
        // Menus do botão direito fecham primeiro
        if (document.querySelector('.app-screen .custom-context-menu')) {
          e.preventDefault();
          playSound('click');
          setContextMenu(null);
          setFolderCardContextMenu(null);
          setGlobalContextMenu(null);
          return;
        }
        // escrevendo num campo (nota, cartão, célula…): o Esc é do campo
        const typingEl = document.activeElement;
        if (typingEl && !typingEl.classList.contains('pl-ghost') && (typingEl.tagName === 'INPUT' || typingEl.tagName === 'TEXTAREA' || typingEl.isContentEditable)) return;
        // Depois, só a janela de cima (igual a clicar no ✕ dela), uma por vez
        if (closeTopmostWindow()) {
          e.preventDefault();
          e.stopImmediatePropagation(); // as janelas de trás não fecham junto
          playSound('click');
          return;
        }
        // Na Árvore e nos Neurônios o Esc fica para as janelas deles
        if (!inSkills) return;
        // Kanban aberto (ou o Esc já foi usado por outra janela): não abre as Configurações
        if (e.defaultPrevented || document.querySelector('.kb-root, .pl-root')) return;
        e.preventDefault();
        playSound('click');
        setIsSettingsModalOpen(true);
        return;
      }

      const activeElem = document.activeElement;
      const isEditingText =
        activeElem &&
        (activeElem.tagName === 'INPUT' ||
          activeElem.tagName === 'TEXTAREA' ||
          activeElem.isContentEditable);

      // Desfazer/refazer global vale em qualquer modo (Neurônios, Santuário, Habilidades).
      // No editor de notas/neurônios também: o desfazer do navegador não enxerga
      // colar, ligações, mover imagem, pastas... o global pega tudo.
      const inNotesEditor = Boolean(activeElem && activeElem.closest && activeElem.closest('.nr-text'));
      // Editor de imagem (e outros com desfazer próprio) aberto: o Ctrl+Z é DELE.
      // Antes o desfazer geral também rodava e tirava a imagem da nota.
      const ownUndo = document.querySelector('.is-backdrop, .px-head');
      if (isCtrlOrCmd && ownUndo && !e.altKey && (keyLower === 'z' || keyLower === 'y')) return;
      // Planilha na frente: o desfazer é o dela
      if (isCtrlOrCmd && !e.altKey && (keyLower === 'z' || keyLower === 'y') && !isEditingText) {
        const top = topmostWindow();
        // Árvore/Santuário sem janela por cima: quem desfaz é o histórico da própria Árvore
        if (!top && getMode() === 'arvore') return;
        if (top && (top.kind === '.pl-root' || (top.kind === '.og-root' && top.el.querySelector('.pl-embed')))) {
          e.preventDefault();
          e.stopPropagation();
          window.dispatchEvent(new CustomEvent(keyLower === 'y' || e.shiftKey ? 'pl-redo' : 'pl-undo'));
          return;
        }
      }
      if (isCtrlOrCmd && (!isEditingText || inNotesEditor) && !e.altKey && (keyLower === 'z' || keyLower === 'y')) {
        e.preventDefault();
        e.stopPropagation();
        // Editar habilidade aberto: primeiro desfaz/refaz a ordem dos níveis
        if (levelUndoRedo(!(keyLower === 'z' && !e.shiftKey))) {
          playSound('click');
          return;
        }
        // grava já o que estava esperando, para o desfazer pegar a última mudança
        window.dispatchEvent(new Event('orbe-flush-saves'));
        if (keyLower === 'z' && !e.shiftKey) {
          if (globalUndo()) playSound('click');
        } else if (globalRedo()) playSound('click');
        return;
      }

      // K: Kanban (quadros com as notas), em qualquer modo
      if (keyLower === 'k' && !isCtrlOrCmd && !e.altKey && !e.shiftKey && !isEditingText) {
        e.preventDefault();
        playSound('click');
        toggleKanban();
        return;
      }

      // Q: Quadro Digital, em qualquer modo
      if (keyLower === 'q' && !isCtrlOrCmd && !e.altKey && !e.shiftKey && !isEditingText) {
        e.preventDefault();
        playSound('click');
        toggleQuadro();
        return;
      }

      // O: Organizador (semana, mês, rotina, dinheiro e planilhas), em qualquer modo
      if (keyLower === 'o' && !isCtrlOrCmd && !e.altKey && !e.shiftKey && !isEditingText) {
        e.preventDefault();
        playSound('click');
        toggleOrganizador();
        return;
      }
      // H: Hábitos · P: Espelho (a pergunta do dia) · B: Biblioteca (livros e citações)
      if ((keyLower === 'h' || keyLower === 'p' || keyLower === 'b') && !isCtrlOrCmd && !e.altKey && !e.shiftKey && !isEditingText) {
        e.preventDefault();
        playSound('click');
        if (keyLower === 'h') toggleHabits();
        else if (keyLower === 'b') setEstudosOpen((v) => !v);
        else setEspelhoOpen((v) => !v);
        return;
      }

      // A: Perfil, em qualquer modo (menos no Santuário, onde A/D andam com o personagem)
      if (keyLower === 'a' && !isCtrlOrCmd && !e.altKey && !e.shiftKey && !isEditingText && getMode() !== 'arvore') {
        e.preventDefault();
        playSound('click');
        setIsProfileModalOpen((prev) => !prev);
        return;
      }

      // E: editor de notas (✒️), em qualquer modo
      // N (ou E): editor de notas em qualquer modo · Shift+N cria neurônio (nos Neurônios)
      if ((keyLower === 'e' || (keyLower === 'n' && !e.shiftKey)) && !isCtrlOrCmd && !e.altKey && !isEditingText) {
        e.preventDefault();
        playSound('click');
        toggleNotesPanel();
        return;
      }

      // L no Santuário: janela de Layout (nas Habilidades é o Organizar)
      if (keyLower === 'l' && !inSkills && !isCtrlOrCmd && !e.altKey && !isEditingText && (getMode() === 'arvore' || getMode() === 'neuronios')) {
        e.preventDefault();
        if (getMode() === 'arvore') playSound('click');
        window.dispatchEvent(new Event(getMode() === 'arvore' ? 'orbe-sanctuary-layout' : 'orbe-neuron-map'));
        return;
      }

      // Fora das Habilidades, só M (Missões) e C (Tema) são atalhos daqui
      if (!inSkills && !(['m', 'c'].includes(keyLower) && !isCtrlOrCmd && !e.altKey && !isEditingText)) return;

      if (isCtrlOrCmd && e.code === 'Space') {
        e.preventDefault();
        playSound('click');
        setIsAddModalOpen(true);
        return;
      }

      if (e.code === 'Space' && !isEditingText && !isSearchOpen) {
        e.preventDefault();
        playSound('click');
        setIsSearchOpen(true);
        return;
      }

      if (isEditingText) return;

      if (isCtrlOrCmd) {
        // Desfazer/refazer global: vale para qualquer ação do programa
        if (keyLower === 'z' && !e.shiftKey) {
          e.preventDefault();
          if (globalUndo()) playSound('click');
        } else if (keyLower === 'y' || (keyLower === 'z' && e.shiftKey)) {
          e.preventDefault();
          if (globalRedo()) playSound('click');
        }
        return;
      }

      if (keyLower === 'c') {
        e.preventDefault();
        playSound('click');
        setIsThemeModalOpen((prev) => !prev);
      } else if (keyLower === 'g') {
        e.preventDefault();
        playSound('click');
        setIsCategoryFilterModalOpen((prev) => !prev);
      } else if (keyLower === 'm') {
        e.preventDefault();
        playSound('click');
        setIsMissionsModalOpen((prev) => !prev);
      } else if (keyLower === 'l') {
        // Editor de layout (ordem das habilidades): antes era o E
        e.preventDefault();
        playSound('click');
        setIsLayoutEditorOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isSearchOpen]);

  useEffect(() => {
    const handleClickOutside = () => {
      setContextMenu(null);
      setFolderCardContextMenu(null);
      setGlobalContextMenu(null);
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // Padrão: paleta neutra (o catálogo de temas é só do Gameficado)
  const activeThemePreset = uiTheme.style === 'padrao' ? makePadraoTheme(getPadraoAccent(uiTheme.accent)) : getThemeById(currentTheme, customThemes);

  // ⏰ lembretes dos hábitos (Organizador → Hábitos)
  useHabitReminders(activeProfileId, playSound);
  // ⏱️ Rotinas: timer que liga e desliga no horário + 🧠 Chefe Cérebro
  useRotinasEngine(activeProfileId, playSound);
  const rotinasOpen = useRotinasOpen();
  // itens das rotinas: abrem Tarefas (na lista certa) e Flashcards
  const taskStateRef = useRef(null);
  const flashRef = useRef(null);
  taskStateRef.current = taskState;
  const pomoRef = useRef(null);
  pomoRef.current = pomodoro;
  flashRef.current = flashcards;
  useEffect(() => {
    const onTasks = (e) => {
      const ts = taskStateRef.current;
      if (!ts) return;
      const d = (e && e.detail) || {};
      if (d.taskId) {
        const l = (ts.taskLists || []).find((x) => (x.tasks || []).some((t) => t.id === d.taskId));
        if (l && ts.goToTask) {
          ts.goToTask({ listId: l.id, taskId: d.taskId });
          return;
        }
      }
      if (d.listId && ts.setActiveListId) ts.setActiveListId(d.listId);
      ts.setIsOpen(true);
    };
    const onFlash = () => flashRef.current && flashRef.current.setIsOpen(true);
    // habilidade ligada a uma rotina: abre a janela dela (igual ao "Abrir" das habilidades)
    const onSkill = (e) => {
      const id = e && e.detail && e.detail.id;
      const sk = (skillsRef.current || []).find((x) => x.id === id);
      if (sk) setEditingSkill({ ...sk });
    };
    window.addEventListener('orbe-open-skill', onSkill);
    // ⏱️ atividade de rotina com Pomodoro: "você tem X para finalizar" — um timer na tela
    // (o mesmo timer da atividade é retomado, não cria outro)
    const onRtTimer = (e) => {
      const p = pomoRef.current;
      const d = (e && e.detail) || {};
      if (!p || !d.key) return;
      const secs = Math.max(60, Math.round(d.seconds || 1500));
      const ex = (p.extraTimers || []).find((t) => t.rotinaKey === d.key);
      if (ex) {
        // parado, ou rodando com outro tempo (a pessoa trocou os minutos): começa com o tempo novo
        if (ex.endAt == null || ex.initialTotalSeconds !== secs) {
          p.updateExtraPomodoro(ex.id, { title: d.title, soundOption: routineAlarm() || p.soundOption, totalSeconds: secs, initialTotalSeconds: secs, isAlarmRinging: false, endAt: null });
          p.startExtra(ex.id);
        }
        if (!ex.onScreen) p.setExtraOnScreen(ex.id, true);
        return;
      }
      p.addExtraPomodoro({ title: d.title, emoji: d.emoji, seconds: secs, sound: routineAlarm() || undefined, start: true, onScreen: true, meta: { rotinaKey: d.key } });
    };
    window.addEventListener('orbe-rotina-timer', onRtTimer);
    // Pomodoro ligado a uma rotina: só abre (o P liga/desliga)
    const onShowPomo = (e) => {
      const p = pomoRef.current;
      if (!p) return;
      if (e && e.detail && e.detail.tab) p.setModalTab(e.detail.tab); // direto na aba Rotina
      p.setIsOpen(true);
    };
    window.addEventListener('orbe-show-pomodoro', onShowPomo);
    window.addEventListener('orbe-open-tasks', onTasks);
    window.addEventListener('orbe-open-flash', onFlash);
    return () => {
      window.removeEventListener('orbe-open-tasks', onTasks);
      window.removeEventListener('orbe-open-flash', onFlash);
      window.removeEventListener('orbe-open-skill', onSkill);
      window.removeEventListener('orbe-show-pomodoro', onShowPomo);
      window.removeEventListener('orbe-rotina-timer', onRtTimer);
    };
  }, []);
  // 🍅 Pomodoro terminou (o alarme começou a tocar): hábitos ligados ao Pomodoro
  const pomoRingRef = useRef(false);
  useEffect(() => {
    if (pomodoro.isAlarmRinging && !pomoRingRef.current) triggerHabits(activeProfileId, 'pomodoro', { label: tx('🍅 Pomodoro') });
    pomoRingRef.current = pomodoro.isAlarmRinging;
  }, [pomodoro.isAlarmRinging, activeProfileId]);
  // Ponte para o Organizador (O): missões, tarefas e habilidades ao vivo
  useEffect(() => {
    const appData = { missions: dailyMissions || [], taskLists: taskState.taskLists || [], decks: (flashcards.decks || []).map((d) => ({ id: d.id, name: d.name, emoji: d.emoji })), skills: (skills || []).map((sk) => ({ id: sk.id, title: sk.title || sk.name, category: sk.category, color: sk.color })) };
    publishAppData(appData);
    // 🪟 as janelas soltas (Organizador, Tarefas…) recebem os mesmos dados
    shareAppData(appData);
  }, [dailyMissions, taskState.taskLists, skills, flashcards.decks]);
  // 🪟 o que as janelas soltas pedem para esta fazer (XP, diamantes, abrir missões…)
  const dockCallsRef = useRef({});
  dockCallsRef.current = {
    bridge: (name, ...args) => bridgeActions[name] && bridgeActions[name](...args),
    taskXp: (xp, title, _list, ids) => {
      grantBonusXp(xp, `✅ Tarefa: ${title}`, 'Tarefas');
      triggerHabits(activeProfileId, 'task', { ...ids, label: `✅ ${title}` });
      rewardTask(title);
    },
    listComplete: (listTitle) => {
      grantTaskDiamond(listTitle);
      rewardList(listTitle);
      sfx.play('grow');
    },
    flashReward: (xp, deckName, skill) => {
      grantBonusXp(xp, `🎴 Flashcards: ${deckName}`, (skill && skill.category) || 'Flashcards');
      rewardFlashcards(deckName);
    },
    flashStudied: (deckName, deckIds) => triggerHabits(activeProfileId, 'flashcards', { deckIds, label: `🎴 ${deckName}` }),
    // N e P dentro de uma janela solta (Quadro…): abrem aqui, e esta janela vem para frente
    openNotes: () => {
      setNotesPanelOpen(true);
      focusMainWindow();
    },
    openPomodoro: () => {
      pomodoro.setIsOpen(true);
      focusMainWindow();
    },
    // item de uma rotina aberto na janela solta das Rotinas: abre aqui
    openRotinaItem: (item) => {
      if (openRotinaItem(item)) focusMainWindow();
    },
    // "Chamar o Chefe" na janela solta das Rotinas: ele aparece aqui
    // timer de atividade pedido na janela solta das Rotinas
    rotinaTimer: (detail) => {
      window.dispatchEvent(new CustomEvent('orbe-rotina-timer', { detail }));
      focusMainWindow();
    },
    summonChefe: () => {
      summonChefe(activeProfileId);
      focusMainWindow();
    }
  };
  useEffect(() => {
    ['bridge', 'taskXp', 'listComplete', 'flashReward', 'flashStudied', 'openNotes', 'openPomodoro', 'openRotinaItem', 'summonChefe', 'rotinaTimer'].forEach((n) => registerDockCall(n, (...a) => dockCallsRef.current[n](...a)));
  }, []);
  // 🪟 Tarefas e Flashcards soltos no desktop: a janela de dentro não abre; vai para a solta
  const tasksDocked = useDocked('tasks');
  const flashDocked = useDocked('flash');
  onDock('tasks', { out: () => taskState.setIsOpen(false), back: () => taskState.setIsOpen(true) });
  onDock('flash', { out: () => flashcards.setIsOpen(false), back: () => flashcards.setIsOpen(true) });
  const rotinasDocked = useDocked('rotinas');
  onDock('rotinas', { out: () => setRotinasOpen(false), back: () => setRotinasOpen(true) });
  useEffect(() => {
    if (tasksDocked && taskState.isOpen) {
      taskState.setIsOpen(false);
      focusDock('tasks');
    }
  }, [tasksDocked, taskState.isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (flashDocked && flashcards.isOpen) {
      flashcards.setIsOpen(false);
      focusDock('flash');
    }
  }, [flashDocked, flashcards.isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setBridgeActions({
      toggleTask: (taskId, listId) => taskState.toggleTask(taskId, listId),
      addTask: (title, extra, listId) => taskState.addTask(title, extra, listId),
      goToTask: (ref) => taskState.goToTask(ref),
      completeMission: (id) => completeMission(id),
      openMissions: () => setIsMissionsModalOpen(true),
      grantXp: (xp, title, category) => grantBonusXp(xp, title, category),
      grantDiamonds: (n, label) => grantHabitDiamonds(n, label),
      takeDiamonds: (n, label) => penalizeDiamonds(n, label),
      getSkills: () => (skills || []).map((sk) => ({ id: sk.id, title: sk.title || sk.name, category: sk.category })),
      openOrganizer: (tab) => {
        try {
          if (tab) localStorage.setItem('og-tab', tab);
        } catch {
          /* ok */
        }
        // a janela de Missões fica por cima de tudo: fecha ela para o Organizador aparecer
        setIsMissionsModalOpen(false);
        window.dispatchEvent(new CustomEvent('og-set-tab', { detail: tab }));
        setOrganizadorOpen(true);
        raiseWindow('.og-root');
      },
      playSound: (t) => playSound(t),
      focusPomodoro: (min) => {
        if (pomodoro.isActive) {
          pomodoro.setIsOpen(true);
          return false;
        }
        pomodoro.updateCustomTime(Math.max(1, Math.round(min)), 0);
        setTimeout(() => {
          const b = pomodoroStartRef.current;
          if (b) b();
        }, 60);
        return true;
      }
    });
  });
  // 📖 Subtarefas de habilidade ligadas a livros: concluídas só pela condição do livro
  // (ler X páginas ou terminar). Muda a Biblioteca ou as habilidades → confere.
  const [estudosVer, setEstudosVer] = useState(0);
  useEffect(() => {
    const f = () => setEstudosVer((v) => v + 1);
    window.addEventListener('orbe-estudos-changed', f);
    return () => window.removeEventListener('orbe-estudos-changed', f);
  }, []);
  useEffect(() => {
    const books = readEstudos().books;
    const changes = {};
    (skills || []).forEach((sk) => {
      let touched = false;
      const lt = { ...(sk.levelTasks || {}) };
      Object.keys(lt).forEach((l) => {
        lt[l] = (lt[l] || []).map((t) => {
          if (!t || !t.book) return t;
          const done = bookTaskProgress(t.book, books).done;
          if (done === Boolean(t.done)) return t;
          touched = true;
          return { ...t, done };
        });
      });
      if (touched) changes[sk.id] = { ...sk, levelTasks: lt };
    });
    if (Object.keys(changes).length) updateSkills(changes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skills, estudosVer, activeProfileId]);
  const pomodoroStartRef = useRef(null);
  pomodoroStartRef.current = pomodoro.startTimer;

  // Ações que o menu do botão direito (em qualquer lugar) pode chamar
  useEffect(() => {
    registerAppActions({
      tasks: () => taskState.toggleModal(),
      flashcards: () => flashcards.toggleModal(),
      pomodoro: () => pomodoro.toggleModal(),
      theme: () => setIsThemeModalOpen(true),
      settings: () => setIsSettingsModalOpen(true),
      commands: () => setIsCommandsModalOpen(true),
      addSkill: () => setIsAddModalOpen(true),
      organize: () => setIsLayoutEditorOpen(true),
      folders: () => setIsCategoryFilterModalOpen(true),
      missions: () => setIsMissionsModalOpen(true),
      search: () => setIsSearchOpen(true),
      profile: () => setIsProfileModalOpen(true)
    });
  });

  // Cores do tema Gameficado ficam no <html> para a Árvore, os Neurônios e as
  // janelas padrão usarem o mesmo tema nos três modos
  useEffect(() => {
    const html = document.documentElement.style;
    html.setProperty('--g-bg', activeThemePreset.bg);
    html.setProperty('--g-modal', activeThemePreset.modalBg);
    html.setProperty('--g-border', activeThemePreset.border);
    html.setProperty('--g-accent', activeThemePreset.color);
    // cor crua do tema também no <html>: o Nanquim Clássico pinta a tinta dos 3 modos com ela
    html.setProperty('--theme-accent-src', activeThemePreset.color);
    html.setProperty('--g-box', activeThemePreset.boxBg || activeThemePreset.modalBg);
    html.setProperty('--g-on-accent', onAccentColor(activeThemePreset.color));
    // 🌅 design do programa inteiro (qualquer tema): contorno grosso e sombra dura (shared/brutal.css).
    // Cada tema só dá as cores; o Retrowave usa o trio rosa/roxo/ciano dele
    document.documentElement.setAttribute('data-ui-brutal', 'true');
    document.documentElement.setAttribute('data-ui-trio', activeThemePreset.brutal ? 'retro' : 'tema');
    // Modo claro: o tema ganha a versão clara (papel com o tom do tema, destaque mais escuro)
    if (!uiTheme.dark) {
      const vars = lightVars(activeThemePreset);
      Object.entries(vars).forEach(([k, v]) => html.setProperty(k, v));
      html.setProperty('--theme-accent', accentLight(activeThemePreset));
      html.setProperty('--g-on-accent', onAccentColor(accentLight(activeThemePreset)));
    } else if (activeThemePreset.padrao) {
      // Padrão no noturno: as mesmas traduções de cor do claro, em tons de grafite
      Object.entries(darkNeutralVars(activeThemePreset)).forEach(([k, v]) => html.setProperty(k, v));
      html.setProperty('--theme-accent', activeThemePreset.color);
    } else {
      html.removeProperty('--theme-accent');
    }
  }, [activeThemePreset, uiTheme.dark]);
  const activeDeckColors = getActiveDeckColors();

  const pendingMissionsCount = dailyMissions ? dailyMissions.filter((m) => !m.completed).length : 0;

  const getCardStyle = (isMax, skillColor) => {
    const styleObj = {
      '--skill-accent': isMax ? '#eab308' : skillColor,
      cursor: 'pointer'
    };
    if (boxColorType === 'theme') {
      styleObj.backgroundColor = activeThemePreset.boxBg;
      styleObj.borderColor = activeThemePreset.border;
    }
    return styleObj;
  };

  const stopHold = () => {
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
  };

  const lastHoldTouchRef = useRef(0);
  const startHoldAction = (actionFn) => {
    // No celular o toque dispara "touchstart" e depois um "mousedown" de imitação:
    // sem isso cada toque no − / + contava duas vezes.
    const ev = typeof window !== 'undefined' ? window.event : null;
    if (ev && ev.type === 'touchstart') lastHoldTouchRef.current = Date.now();
    else if (ev && ev.type === 'mousedown' && Date.now() - lastHoldTouchRef.current < 900) return;
    stopHold();
    actionFn();

    holdTimeoutRef.current = setTimeout(() => {
      holdIntervalRef.current = setInterval(() => {
        actionFn();
      }, 60);
    }, 250);
  };

  const handleOpenNewProfileModal = () => {
    playSound('click');
    setNewProfileName('');
    setNewProfileAvatar('🛡');
    setIsNewProfileModalOpen(true);
  };

  const handleCreateNewProfile = (e) => {
    if (e) e.preventDefault();
    if (!newProfileName.trim()) return;
    playSound('train');
    createProfile(newProfileName.trim(), newProfileAvatar);
    setIsNewProfileModalOpen(false);
    setIsProfileModalOpen(false);
  };

  const handleSendTransfer = (sourceId, targetId, mode) => {
    if (!sourceId || !targetId || sourceId === targetId) return;

    playSound('train');
    const success = sendTransferRequest(sourceId, targetId, mode);

    if (success) {
      const targetProf = profiles.find((p) => p.id === targetId);
      setTransferNoticeMessage(tx('Carta enviada com sucesso para "{name}"! Aguardando aceite.', { name: targetProf ? targetProf.name : tx('Perfil') }));
      setTransferStep('sent_success');
    } else {
      setTransferNoticeMessage(tx('Não foi possível enviar. Verifique se o perfil de origem possui XP.'));
    }
  };

  const handleSaveNickname = () => {
    playSound('click');
    if (tempNickname.trim()) {
      setNickname(tempNickname.trim());
    } else {
      setTempNickname(nickname);
    }
    setIsEditingNickname(false);
  };

  // 💭 o que o herói "pensa alto" no balão (muda com o seu dia)
  const heroThoughts = (() => {
    const h = new Date().getHours();
    const greet = h < 5 ? tx('Boa madrugada') : h < 12 ? tx('Bom dia') : h < 18 ? tx('Boa tarde') : tx('Boa noite');
    const list = [`${greet}!`];
    // (frases automáticas: saudação, missões e 💎; as suas vêm depois)
    const total = (dailyMissions || []).length;
    const pend = (dailyMissions || []).filter((m) => !m.completed).length;
    if (total) list.push(pend === 0 ? tx('Missões do dia feitas! 🏆') : pend === 1 ? tx('Falta 1 missão hoje 📜') : tx('Faltam {n} missões hoje 📜', { n: pend }));
    if (diamonds > 0) list.push(tx('{n} 💎 guardados', { n: diamonds }));
    const cfg = moodPhrases || {};
    // frase: texto ou { text, icon } (emoji/imagem só dessa frase)
    const custom = (Array.isArray(cfg.custom) ? cfg.custom : [])
      .map((t) => (t && typeof t === 'object' ? { text: String(t.text || '').trim(), icon: t.icon || null } : String(t || '').trim()))
      .filter((t) => (typeof t === 'string' ? t : t.text));
    return [...(cfg.auto === false ? [] : list), ...custom];
  })();

  const handleEmojiClick = (emojiData) => {
    playSound('click');
    setAvatar(emojiData.emoji);
    setIsEmojiPickerOpen(false);
  };

  // 📦 Botão direito num módulo → "Mover para outra habilidade": leva as metas,
  // tarefas e o nível dele (e os decks de flashcards ligados a ele)
  const moveModuleToSkill = async (tab) => {
    if (!editingSkill) return;
    const others = skills.filter((s) => s.id !== editingSkill.id);
    if (!others.length) {
      await inform({ title: tx('Nenhuma outra habilidade'), message: tx('Crie outra habilidade para poder mover este módulo para ela.') });
      return;
    }
    const targetId = await choose({
      title: tx('Mover “{name}” para qual habilidade?', { name: tab.name }),
      message: tx('As metas, as tarefas e o nível do módulo vão junto. Os decks de flashcards dele também.'),
      options: others.map((s) => ({ value: s.id, label: s.title || s.name, hint: `${s.folder || tx('Geral')} · ${(s.modules || []).length + 1} ${tx('módulo(s)')}` }))
    });
    if (!targetId) return;
    const target = skills.find((s) => s.id === targetId);
    if (!target) return;
    // guarda o que está aberto; se for o próprio módulo, volta para o "Geral"
    const active = editingSkill.activeModuleId || 'default';
    const base = openModule(editingSkill, active === tab.id ? 'default' : active);
    const mod = (base.modules || []).find((m) => m.id === tab.id);
    if (!mod) return;
    const nextSrc = {
      ...base,
      modules: (base.modules || []).filter((m) => m.id !== tab.id),
      moduleOrder: Array.isArray(base.moduleOrder) ? base.moduleOrder.filter((id) => id !== tab.id) : base.moduleOrder
    };
    const nextTarget = { ...target, modules: [...(target.modules || []), mod] };
    updateSkills({ [nextSrc.id]: nextSrc, [nextTarget.id]: nextTarget });
    setEditingSkill(nextSrc);
    // decks de flashcards criados a partir deste módulo passam para a outra habilidade
    try {
      const fkey = `rpg_flashcards_v1__${activeProfileId}`;
      const fc = JSON.parse(localStorage.getItem(fkey) || 'null');
      if (fc && Array.isArray(fc.decks) && fc.decks.some((d) => d.skillId === editingSkill.id && d.moduleId === tab.id)) {
        fc.decks = fc.decks.map((d) => (d.skillId === editingSkill.id && d.moduleId === tab.id ? { ...d, skillId: targetId } : d));
        localStorage.setItem(fkey, JSON.stringify(fc));
        window.dispatchEvent(new CustomEvent('rpg-undo-restore', { detail: { keys: [fkey] } }));
      }
    } catch {
      /* os decks ficam onde estavam */
    }
    playSound('train');
    await inform({ title: tx('Módulo movido'), message: tx('“{name}” agora está em “{skill}”.', { name: tab.name, skill: target.title || target.name }) });
  };

  // 🎓 Chegou no nível máximo com "emitir sozinho" ligado: emite e comemora
  useEffect(() => {
    const ready = skills.find((s) => s.certificate && s.certificate.enabled && s.certificate.auto && !s.certificate.issuedAt && (Number(s.level) || 0) >= (Number(s.maxLevel) || 10));
    if (!ready) return;
    updateSkill(ready.id, issueCert(ready));
    window.dispatchEvent(new Event('orbe-cert-changed'));
    setTimeout(() => {
      playSound('levelup');
      confetti({ particleCount: 160, spread: 100, origin: { y: 0.5 } });
      setCertEditor({ skillId: ready.id, celebrate: true });
    }, 650);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skills]);
  // aba 🎓 Certificados (Conquistas) pede para abrir um certificado
  useEffect(() => {
    const on = (e) => e.detail && e.detail.skillId && setCertEditor({ skillId: e.detail.skillId });
    window.addEventListener('orbe-open-certificate', on);
    return () => window.removeEventListener('orbe-open-certificate', on);
  }, []);

  const handleTrainClick = (skill, isBlockedByChecklist) => {
    if (isBlockedByChecklist) {
      playSound('error');
      setShakingSkillId(skill.id);
      setTimeout(() => setShakingSkillId(null), 500);
      return;
    }

    playSound('train');
    const isMaxedNow = trainSkill(skill.id);
    if (isMaxedNow) {
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 }
      });
    }
  };

  const handleOpenAddModalForFolder = (folderName) => {
    playSound('click');
    setNewTitle('');
    setNewCategory('');
    setNewFolderSelect(folderName || 'Geral');
    setIsCreatingFolderInModal(false);
    setNewCustomFolderInput('');
    setNewMaxLevel(10);
    setNewColor(activeDeckColors[0]?.hex || '#3b82f6');
    setIsAddModalOpen(true);
  };

  const handleCreateSkill = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    playSound('click');

    let targetFolder = newFolderSelect;
    if (isCreatingFolderInModal && newCustomFolderInput.trim()) {
      targetFolder = newCustomFolderInput.trim();
      addFolder(targetFolder);
    }

    addSkill(newTitle, newCategory, newMaxLevel, newColor, targetFolder || 'Geral');

    setNewTitle('');
    setNewCategory('');
    setNewFolderSelect('Geral');
    setIsCreatingFolderInModal(false);
    setNewCustomFolderInput('');
    setNewMaxLevel(10);
    setNewColor(activeDeckColors[0]?.hex || '#3b82f6');
    setIsAddModalOpen(false);
  };

const handleSaveEdit = (e) => {
  if (e) e.preventDefault();
  if (!editingSkill) return;
  playSound('click');

  // níveis acima do máximo (apagados) não ficam guardados
  const pruned = pruneLevelsAbove(editingSkill, editingSkill.maxLevel || 1);
  editingSkill.levelDescriptions = pruned.levelDescriptions;
  editingSkill.levelTasks = pruned.levelTasks;
  editingSkill.levelInfos = pruned.levelInfos;

  let currentActiveId = editingSkill.activeModuleId || 'default';
  let updatedModules = [...(editingSkill.modules || [])];

  // Preserva o nível, metas e tarefas do módulo aberto no momento de salvar
  if (currentActiveId !== 'default') {
    updatedModules = updatedModules.map((mod) => {
      if (mod.id === currentActiveId) {
        return {
          ...mod,
          level: editingSkill.level,
          maxLevel: editingSkill.maxLevel,
          levelDescriptions: editingSkill.levelDescriptions,
          levelTasks: editingSkill.levelTasks,
          levelInfos: editingSkill.levelInfos
        };
      }
      return mod;
    });
  } else {
    editingSkill.defaultLevel = editingSkill.level;
    editingSkill.defaultMaxLevel = editingSkill.maxLevel;
    editingSkill.defaultLevelDescriptions = editingSkill.levelDescriptions;
    editingSkill.defaultLevelTasks = editingSkill.levelTasks;
    editingSkill.defaultLevelInfos = editingSkill.levelInfos;
  }

  const updatedSkill = {
    ...editingSkill,
    modules: updatedModules
  };

  updateSkill(updatedSkill.id, updatedSkill);
  setEditingSkill(null);
};

  const handleLinkNewSkillInSameCategory = () => {
    if (!editingSkill) return;
    playSound('click');
    updateSkill(editingSkill.id, editingSkill);

    const currentCat = editingSkill.category || 'Geral';
    const currentColor = editingSkill.color || '#3b82f6';
    const currentFolder = editingSkill.folder || 'Geral';

    setEditingSkill(null);

    setNewTitle('');
    setNewCategory(currentCat);
    setNewFolderSelect(currentFolder);
    setIsCreatingFolderInModal(false);
    setNewColor(currentColor);
    setNewMaxLevel(10);

    setIsAddModalOpen(true);
  };

  // Ctrl+Z / Ctrl+Y da reordenação: a janela só grava ao Salvar, então o
  // desfazer global não enxerga; guardamos aqui o "antes" de cada troca
  const LEVEL_FIELDS = ['levelDescriptions', 'levelTasks', 'levelInfos'];
  const editingSkillRef = useRef(null);
  editingSkillRef.current = editingSkill;
  const levelHistoryRef = useRef({ id: null, past: [], future: [] });
  const levelSnap = (sk) => Object.fromEntries(LEVEL_FIELDS.map((f) => [f, sk ? sk[f] : undefined]));
  const levelHistory = () => {
    const h = levelHistoryRef.current;
    const id = editingSkillRef.current ? editingSkillRef.current.id : null;
    if (h.id !== id) levelHistoryRef.current = { id, past: [], future: [] };
    return levelHistoryRef.current;
  };
  // devolve true se desfez/refez algo da reordenação
  const levelUndoRedo = (redo) => {
    const cur = editingSkillRef.current;
    if (!cur) return false;
    const h = levelHistory();
    const from = redo ? h.future : h.past;
    const to = redo ? h.past : h.future;
    if (!from.length) return false;
    const snap = from.pop();
    to.push(levelSnap(cur));
    setEditingSkill((prev) => (prev ? { ...prev, ...snap } : prev));
    return true;
  };

  // Segurar meio segundo e arrastar um nível: ele vai para a posição do outro e
  // meta, sub-tarefas e descritivo andam juntos (os números se ajustam)
  const moveLevel = (from, to) => {
    const a = Number(from);
    const b = Number(to);
    if (!a || !b || a === b) return;
    playSound('click');
    const h = levelHistory();
    h.past.push(levelSnap(editingSkillRef.current));
    if (h.past.length > 50) h.past.shift();
    h.future = [];
    setEditingSkill((prev) => {
      if (!prev) return prev;
      const max = prev.maxLevel || 10;
      const order = Array.from({ length: max }, (_, i) => i + 1);
      const [moved] = order.splice(a - 1, 1);
      order.splice(b - 1, 0, moved);
      const remap = (obj) => {
        const src = obj || {};
        const out = {};
        Object.keys(src).forEach((k) => {
          const n = Number(k);
          if (!(n >= 1 && n <= max)) out[k] = src[k];
        });
        order.forEach((oldLvl, i) => {
          if (src[oldLvl] !== undefined) out[i + 1] = src[oldLvl];
        });
        return out;
      };
      return {
        ...prev,
        levelDescriptions: remap(prev.levelDescriptions),
        levelTasks: remap(prev.levelTasks),
        levelInfos: remap(prev.levelInfos)
      };
    });
  };

  const handleLevelDescChange = (lvl, text) => {
    setEditingSkill((prev) => ({
      ...prev,
      levelDescriptions: {
        ...(prev.levelDescriptions || {}),
        [lvl]: text
      }
    }));
  };

  const handleAddTaskToLevel = (lvl) => {
    playSound('click');
    const currentTasks = editingSkill.levelTasks?.[lvl] || [];
    const newTask = {
      id: `task_${Date.now()}`,
      text: '',
      done: false
    };

    setEditingSkill((prev) => ({
      ...prev,
      levelTasks: {
        ...(prev.levelTasks || {}),
        [lvl]: [...currentTasks, newTask]
      }
    }));
  };

  const handleToggleTaskInModal = (lvl, taskId) => {
    playSound('click');
    const currentTasks = editingSkill.levelTasks?.[lvl] || [];
    const updated = currentTasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t));

    setEditingSkill((prev) => ({
      ...prev,
      levelTasks: {
        ...(prev.levelTasks || {}),
        [lvl]: updated
      }
    }));
  };

  const handleUpdateTaskText = (lvl, taskId, text) => {
    const currentTasks = editingSkill.levelTasks?.[lvl] || [];
    const updated = currentTasks.map((t) => (t.id === taskId ? { ...t, text } : t));

    setEditingSkill((prev) => ({
      ...prev,
      levelTasks: {
        ...(prev.levelTasks || {}),
        [lvl]: updated
      }
    }));
  };

  // 📖 subtarefa ligada a um livro da Biblioteca (só conclui pela condição do livro)
  const [bookTaskEdit, setBookTaskEdit] = useState(null);
  const handleSetTaskBook = (lvl, taskId, link) => {
    playSound('click');
    setEditingSkill((prev) => ({
      ...prev,
      levelTasks: {
        ...(prev.levelTasks || {}),
        [lvl]: (prev.levelTasks?.[lvl] || []).map((t) => {
          if (t.id !== taskId) return t;
          const next = { ...t, book: link || undefined };
          if (!link) delete next.book;
          else next.done = bookTaskProgress(link, readEstudos().books).done;
          // sem texto ainda: usa a condição como texto
          if (link && !String(t.text || '').trim()) {
            const b = readEstudos().books.find((x) => x.id === link.bookId);
            next.text = link.mode === 'finish' ? tx('Terminar o livro {t}', { t: b ? b.title : '' }) : tx('Ler {n} páginas de {t}', { n: link.count, t: b ? b.title : '' });
          }
          return next;
        })
      }
    }));
  };

  const handleDeleteTask = (lvl, taskId) => {
    playSound('delete');
    const currentTasks = editingSkill.levelTasks?.[lvl] || [];
    const updated = currentTasks.filter((t) => t.id !== taskId);

    setEditingSkill((prev) => ({
      ...prev,
      levelTasks: {
        ...(prev.levelTasks || {}),
        [lvl]: updated
      }
    }));
  };

  const handleOpenColorPickerModal = (targetContext, currentColorHex) => {
    playSound('click');
    setColorPickerTarget(targetContext);
    setPickedColorHex(currentColorHex || '#ff007f');
    setNewColorName('');
    setIsCustomColorModalOpen(true);
  };

  const handleApplyCustomColorDirectly = (colorHex) => {
    playSound('click');
    if (colorPickerTarget === 'new') {
      setNewColor(colorHex);
    } else if (colorPickerTarget === 'editing' && editingSkill) {
      setEditingSkill((prev) => ({ ...prev, color: colorHex }));
    }
    setIsCustomColorModalOpen(false);
  };

  // Backup completo (formato 5): um .zip compacto com TUDO (perfis, habilidades,
  // tarefas, flashcards com fotos/áudios, Neurônios, notas, Kanban, Santuário,
  // Pomodoro, temas…). Ver src/shared/backupFile.js
  const [backupBusy, setBackupBusy] = useState(false);
  // backup automático (uma cópia por dia) + lembrete de backup em arquivo depois de 7 dias
  const [backupReminder, setBackupReminder] = useState(false);
  useEffect(() => {
    installAutoBackup(APP_VERSION);
    purgeMediaTrash().catch(() => {});
    const t = setTimeout(() => setBackupReminder(needsReminder()), 60000);
    return () => clearTimeout(t);
  }, []);
  const handleExportData = async () => {
    if (backupBusy) return;
    playSound('click');
    setBackupBusy(true);
    try {
      const { blob } = await buildBackupZip({ appVersion: APP_VERSION, platform: isNativeApp() ? 'android' : navigator.userAgent.includes('Electron') ? 'desktop' : 'web' });
      // PC/site: baixa; celular: pergunta se vai para os arquivos ou para o Drive
      await saveBlobFile(backupFileName(), blob, { title: tx('Backup do ORBE-G'), question: tx('Onde salvar o backup?') });
      markBackupDone();
      setBackupReminder(false);
    } catch (err) {
      playSound('error');
      inform({ title: tx('Não deu para fazer o backup'), message: String((err && err.message) || err || '') });
    } finally {
      setBackupBusy(false);
    }
  };

  // 🛡️ espaço do navegador acabando (ou acabou): avisa e oferece o backup na hora
  const exportRef = useRef(null);
  const lastWriteWarn = useRef(0);
  exportRef.current = handleExportData;
  useEffect(() => {
    const on = async (e) => {
      const full = e.detail && e.detail.kind === 'full';
      const write = e.detail && e.detail.kind === 'write';
      if (write && Date.now() - lastWriteWarn.current < 10 * 60000) return;
      if (write) lastWriteWarn.current = Date.now();
      playSound('error');
      const ok = await ask({
        icon: '⚠️',
        title: write ? tx('Não estou conseguindo salvar') : full ? tx('O espaço para salvar acabou') : tx('O espaço para salvar está quase cheio'),
        message:
          (write
            ? tx('O aparelho recusou as últimas gravações. O programa continua tentando sozinho, mas não feche sem fazer um backup.')
            : full
            ? tx('O navegador não deixou salvar a última mudança: as próximas também podem se perder.')
            : tx('Já foram usados {pct}% do espaço que o navegador dá para o programa.', { pct: (e.detail && e.detail.pct) || 85 })) +
          '\n\n' +
          tx('Faça um backup agora e libere espaço: apague fotos grandes que não usa mais, notas antigas ou o histórico da Árvore.'),
        yes: tx('Fazer backup agora'),
        no: tx('Depois')
      });
      if (ok && exportRef.current) exportRef.current();
    };
    window.addEventListener('orbe-storage-warning', on);
    return () => window.removeEventListener('orbe-storage-warning', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 🛟 algum dado não abriu nesta vez: o original foi guardado à parte (shared/rescue.js)
  useEffect(() => {
    const keys = takeRescued();
    if (!keys.length) return;
    (async () => {
      const copies = await listSnapshots();
      const last = copies[0];
      const ok = await ask({
        title: tx('Alguns dados estavam estragados'),
        message:
          `${tx('Não consegui abrir')}: ${rescuedNames(keys)}.\n\n${tx('Guardei o original à parte: nada foi apagado.')}` +
          (cloudAccount() ? `\n\n${tx('A nuvem devolve a versão dela na próxima sincronização.')}` : '') +
          (last ? `\n\n${tx('Quer voltar tudo para a cópia automática de {d}?', { d: last.date.toLocaleString() })}` : ''),
        yes: last ? tx('Restaurar a cópia') : tx('Entendi'),
        no: last ? tx('Agora não') : tx('Fechar')
      });
      if (!ok || !last) return;
      const bytes = await readSnapshot(last.key);
      if (bytes) importRef.current(bytes, last.date.toLocaleString());
    })();
  }, []);

  // ---------- Importar ----------
  // antes de trocar tudo, guarda uma cópia do que está aqui (Configurações → Cópias automáticas)
  const safetyCopy = async () => {
    try {
      const r = await autoSnapshot({ force: true, appVersion: APP_VERSION });
      if (r) return true;
    } catch {
      /* pergunta abaixo */
    }
    return ask({
      title: tx('Não deu para guardar uma cópia antes'),
      message: tx('Se continuar, não vai dar para desfazer esta restauração.'),
      yes: tx('Continuar assim mesmo'),
      no: tx('Cancelar'),
      danger: true
    });
  };
  const importRef = useRef(null);
  const importBackupBytes = async (bytes, fileLabel = '') => {
    let parsed;
    try {
      parsed = await readBackupFile(bytes);
    } catch (err) {
      playSound('error');
      const why = err && err.message;
      inform({
        title: tx('Não foi possível ler o backup'),
        message:
          why === 'notbackup'
            ? tx('Este arquivo não é um backup do ORBE-G.')
            : tx('O arquivo parece incompleto ou corrompido. Se veio do Drive ou de um download, espere terminar de baixar e tente de novo.') + (fileLabel ? `\n\n${fileLabel}` : '')
      });
      return;
    }
    const legacy = parsed.legacy;

    // Backup antigo do "Eu Sou Árvore" (formato próprio): vai para a Árvore do perfil ativo
    if (legacy && legacy.app === 'Eu Sou Árvore' && legacy.tree) {
      const ok = await ask({
        title: tx('Importar a Árvore?'),
        message: tx('Este é um backup antigo da Árvore. Ele vai substituir a Árvore do perfil atual.'),
        yes: tx('Importar')
      });
      if (!ok || !(await safetyCopy())) return;
      const pid = activeProfileId;
      const put = (base, value) => localStorage.setItem(`${base}__${pid}`, JSON.stringify(value));
      put('eu-sou-arvore-tree', legacy.tree);
      put('eu-sou-arvore-records', Array.isArray(legacy.records) ? legacy.records : []);
      put('eu-sou-arvore-offsets', legacy.offsets || {});
      put('eu-sou-arvore-folders-all-v1', legacy.foldersMap || {});
      await flushImageStore();
      window.location.reload();
      return;
    }

    // Backup completo (formatos 4 e 5): volta tudo exatamente como estava
    if (parsed.fullStorage && typeof parsed.fullStorage === 'object') {
      const m = parsed.manifest;
      const when = m && m.createdAt ? new Date(m.createdAt).toLocaleString() : '';
      const ok = await ask({
        icon: '💾',
        title: tx('Restaurar o backup?'),
        message:
          tx('Tudo o que está no programa agora será trocado pelo que está no arquivo: perfis, habilidades, tarefas, flashcards, Neurônios, Santuário e configurações.') +
          `\n\n${tx('Antes, guardo uma cópia do que está aqui. Para desfazer: Configurações, Cópias automáticas.')}` +
          (when ? `\n\n${tx('Backup de')} ${when}${m.appVersion ? ` · v${m.appVersion}` : ''}` : '') +
          (cloudAccount() ? `\n\n☁️ ${tx('A nuvem continua conectada e também fica igual a este backup — os outros aparelhos seguem.')}` : ''),
        yes: tx('Restaurar'),
        no: tx('Cancelar')
      });
      if (!ok || !(await safetyCopy())) return;
      if (restoreFullStorage(parsed.fullStorage)) {
        const failed = await restoreIndexedDb(parsed.indexedDb);
        await restoreDesktopSettings(parsed.desktopSettings);
        await flushImageStore(); // fotos terminam de gravar antes de recarregar
        if (failed.length) {
          await inform({
            title: tx('Backup restaurado, com um aviso'),
            message: tx('Os seus dados voltaram, mas parte das fotos, áudios ou desenhos não pôde ser gravada neste aparelho (pouco espaço?). Se faltar alguma imagem, tente restaurar de novo depois de liberar espaço.')
          });
        }
        playSound('train');
        setIsSettingsModalOpen(false);
        window.location.reload();
      } else {
        playSound('error');
        inform({
          title: tx('Não deu para restaurar'),
          message:
            lastRestoreError === 'quota'
              ? tx('Este aparelho não tem espaço para guardar esse backup. Nada foi alterado: seus dados continuam como estavam.')
              : lastRestoreError
                ? tx('Algo deu errado ao gravar. Nada foi alterado: seus dados continuam como estavam.')
                : tx('Este arquivo não parece ser um backup do programa.')
        });
      }
      return;
    }

    if (!legacy) {
      playSound('error');
      inform({ title: tx('Backup inválido'), message: tx('Este arquivo não parece ser um backup do programa.') });
      return;
    }
    if (!(await safetyCopy())) return;
    const success = importData(legacy);
    // Checklists, pastas, favoritos de cada perfil + Pomodoro, temas e idioma.
    // Backups antigos (sem dados por perfil) vão para o perfil ativo do backup.
    applyBackupExtras(legacy, legacy.activeProfileId);
    if (success) {
      await flushImageStore();
      playSound('train');
      setIsSettingsModalOpen(false);
      window.location.reload();
    } else {
      playSound('error');
      inform({ title: tx('Backup inválido'), message: tx('Este arquivo não parece ser um backup do programa.') });
    }
  };

  importRef.current = importBackupBytes;

  // Celular: pergunta se procura no Google Drive ou nos arquivos do celular
  const openBackupPicker = () => fileInputRef.current && fileInputRef.current.click();
  const handleImportClick = async () => {
    if (!isPhoneLike()) {
      openBackupPicker();
      return;
    }
    const ios = isIOS();
    const where = await choose({
      icon: '💾',
      title: tx('Importar backup de onde?'),
      options: [
        {
          value: 'phone',
          label: `📁 ${tx('Arquivos do celular')}`,
          hint: isNativeApp() ? tx('Os backups salvos em Documentos/ORBE-G (ou outra pasta)') : ios ? tx('Na próxima tela: Procurar → No iPhone') : tx('Na próxima tela, escolha a pasta (ex.: Downloads)'),
          run: isNativeApp() ? undefined : openBackupPicker
        },
        {
          value: 'drive',
          label: `☁️ ${tx('Google Drive')}`,
          hint: ios ? tx('Na próxima tela: Procurar → Google Drive (ou iCloud Drive)') : tx('Na próxima tela, toque em ☰ e escolha Drive'),
          run: openBackupPicker
        }
      ]
    });
    if (where !== 'phone' || !isNativeApp()) return;
    // App de Android: mostra os backups da pasta Documentos/ORBE-G
    const found = await listPhoneBackups();
    const pick = await choose({
      icon: '📁',
      title: found.length ? tx('Escolha o backup') : tx('Nenhum backup em Documentos/ORBE-G'),
      message: found.length ? tx('Backups salvos em Documentos/ORBE-G') : tx('Procure o arquivo em outra pasta do celular.'),
      options: [
        ...found.slice(0, 8).map((f) => ({
          value: f.name,
          label: f.name,
          hint: [f.size ? prettySize(Number(f.size)) : '', f.mtime ? new Date(Number(f.mtime)).toLocaleString() : ''].filter(Boolean).join(' · ')
        })),
        { value: '__other', label: `🔎 ${tx('Procurar em outra pasta')}`, run: openBackupPicker }
      ]
    });
    if (!pick || pick === '__other') return;
    try {
      await importBackupBytes(await readPhoneBackup(pick), pick);
    } catch (err) {
      playSound('error');
      inform({ title: tx('Não foi possível abrir o arquivo'), message: String((err && err.message) || err || '') });
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = ''; // deixa escolher o mesmo arquivo de novo
    if (!file) return;
    try {
      await importBackupBytes(await fileToBytes(file), file.name);
    } catch {
      playSound('error');
      inform({ title: tx('Erro'), message: tx('Não foi possível ler o arquivo de backup.') });
    }
  };

  const handleContextMenu = (e, skill) => {
    e.preventDefault();
    e.stopPropagation();
    playSound('click');
    const pos = getClampedMenuPos(e.clientX, e.clientY, 220, 180);
    setContextMenu({
      x: pos.x,
      y: pos.y,
      skill,
      confirmDelete: false
    });
  };

  const handleGlobalContextMenu = (e) => {
    if (e.target.closest('button, input, select, textarea, .skill-card, .clickable-xp-history-box, .avatar-circle, .hero-stage, .subtle-side-rail, .top-icon-button, .custom-context-menu, .modal-backdrop, .hero-side, .hero-notes')) {
      return;
    }
    e.preventDefault();
    playSound('click');
    const pos = getClampedMenuPos(e.clientX, e.clientY, 240, 290);
    setGlobalContextMenu({
      x: pos.x,
      y: pos.y
    });
  };

  const handleDropSkillToFolder = (targetFolderName) => {
    if (!draggedSkillId || !targetFolderName) return;
    playSound('train');
    moveSkillToFolder(draggedSkillId, targetFolderName);
    setDraggedSkillId(null);
    setDragOverFolder(null);
  };

  const handleConfirmCreateFolderModal = (e) => {
    if (e) e.preventDefault();
    if (!newFolderNameModalInput.trim()) return;
    playSound('click');
    addFolder(newFolderNameModalInput.trim());
    setNewFolderNameModalInput('');
    setIsCreateFolderModalOpen(false);
  };

  const renderSegmentBars = (level, maxLevel, skillColor, isMax) => {
    const MAX_VISUAL_SEGMENTS = 20;
    const totalSegments = Math.min(maxLevel, MAX_VISUAL_SEGMENTS);
    const levelsPerSegment = maxLevel / totalSegments;

    return Array.from({ length: totalSegments }).map((_, idx) => {
      const segmentStartLvl = idx * levelsPerSegment;
      const segmentEndLvl = (idx + 1) * levelsPerSegment;

      let isFilled = false;
      let opacity = 0.2;

      if (level >= segmentEndLvl) {
        isFilled = true;
        opacity = 1;
      } else if (level > segmentStartLvl) {
        isFilled = true;
        const fraction = (level - segmentStartLvl) / levelsPerSegment;
        opacity = 0.4 + fraction * 0.6;
      }

      const activeColor = isMax ? '#eab308' : skillColor;

      return (
        <div
          key={idx}
          className={`segment-item ${isFilled ? 'filled' : ''}`}
          style={{
            backgroundColor: isFilled ? activeColor : undefined,
            opacity: isFilled ? opacity : undefined,
            boxShadow: isFilled
              ? isMax
                ? '0 0 10px #facc15, 0 0 5px #eab308'
                : `0 0 8px ${activeColor}`
              : undefined
          }}
        />
      );
    });
  };

  // Ponte com os outros modos: lista, abrir e a miniatura das habilidades
  // muda quando algo que aparece no cartão em miniatura muda (nível, meta, módulo, cor…)
  const skillsListKey = (skills || [])
    .map((s) => `${s.id}:${s.title}:${s.color || ''}:${s.level}:${s.maxLevel}:${s.category || ''}:${s.activeModuleId || ''}:${(s.levelDescriptions || {})[s.level + 1] || ''}`)
    .join('|');
  useEffect(
    () =>
      registerModeActions('skills', {
        list: (skillsRef.current || []).map((s) => ({ id: s.id, title: s.title || s.name || tx('Habilidade'), color: s.color || '#7d9bb8', category: s.category || '' })),
        open: (id) => {
          const skill = (skillsRef.current || []).find((s) => s.id === id);
          if (!skill) return;
          // abre só a janela da habilidade, sem trocar de modo
          setEditingSkill({ ...skill });
        },
        // Cartão da habilidade em miniatura (a mesma "skin" do modo Habilidades,
        // sem a engrenagem e sem o "+"), usado nas notas e nos galhos
        renderMini: (id) => {
          const skill = (skillsRef.current || []).find((s) => s.id === id);
          if (!skill) return null;
          const isMax = skill.level >= skill.maxLevel;
          const color = skill.color || '#3b82f6';
          const next = skill.level + 1;
          const goal = isMax ? tx('Habilidade Dominada!') : skill.levelDescriptions?.[next] || tx('Meta do Nível {n}', { n: next });
          const activeMod = (skill.modules || []).find((m) => m.id === skill.activeModuleId);
          const modName = activeMod ? activeMod.name : skill.defaultModuleName && (skill.modules || []).length ? skill.defaultModuleName : null;
          return (
            <div className={`skill-card skill-mini-card ${isMax ? 'gold-maxed' : ''}`} style={{ ...getCardStyle(isMax, color), cursor: 'pointer' }}>
              <div className="skill-details">
                <div className="skill-name">{skill.title || skill.name}</div>
                <div className="skill-category">{skill.category || tx('Geral')}</div>
              </div>
              <div className="segments-center-zone">
                {modName && <span className="skill-mini-module">{modName}</span>}
                <div className="current-goal-title">{goal}</div>
                <div className="segments-bar">{renderSegmentBars(skill.level, skill.maxLevel, color, isMax)}</div>
              </div>
              <div className="level-text">
                {tx('Lvl')} {skill.level}
              </div>
            </div>
          );
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [skillsListKey, boxColorType, activeThemePreset && activeThemePreset.boxBg, activeThemePreset && activeThemePreset.border]
  );

  const getOrderedSkills = (skillsList) => {
    if (!linkSkillsByCategory) return skillsList;

    const categoryOrder = [];
    const categoryGroups = {};

    skillsList.forEach((skill) => {
      const catKey = (skill.category || 'Geral').trim().toLowerCase();
      if (!categoryGroups[catKey]) {
        categoryGroups[catKey] = [];
        categoryOrder.push(catKey);
      }
      categoryGroups[catKey].push(skill);
    });

    const result = [];
    categoryOrder.forEach((catKey) => {
      result.push(...categoryGroups[catKey]);
    });

    return result;
  };

  const rawVisibleSkills = skills.filter((s) => {
    if (hiddenSkillIds.includes(s.id)) return false;
    if (selectedFolderFilters.length > 0) {
      const folderName = (s.folder || 'Geral').trim();
      return selectedFolderFilters.includes(folderName);
    }
    return true;
  });

  const visibleSkills = getOrderedSkills(rawVisibleSkills);

  const RANK_MILESTONES = [
    { level: 1, rank: 'Aprendiz I' },
    { level: 40, rank: 'Aprendiz II' },
    { level: 80, rank: 'Aprendiz III' },
    { level: 120, rank: 'Intermediário I' },
    { level: 160, rank: 'Intermediário II' },
    { level: 200, rank: 'Intermediário III' },
    { level: 240, rank: 'Especialista I' },
    { level: 280, rank: 'Especialista II' },
    { level: 320, rank: 'Especialista III' },
    { level: 360, rank: 'Mestre I' },
    { level: 400, rank: 'Mestre II' },
    { level: 440, rank: 'Mestre III' },
    { level: 500, rank: 'Mago Supremo (Máximo)' }
  ];

  const rawAvailableFolders = Array.from(
    new Set([...(folders || []), 'Geral', ...skills.map((s) => s.folder || 'Geral')])
  ).filter((f) => Boolean(f) && !deletedFolders.includes(f));

  const geralFolderName = rawAvailableFolders.find((f) => f.toLowerCase() === 'geral') || 'Geral';
  const otherFolders = rawAvailableFolders.filter((f) => f.toLowerCase() !== 'geral');

if (folderSortOrder === 'a-z') {
    otherFolders.sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
  } else if (folderSortOrder === 'z-a') {
    otherFolders.sort((a, b) => b.localeCompare(a, 'pt-BR', { sensitivity: 'base' }));
  } else if (folderSortOrder === 'more-skills') {
    otherFolders.sort((a, b) => {
      const countA = skills.filter((s) => (s.folder || 'Geral').trim() === a).length;
      const countB = skills.filter((s) => (s.folder || 'Geral').trim() === b).length;
      return countB - countA;
    });
  } else if (folderSortOrder === 'less-skills') {
    otherFolders.sort((a, b) => {
      const countA = skills.filter((s) => (s.folder || 'Geral').trim() === a).length;
      const countB = skills.filter((s) => (s.folder || 'Geral').trim() === b).length;
      return countA - countB;
    });
  } else if (folderSortOrder === 'newest') {
    otherFolders.sort((a, b) => rawAvailableFolders.indexOf(b) - rawAvailableFolders.indexOf(a));
  } else if (folderSortOrder === 'oldest') {
    otherFolders.sort((a, b) => rawAvailableFolders.indexOf(a) - rawAvailableFolders.indexOf(b));
  } else if (customFolderOrder && customFolderOrder.length > 0) {
    otherFolders.sort((a, b) => {
      const idxA = customFolderOrder.indexOf(a);
      const idxB = customFolderOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return 0;
    });
  }

  const sortedAvailableFolders = [geralFolderName, ...otherFolders];
  const queryClean = folderSearchQuery.trim().toLowerCase();

  const filteredFoldersToRender = sortedAvailableFolders.filter((folderName) => {
    if (!queryClean) return true;
    const folderMatches = folderName.toLowerCase().includes(queryClean);
    const folderSkills = skills.filter((s) => (s.folder || 'Geral').trim() === folderName);
    const skillMatches = folderSkills.some(
      (s) =>
        (s.title || s.name || '').toLowerCase().includes(queryClean) ||
        (s.category && s.category.toLowerCase().includes(queryClean))
    );
    return folderMatches || skillMatches;
  });

  // botões do canto superior esquerdo (ícone; no PC e tablet também o nome)
  const rectCls = mobileLayout ? 'top-icon-button' : 'top-icon-button tl-rect';
  // coluna da esquerda (calendário, prévias, ferramentas): Habilidades e Neurônios
  // aberta ou escondida pela setinha, guardado por modo
  // (Habilidades e Neurônios começam abertas; o Santuário, escondida)
  const [colOpenMap, setColOpenMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('orbe-tl-col-open') || '{}') || {};
    } catch {
      return {};
    }
  });
  const colOpen = colOpenMap[mode] !== undefined ? Boolean(colOpenMap[mode]) : mode !== 'arvore';
  const toggleCol = () => {
    playSound('click');
    setColOpenMap((m) => {
      const next = { ...m, [mode]: !colOpen };
      try {
        localStorage.setItem('orbe-tl-col-open', JSON.stringify(next));
      } catch {
        /* só não lembra */
      }
      return next;
    });
  };
  const deskColumn = colOpen;
  // ➡️ painel ao lado da coluna: 'tasks' | 'flash' | null (a agenda do calendário é à parte, mas só um fica aberto)
  const [sidePanel, setSidePanel] = useState(null);
  const closeSide = React.useCallback(() => setSidePanel(null), []);
  useSideExclusive('app-side', closeSide);
  const toggleSide = (name) => {
    setSidePanel((cur) => {
      const next = cur === name ? null : name;
      if (next) announceSide('app-side');
      return next;
    });
  };
  const rectLabel = (label) => (mobileLayout ? null : <span className="tl-rect-label">{tx(label)}</span>);
  const profileTopButton = (
    <button
      className={rectCls}
      data-tk="Alternar"
      title={tx("Alternar / Gerenciar Perfis (A)")}
      onClick={() => {
        playSound('click');
        setDeletingProfileId(null);
        setTransferSourceId(null);
        setIsProfileModalOpen(true);
      }}
    >
      <AppIcon name="profile" />
      {rectLabel(tx('Perfil'))}
    </button>
  );
  const pomodoroTopButton = (
    <button
      className={rectCls}
      data-tk="Pomodoro (R)"
      title={tx("Pomodoro (R)")}
      onClick={() => {
        playSound('click');
        pomodoro.toggleModal();
      }}
    >
      <AppIcon name="pomodoro" />
      {rectLabel(tx('Pomodoro'))}
    </button>
  );
  const missionsTopButton = (
    <button
      className={rectCls}
      onClick={() => { playSound('click'); setIsMissionsModalOpen(true); }}
      data-tk="Missões Diárias"
      title={tx("Missões Diárias e Diamantes (M)")}
      style={{ position: 'relative' }}
    >
      <AppIcon name={pendingMissionsCount > 0 ? 'missions' : 'missionsDone'} />
      {rectLabel(tx('Missões'))}
      {pendingMissionsCount > 0 && !missionsBadgeMuted && (
        <span className="subtle-mission-badge" title={tx('{n} missão(ões) para concluir!', { n: pendingMissionsCount })}>
          {pendingMissionsCount}
        </span>
      )}
    </button>
  );

  return (
    <div
      className={`app-screen ${inSkills ? '' : 'shell-only'}`}
      onContextMenu={handleGlobalContextMenu}
      onTouchStart={(e) => {
        if (e.target.closest('button, input, select, textarea, .skill-card, .clickable-xp-history-box, .avatar-circle, .hero-stage, .subtle-side-rail, .top-icon-button, .custom-context-menu, .modal-backdrop, .hero-side, .hero-notes')) {
          return;
        }
        const touch = e.touches[0];
        const clientX = touch.clientX;
        const clientY = touch.clientY;
        if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
        touchTimerRef.current = setTimeout(() => {
          playSound('click');
          const pos = getClampedMenuPos(clientX, clientY, 240, 290);
          setGlobalContextMenu({ x: pos.x, y: pos.y });
        }, 500);
      }}
      onTouchEnd={handleCardTouchEndOrMove}
      onTouchMove={handleCardTouchEndOrMove}
      style={{
        // Padrão e modo claro: fundo pela variável (o degradê não passa pelo tradutor de cores)
        background: uiTheme.dark && !activeThemePreset.padrao ? activeThemePreset.bg : 'var(--g-bg)',
        '--theme-accent': uiTheme.dark ? activeThemePreset.color : accentLight(activeThemePreset),
        // Cor "crua" do tema: no Nanquim vira a cor da tinta (mais escura no papel)
        '--theme-accent-src': activeThemePreset.color,
        '--theme-on-accent': onAccentColor(uiTheme.dark ? activeThemePreset.color : accentLight(activeThemePreset)),
        '--theme-modal-bg': uiTheme.dark ? activeThemePreset.modalBg : 'var(--g-modal)',
        '--theme-border': uiTheme.dark ? activeThemePreset.border : 'var(--g-border)'
      }}
    >
      {/* Neurônios (PC/tablet): o quadradinho de Hábitos flutua do lado direito (arrastável) */}
      {!mobileLayout && mode === 'neuronios' && deskColumn && <HabitsMini floating />}
      {!mobileLayout && mode === 'neuronios' && deskColumn && <RotinasMini />}
      {/* 🏷️ figurinhas de fundo (atrás de tudo) */}
      {inSkills && <Stickers />}
      {/* Canto superior esquerdo.
          Celular: os 3 botões quadrados de antes (escondidos; a tela inicial aperta eles).
          PC e tablet: Perfil · Missões · Pomodoro em botões retangulares (ícone + nome)
          e embaixo o calendário do mês com os botões do Organizador.
          Os títulos não mudam: o MobileHub acha os botões por eles. */}
      <div
        className={`top-left-nav-buttons ${mobileLayout ? '' : `tl-desk tl-mode-${mode}${deskColumn ? ' has-col' : ''}`}`}
        style={mobileLayout ? { display: 'flex', gap: '0.6rem', alignItems: 'flex-start' } : undefined}
      >
        {mobileLayout ? (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {profileTopButton}
              {pomodoroTopButton}
            </div>
            {missionsTopButton}
          </>
        ) : (
          <>
            <div className="tl-rect-row">
              {profileTopButton}
              {missionsTopButton}
              {pomodoroTopButton}
            </div>
            {/* calendário, prévias e botões; a setinha esconde ou mostra */}
            {/* escondida, a coluna continua no lugar (invisível): a setinha não sai de onde está */}
            {(
              <div className={`tl-col ${deskColumn ? '' : 'is-hidden'}`}>
                <button
                  type="button"
                  className="tl-col-toggle"
                  onClick={toggleCol}
                  title={deskColumn ? tx('Esconder o calendário e as prévias') : tx('Mostrar o calendário e as prévias')}
                  aria-label={deskColumn ? tx('Esconder o calendário e as prévias') : tx('Mostrar o calendário e as prévias')}
                  aria-expanded={deskColumn}
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={deskColumn ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
                  </svg>
                </button>
            <TopLeftCalendar />
            {(
              <div className="tl-previews">
                {/* 🔔 o que tem para hoje */}
                <NotificationsMini
                  missionsLeft={pendingMissionsCount}
                  taskState={taskState}
                  flashDue={flashcards.badgeDue}
                  espelhoPending={espelhoPending}
                  onMissions={() => setIsMissionsModalOpen(true)}
                  onTasks={() => taskState.toggleModal()}
                  onFlash={() => flashcards.toggleModal()}
                  onEspelho={() => setEspelhoOpen(true)}
                />
                <KanbanMini />
                {/* Quadro Digital e Biblioteca: lado a lado, iguais aos de cima */}
                <div className="tl-rect-row">
                  <button
                    type="button"
                    className="top-icon-button tl-rect"
                    title={tx('Quadro Digital (Q)')}
                    onClick={() => {
                      playSound('click');
                      toggleQuadro();
                    }}
                  >
                    <ToolIcon id="Q" size={18} />
                    <span className="tl-rect-label">{tx('Quadro Digital')}</span>
                  </button>
                  <button
                    type="button"
                    className="top-icon-button tl-rect"
                    title={tx('Biblioteca: livros e citações (B)')}
                    onClick={() => {
                      playSound('click');
                      setEstudosOpen((v) => !v);
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H19v-5M9 7h6M9 11h4" />
                    </svg>
                    <span className="tl-rect-label">{tx('Biblioteca')}</span>
                  </button>
                </div>
                {/* Espelho e as ferramentas da barra de baixo: quadradinhos, só o ícone */}
                <div className="tl-icon-row">
                  <button
                    type="button"
                    className="top-icon-button"
                    title={tx('Espelho: a pergunta do dia (P)')}
                    aria-label={tx('Espelho')}
                    onClick={() => {
                      playSound('click');
                      setEspelhoOpen((v) => !v);
                    }}
                    style={{ position: 'relative' }}
                  >
                    <AppIcon name="mirror" />
                    {espelhoPending && <span className="es-dot" aria-hidden="true" />}
                  </button>
                  <DeskToolButtons />
                </div>
                {/* Tarefas e Flashcards (com contador): retangulares grandes, embaixo dos quadradinhos */}
                <div className="tl-rect-row tl-rect-big">
                  <button
                    type="button"
                    className="top-icon-button tl-rect"
                    data-tk="Tarefas (T)"
                    title={tx('Tarefas (T)')}
                    onClick={() => {
                      playSound('click');
                      taskState.toggleModal();
                    }}
                    style={{ position: 'relative' }}
                  >
                    <AppIcon name="tasks" />
                    <span className="tl-rect-label">{tx('Tarefas')}</span>
                    <TaskBadge taskState={taskState} />
                  </button>
                  <SideArrow open={sidePanel === 'tasks'} onClick={() => toggleSide('tasks')} label={tx('Ver as tarefas aqui do lado')} className="for-tasks" />
                  <button
                    type="button"
                    className="top-icon-button tl-rect"
                    data-tk="Flashcards (F)"
                    title={tx('Flashcards (F)')}
                    onClick={() => {
                      playSound('click');
                      flashcards.toggleModal();
                    }}
                    style={{ position: 'relative' }}
                  >
                    <AppIcon name="flashcards" />
                    <span className="tl-rect-label">{tx('Flashcards')}</span>
                    {flashcards.badgeDue > 0 && (
                      <span className="subtle-mission-badge" title={tx('{n} carta(s) para estudar hoje', { n: flashcards.badgeDue })}>
                        {flashcards.badgeDue}
                      </span>
                    )}
                  </button>
                  <SideArrow open={sidePanel === 'flash'} onClick={() => toggleSide('flash')} label={tx('Ver os flashcards aqui do lado')} className="for-flash" />
                </div>
                {sidePanel === 'tasks' && (
                  <TasksSide
                    taskState={taskState}
                    onClose={closeSide}
                    onOpen={() => {
                      playSound('click');
                      setSidePanel(null);
                      taskState.toggleModal();
                    }}
                  />
                )}
                {sidePanel === 'flash' && (
                  <FlashSide
                    flashcards={flashcards}
                    onClose={closeSide}
                    onOpen={() => {
                      playSound('click');
                      setSidePanel(null);
                      flashcards.toggleModal();
                    }}
                  />
                )}
                <NotesMini />
              </div>
            )}
              </div>
            )}
          </>
        )}

        {/* Canto inferior esquerdo, em qualquer modo (no <body>, para ficar por
            cima do painel de notas): Tarefas em cima do ✒️ Editor de notas e
            Flashcards do lado direito dele */}
        {/* Canto inferior direito: 📝 Hábitos (H) com 📚 Biblioteca (B) em cima, e 🪞 Espelho (P) */}
        {createPortal(
          <div className="corner-br-dock">
            <div className="corner-br-col">
            <button
              type="button"
              className="top-icon-button estudos-btn"
              title={tx('Biblioteca: livros e citações (B)')}
              aria-label={tx('Biblioteca')}
              onClick={() => {
                playSound('click');
                setEstudosOpen((v) => !v);
              }}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H19v-5M9 7h6M9 11h4" />
              </svg>
            </button>
            <button
              type="button"
              className="top-icon-button habits-btn"
              title={tx('Hábitos (H)')}
              aria-label={tx('Hábitos')}
              onClick={() => {
                playSound('click');
                toggleHabits();
              }}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 16a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM5.5 6.5l1 1 2-2M13 6h7M13 17h7M13 10h4M13 21h4" />
              </svg>
            </button>
            </div>
            <button
              type="button"
              className="top-icon-button espelho-btn"
              title={tx('Espelho: a pergunta do dia (P)')}
              aria-label={tx('Espelho')}
              onClick={() => {
                playSound('click');
                setEspelhoOpen((v) => !v);
              }}
              style={{ position: 'relative' }}
            >
              <AppIcon name="mirror" />
              {espelhoPending && <span className="es-dot" aria-hidden="true" />}
            </button>
          </div>,
          document.body
        )}
        {createPortal(
          <div className="notes-dock">
            <button
              type="button"
              className="top-icon-button dock-tasks"
              data-tk="Tarefas (T)"
              title={tx("Tarefas (T)")}
              onClick={() => {
                playSound('click');
                taskState.toggleModal();
              }}
              style={{ position: 'relative' }}
            >
              <AppIcon name="tasks" />
              <TaskBadge taskState={taskState} />
            </button>
            <button
              type="button"
              className={`top-icon-button notes-fab ${notesPanelOpen ? 'is-on' : ''}`}
              title={tx('Editor de notas (E)')}
              aria-label={tx('Editor de notas (E)')}
              onClick={() => {
                playSound('click');
                toggleNotesPanel();
              }}
            >
              <AppIcon name="notes" />
            </button>
            <button
              type="button"
              className="top-icon-button dock-flash"
              data-tk="Flashcards (F)"
              title={tx("Flashcards (F)")}
              onClick={() => {
                playSound('click');
                flashcards.toggleModal();
              }}
              style={{ position: 'relative' }}
            >
              <AppIcon name="flashcards" />
              {flashcards.badgeDue > 0 && (
                <span className="subtle-mission-badge" title={tx('{n} carta(s) para estudar hoje', { n: flashcards.badgeDue })}>
                  {flashcards.badgeDue}
                </span>
              )}
            </button>
          </div>,
          document.body
        )}

        {inSkills && pendingTransfers && pendingTransfers.length > 0 && (
          <button
            className="top-icon-button mail-badge-btn pulse-glow"
            title={tx('Você tem {n} solicitação(ões) de transferência!', { n: pendingTransfers.length })}
            onClick={() => { playSound('click'); setIsMailModalOpen(true); }}
            style={{ position: 'relative', background: 'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)', color: '#000' }}
          >
            ✉
            <span className="mail-count-badge">{pendingTransfers.length}</span>
          </button>
        )}
      </div>

      <div className={`top-nav-buttons ${mobileLayout ? '' : 'tr-desk'}`}>
        {(inSkills || mode === 'arvore' || mode === 'neuronios') && (
          <button
            className={rectCls}
            data-tk="Organizar"
            title={inSkills ? tx("Organizar habilidades (L)") : mode === 'arvore' ? tx("Layout do Santuário (L)") : tx("Mapa dos neurônios (L)")}
            onClick={() => {
              playSound('click');
              // Santuário: janela de Layout · Neurônios: forças do mapa
              if (inSkills) setIsLayoutEditorOpen(true);
              else window.dispatchEvent(new Event(mode === 'arvore' ? 'orbe-sanctuary-layout' : 'orbe-neuron-map'));
            }}
          >
            <AppIcon name="organize" />
            {rectLabel(tx('Layout'))}
          </button>
        )}
        <button
          className="top-icon-button"
          data-tk="Dia e noite"
          title={uiTheme.dark ? tx("Modo diurno") : tx("Modo noturno")}
          onClick={() => { playSound('click'); toggleDark(); }}
        >
          <AppIcon name={uiTheme.dark ? 'sun' : 'moon'} />
        </button>
        {/* ⚙️ com o 🎨 Customizar Tema e o 🔊 Som logo embaixo */}
        <div className="top-nav-stack">
          <button
            className={`${rectCls} ${updateAvailable ? 'has-update' : ''}`}
            data-tk="Configurações"
            title={updateAvailable ? `${tx("Configurações (Esc)")} · ${tx('Atualização disponível!')}` : tx("Configurações (Esc)")}
            onClick={() => { playSound('click'); setIsSettingsModalOpen(true); }}
          >
            <AppIcon name="settings" />
            {rectLabel(tx('Configurações'))}
            {updateAvailable && <span className="update-dot" aria-label={tx('Atualização disponível!')} />}
          </button>
          <button
            className="top-icon-button"
            data-tk="Customizar Tema"
            title={tx("Customizar Tema (C)")}
            onClick={() => { playSound('click'); setIsThemeModalOpen(true); }}
          >
            <AppIcon name="theme" />
          </button>
          <SoundQuick />
        </div>
      </div>

      {!mobileLayout && <HubZoom />}
      <div className="dashboard-container">
        <aside className="character-panel">
          <div className="avatar-wrapper-relative" style={{ position: 'relative', display: 'inline-block' }}>
            {/* Herói em blocos; o emoji do perfil virou um balão de pensamento */}
            <HeroStage
              hero={hero}
              onOpenMenu={() => {
                playSound('train');
                setHeroTab('chars');
                setIsHeroMenuOpen(true);
              }}
              emoji={avatar}
              onEmojiPick={(e) => setAvatar(e)}
              thoughts={heroThoughts}
              phrases={moodPhrases}
              setPhrases={setMoodPhrases}
              playSound={playSound}
            />

            {/* lado esquerdo do herói: bolinha do perfil + avisos flutuando */}
            <div className="hero-side">
              <Floaty id="profile">
                <button
                  type="button"
                  className="hero-orb"
                  onClick={() => { playSound('click'); setIsProfileModalOpen(true); }}
                  title={tx('Perfis (A) · arraste para mudar de lugar')}
                  aria-label={tx('Perfis (A)')}
                >
                  <ProfilePhoto profile={(profiles || []).find((p) => p.id === activeProfileId) || { avatar }} />
                  <b>{playerLevel}</b>
                </button>
              </Floaty>
            </div>
            {/* avisos (tarefas, cartas): embaixo à direita, perto dos pés do herói */}
            <div className="hero-notes dots hero-notes-br">
              {pendingTransfers && pendingTransfers.length > 0 && (
                <Floaty id="mail">
                  <button
                    type="button"
                    className="hero-dot mail"
                    onClick={() => { playSound('click'); setIsMailModalOpen(true); }}
                    title={tx("Abrir carta de transferência de XP / Habilidades")}
                  >
                    <span className="hero-dot-ico">✉️</span>
                    <b className="hero-dot-n">{pendingTransfers.length}</b>
                    <span className="hero-dot-label">{pendingTransfers.length > 1 ? tx('{n} cartas', { n: pendingTransfers.length }) : tx('Carta nova')}</span>
                  </button>
                </Floaty>
              )}
              <Floaty id="tasks">
                <TaskAlert taskState={taskState} compact />
              </Floaty>
            </div>
          </div>

          <div className="nickname-container">
            {isEditingNickname ? (
              <input
                type="text"
                className="nickname-input"
                value={tempNickname}
                onChange={(e) => setTempNickname(e.target.value)}
                onBlur={handleSaveNickname}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveNickname()}
                autoFocus
                maxLength={20}
              />
            ) : (
              <>
                <h2
                  className="hero-nickname"
                  onClick={() => { playSound('click'); setIsEditingNickname(true); }}
                  title={tx("Clique para editar Nickname")}
                >
                  {nickname}
                </h2>
              </>
            )}
          </div>

          <div className="level-badge-row">
            <span className="hero-level-title">{tx("Nível")} {playerLevel}</span>
          </div>
          <span className="hero-rank">{tx(getRankTitle(playerLevel))}</span>

          <div
            className="xp-box clickable-xp-history-box"
            onClick={() => { playSound('click'); setIsXpHistoryModalOpen(true); }}
            title={tx("XP Geral: nível, histórico e tabela de níveis")}
            style={{ cursor: 'pointer' }}
          >
            <div className="xp-labels">
              <span>{tx("XP Geral")}</span>
              <span>{currentXpProgress} / {xpNeededForNext}</span>
            </div>
            <div className="xp-track">
              <div
                className="xp-fill"
                style={{ width: `${Math.min(100, (currentXpProgress / xpNeededForNext) * 100)}%` }}
              />
            </div>
          </div>

          <div
            className="diamonds-box dh-clickable"
            role="button"
            tabIndex={0}
            title={tx("Ver histórico de diamantes")}
            onClick={() => { playSound('click'); setIsDiamondHistoryOpen(true); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                playSound('click');
                setIsDiamondHistoryOpen(true);
              }
            }}
          >
            <span className="diamonds-icon"><DiamondIcon size={24} /></span>
            <span className="diamonds-count">{diamonds || 0}{' '}{tx("Diamantes")}</span>
          </div>
          <button
            type="button"
            className="top-icon-button shop-mini-btn"
            onClick={() => { playSound('click'); setIsDiamondHistoryOpen(true); }}
            title={tx("Loja: suas recompensas, proteger a sequência e energia")}
            aria-label={tx("Loja")}
          >
            <AppIcon name="shop" size={20} />
          </button>
        </aside>

        <main className="skills-panel">
          <div className="skills-header-container">
            <h1 className="panel-title">{tx("Habilidades")}</h1>
            <div className="header-action-row-right">
              <button
                type="button"
                className="show-categories-trigger"
                onClick={() => { playSound('click'); setIsCategoryFilterModalOpen(true); }}
                title={tx("Gerenciar pastas e visibilidade (G)")}
              >
                {tx("mostrar+")}
              </button>
              <button
                type="button"
                className="show-categories-trigger search-trigger-btn"
                onClick={() => { playSound('click'); setIsSearchOpen(true); }}
                title={tx("Buscar habilidade (Espaço)")}
              >
                {tx("buscar+")}
              </button>
            </div>
          </div>

          <div className="skills-list">
            {visibleSkills.map((skill, index) => {
              const isMax = skill.level >= skill.maxLevel;
              const skillColor = skill.color || '#3b82f6';

              const nextLevelNumber = skill.level + 1;
              const nextGoalText =
                skill.levelDescriptions?.[nextLevelNumber] ||
                tx('Meta do Nível {n}', { n: nextLevelNumber });

              const currentTasks = skill.levelTasks?.[nextLevelNumber] || [];
              const pendingTasks = currentTasks.filter((t) => !t.done);
              const isBlockedByChecklist = !isMax && pendingTasks.length > 0;
              const isShaking = shakingSkillId === skill.id;

              return (
                <div
                  key={skill.id}
                  className="skill-card-wrapper"
                >
                  <div
                    onContextMenu={(e) => handleContextMenu(e, skill)}
                    onTouchStart={(e) => handleCardTouchStart(e, skill, false)}
                    onTouchEnd={handleCardTouchEndOrMove}
                    onTouchMove={handleCardTouchEndOrMove}
                    onClick={(e) => {
                      if (e.target.closest('button') || e.target.closest('input')) return;
                      playSound('click');
                      setEditingSkill({ ...skill });
                    }}
                    className={`skill-card ${isMax ? 'gold-maxed' : ''} ${isShaking ? 'shake-warning' : ''}`}
                    style={getCardStyle(isMax, skillColor)}
                  >
                    <button
                      className="gear-button"
                      onClick={() => {
                        playSound('click');
                        setEditingSkill({ ...skill });
                      }}
                      title={tx("Configurar Habilidade")}
                    >
                      ⚙
                    </button>

                    <div className="skill-details">
                      <div className="skill-name">{skill.title || skill.name}</div>
                      <div className="skill-category">{skill.category || tx("Geral")}</div>
                    </div>

                    <div className="segments-center-zone">
  {/* Nome do Módulo Ativo acima da Meta do Nível */}
  {(() => {
    const activeMod = (skill.modules || []).find((m) => m.id === skill.activeModuleId);
    // o "Geral" renomeado também aparece no cartão
    const modName = activeMod ? activeMod.name : skill.defaultModuleName && (skill.modules || []).length ? skill.defaultModuleName : null;
    return modName ? (
      <span style={{ fontSize: '0.72rem', color: '#cbd5e1', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.1rem' }}>
        {modName}
      </span>
    ) : null;
  })()}

  <div className="current-goal-title">
    {isMax ? tx("Habilidade Dominada!") : nextGoalText}
  </div>

                      {!isMax && currentTasks.length > 0 && (
                        <div className="tasks-indicator-wrapper">
                          <button
                            className={`tasks-toggle-btn ${pendingTasks.length > 0 ? 'has-pending' : 'all-done'}`}
                            onClick={() => { playSound('click'); setActiveTasksSkill(skill); }}
                          >
                            {pendingTasks.length > 0
                              ? `${pendingTasks.length} ${pendingTasks.length === 1 ? tx('task pendente') : tx('tasks pendentes')}`
                              : tx("Todas as tasks concluídas")}
                          </button>
                        </div>
                      )}

                      <div className="segments-bar">
                        {renderSegmentBars(skill.level, skill.maxLevel, skillColor, isMax)}
                      </div>
                    </div>

                    <div className="level-text">{tx("Lvl")}{' '}{skill.level}</div>

                    <div className="action-button-stack">
                      <button
                        className={`plus-button ${isBlockedByChecklist ? 'blocked-pulse' : ''}`}
                        onClick={() => handleTrainClick(skill, isBlockedByChecklist)}
                        disabled={isMax}
                        title={isBlockedByChecklist ? tx("Conclua as tasks pendentes para subir de nível!") : tx("Aumentar Nível (+XP)")}
                        style={{
                          '--plus-color': skillColor,
                          background: isMax
                            ? '#eab308'
                            : isBlockedByChecklist
                            ? '#334155'
                            : `linear-gradient(155deg, ${skillColor} 0%, #1d4ed8 100%)`
                        }}
                      >
                        {isMax ? '✓' : '+'}
                      </button>

                      {isMax && (
                        <button
                          type="button"
                          className="hide-skill-mini-btn"
                          onClick={() => { playSound('click'); toggleHideSkill(skill.id); }}
                          title={tx("Esconder habilidade completada")}
                        >
                          −
                        </button>
                      )}
                    </div>
                  </div>

                </div>
              );
            })}

            <button
              className="add-skill-button"
              onClick={() => { playSound('click'); setIsAddModalOpen(true); }}
            >
              {tx("+ Adicionar Nova Habilidade")}
            </button>
          </div>
          {/* PC e tablet: hábitos da semana ao lado das habilidades (fora do fluxo no PC largo) */}
          {/* some junto quando a setinha esconde as prévias */}
          {!mobileLayout && deskColumn && <HabitsMini />}
          {!mobileLayout && deskColumn && <RotinasMini />}
        </main>

      </div>

      {/* JANELA DE BUSCA (BUSCAR+) */}
      {/* Configurações vêm primeiro: as janelas abertas a partir delas
          (Pastas, Tema, Comandos...) sempre aparecem por cima */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        playSound={playSound}
        themeName={activeThemePreset.name}
        themeColor={activeThemePreset.color}
        boxColorType={boxColorType}
        setBoxColorType={setBoxColorType}
        linkSkillsByCategory={linkSkillsByCategory}
        setLinkSkillsByCategory={setLinkSkillsByCategory}
        onOpenTheme={() => setIsThemeModalOpen(true)}
        onOpenLayoutEditor={() => setIsLayoutEditorOpen(true)}
        onOpenFolders={() => setIsCategoryFilterModalOpen(true)}
        onOpenCommands={() => setIsCommandsModalOpen(true)}
        onExport={handleExportData}
        onImport={handleImportClick}
        onRestoreBytes={(bytes, label) => importBackupBytes(bytes, label)}
        backupBusy={backupBusy}
      />

      {backupReminder && (
        <div className="orbe-backup-remind" role="status">
          <span className="obr-ico" aria-hidden="true">💾</span>
          <div className="obr-text">
            <b>{lastBackupAt() ? tx('Faz {n} dias sem backup em arquivo', { n: daysSince(lastBackupAt()) }) : tx('Que tal fazer o primeiro backup?')}</b>
            <small>{tx('O ORBE-G já guarda cópias automáticas no aparelho, mas um arquivo no Drive, no PC ou num pen drive protege se o aparelho der problema.')}</small>
          </div>
          <div className="obr-btns">
            <button type="button" className="obr-btn primary" onClick={handleExportData} disabled={backupBusy}>
              {backupBusy ? `⏳ ${tx('Gerando…')}` : `⬇️ ${tx('Fazer backup agora')}`}
            </button>
            <button
              type="button"
              className="obr-btn"
              onClick={() => {
                snoozeReminder(3);
                setBackupReminder(false);
              }}
            >
              {tx('Lembrar depois')}
            </button>
          </div>
        </div>
      )}

      <UndoToast />
      <HeroMenu
        isOpen={isHeroMenuOpen}
        start={heroTab}
        onClose={() => setIsHeroMenuOpen(false)}
        nick={nickname}
        hero={hero}
        setHero={setHero}
        playSound={playSound}
      />

      {/* Sempre montado: antes ficava dentro das Configurações */}
      {/* No celular sem filtro de tipo: o Android apagava o .json (não reconhecia o tipo) e não deixava escolher */}
      <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept={isPhoneLike() ? undefined : '.zip,.json,application/zip,application/json'} onChange={handleFileChange} />

      {/* Escondida (não fechada) enquanto uma habilidade aberta pela busca é editada */}
      {isSearchOpen && !editingSkill && (
        <div className="modal-backdrop high-z-backdrop" onClick={() => { playSound('click'); setIsSearchOpen(false); }}>
          <div className="modal-window search-modal-window high-z-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3>{tx("Buscar Habilidade")}</h3>
              <button className="close-popup-btn" onClick={() => { playSound('click'); setIsSearchOpen(false); }}>✕</button>
            </div>

            <input
              type="text"
              className="search-input-field"
              placeholder={tx("Digite o nome da habilidade...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />

            <div className="search-results-list">
              {skills
                .filter((s) => (s.title || s.name || '').toLowerCase().includes(searchQuery.toLowerCase()))
                .map((skill) => {
                  const isMax = skill.level >= skill.maxLevel;
                  const skillColor = skill.color || '#3b82f6';
                  const nextLevelNumber = skill.level + 1;
                  const nextGoalText = skill.levelDescriptions?.[nextLevelNumber] || tx('Meta do Nível {n}', { n: nextLevelNumber });
                  const isHidden = hiddenSkillIds.includes(skill.id);

                  return (
                    <div
                      key={skill.id}
                      className={`skill-card compact-editor-card ${isMax ? 'gold-maxed' : ''}`}
                      style={getCardStyle(isMax, skillColor)}
                      onClick={() => {
                        playSound('click');
                        setEditingSkill({ ...skill });
                      }}
                    >
                      <button
                        type="button"
                        className="gear-button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playSound('click');
                          setEditingSkill({ ...skill });
                        }}
                      >
                        ⚙
                      </button>

                      <div className="skill-details">
                        <div className="skill-name">{skill.title || skill.name}</div>
                        <div className="skill-category">
                          {skill.category || tx("Geral")} {isHidden ? tx("(Oculta)") : ''}
                        </div>
                      </div>

                      <div className="segments-center-zone">
                        <div className="current-goal-title">
                          {isMax ? tx("Habilidade Dominada!") : nextGoalText}
                        </div>
                        <div className="segments-bar">
                          {renderSegmentBars(skill.level, skill.maxLevel, skillColor, isMax)}
                        </div>
                      </div>

                      <div className="level-text">{tx("Lvl")}{' '}{skill.level}</div>

                      <div className="editor-card-controls">
                        <button
                          type="button"
                          className="manage-edit-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            playSound('click');
                            setEditingSkill({ ...skill });
                          }}
                        >
                          {tx("Abrir")}
                        </button>
                      </div>
                    </div>
                  );
                })}

              {searchQuery && skills.filter((s) => (s.title || s.name || '').toLowerCase().includes(searchQuery.toLowerCase())).length === 0 && (
                <p className="no-colors-msg">{tx("Nenhuma habilidade encontrada.")}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MENU HACK REDISENHADO (CTRL + SHIFT + H) */}
      <HackMenu
        isOpen={isHackModalOpen}
        onClose={() => setIsHackModalOpen(false)}
        playSound={playSound}
        nickname={nickname}
        totalXp={totalXp}
        setExtraXp={setExtraXp}
        diamonds={diamonds}
        adjustDiamonds={adjustDiamonds}
        setDiamondsTo={setDiamondsTo}
        dailyMissions={dailyMissions}
        dailyRefreshesLeft={dailyRefreshesLeft}
        resetDailyMissionsHack={resetDailyMissionsHack}
        addExtraRefreshesHack={addExtraRefreshesHack}
        resetRefreshesCountHack={resetRefreshesCountHack}
        xpHistory={xpHistory}
        setXpHistory={setXpHistory}
        skills={skills}
        setSkills={setSkills}
        ask={ask}
        hackXpInput={hackXpInput}
        setHackXpInput={setHackXpInput}
        hackDiamondsInput={hackDiamondsInput}
        setHackDiamondsInput={setHackDiamondsInput}
      />

      {/* 📜 JANELA DE MISSÕES: Diárias + Marcos */}
      <MissionsPanel
        isOpen={isMissionsModalOpen}
        onClose={() => setIsMissionsModalOpen(false)}
        playSound={playSound}
        skills={skills}
        dailyMissions={dailyMissions}
        dailyMissionsQuota={dailyMissionsQuota}
        dailyRefreshesLeft={dailyRefreshesLeft}
        refreshDailyMissions={refreshDailyMissions}
        completeMission={completeMission}
        setMiniMissionInfo={setMiniMissionInfo}
        reorderDailyMissions={reorderDailyMissions}
        diamondLog={diamondLog}
        milestones={milestones}
        addMilestone={addMilestone}
        updateMilestone={updateMilestone}
        deleteMilestone={deleteMilestone}
        completeMilestone={completeMilestone}
        reopenMilestone={reopenMilestone}
        reorderMilestones={reorderMilestones}
        onOpenEditor={(t) => {
          setEditMissionsTab(t === 'marcos' ? 'marcos' : 'daily');
          setIsEditMissionsModalOpen(true);
        }}
        onOpenHistory={() => setIsMissionsHistoryModalOpen(true)}
      />

      {/* MODAL DE GERENCIAMENTO DE MINI MISSÕES COM TEMA DINÂMICO */}
      {isMiniMissionsModalOpen && editingSkill && (
        <div className="modal-backdrop high-z-backdrop" onClick={() => setIsMiniMissionsModalOpen(false)}>
          <div className="modal-window high-z-window" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header-row" style={{ justifyContent: 'space-between', width: '100%' }}>
              <h3>{tx("✉️ Mini Missões:")}{' '}{editingSkill.title || editingSkill.name}</h3>
              <button className="close-popup-btn" onClick={() => setIsMiniMissionsModalOpen(false)}>✕</button>
            </div>

            <div className="mini-mission-tabs-row" style={{ display: 'flex', gap: '0.5rem', margin: '1rem 0' }}>
              <button 
                className={`mini-tab-btn ${miniMissionsModalTab === 'list' ? 'active' : ''}`}
                onClick={() => setMiniMissionsModalTab('list')}
              >
                {tx("Ver Mini Missões (")}{editingSkill.miniMissions?.length || 0})
              </button>
              <button 
                className={`mini-tab-btn ${miniMissionsModalTab === 'assign' ? 'active' : ''}`}
                onClick={() => setMiniMissionsModalTab('assign')}
              >
                {tx("Adicionar Nova")}
              </button>
            </div>

            {miniMissionsModalTab === 'list' ? (
              <div className="mini-missions-scroll-list">
                {(!editingSkill.miniMissions || editingSkill.miniMissions.length === 0) ? (
                  <div style={{ textAlign: 'center', padding: '2rem 0', color: '#94a3b8', fontSize: '0.85rem' }}>
                    {tx("Nenhuma mini missão cadastrada para esta habilidade.")}
                  </div>
                ) : (
editingSkill.miniMissions.map((mm, idx) => {
  const isEditingThis = editingMiniIdx === idx;

  return (
    <div
      key={idx}
      className="mini-mission-row-item"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.8rem',
        padding: '0.65rem 0.8rem',
        background: 'rgba(0, 0, 0, 0.25)',
        border: '1px solid var(--theme-border, rgba(255, 255, 255, 0.1))',
        borderRadius: '8px',
        marginBottom: '0.5rem'
      }}
    >
      {/* 1. MODO EDITAR OU EXIBIR TEXTO DA MINI MISSÃO */}
      {isEditingThis ? (
        <input
          type="text"
          value={tempMiniText}
          onChange={(e) => setTempMiniText(e.target.value)}
          onBlur={() => handleSaveMiniEdit(idx, mm)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSaveMiniEdit(idx, mm);
            if (e.key === 'Escape') {
              setEditingMiniIdx(null);
              setTempMiniText('');
            }
          }}
          autoFocus
          style={{
            flex: 1,
            padding: '0.4rem 0.6rem',
            background: 'rgba(0, 0, 0, 0.5)',
            border: '1px solid var(--theme-accent, #38bdf8)',
            borderRadius: '6px',
            color: '#fff',
            fontSize: '0.88rem',
            outline: 'none'
          }}
        />
      ) : (
        <span
          onClick={() => {
            if (playSound) playSound('click');
            setEditingMiniIdx(idx);
            setTempMiniText(mm);
          }}
          title={tx("Clique diretamente para editar esta mini missão")}
          style={{
            fontSize: '0.9rem',
            color: '#f8fafc',
            cursor: 'pointer',
            flex: 1,
            wordBreak: 'break-word'
          }}
        >
          {mm}
        </span>
      )}

      {/* 📝 hábito que esta mini missão marca ao ser concluída */}
      <HabitLink m={{ skillId: editingSkill.id, text: mm }} />
      <MissionInfo
        skill={editingSkill}
        text={mm}
        onSave={(info) => {
          setMiniMissionInfo(editingSkill.id, mm, info);
          // a janela de edição da habilidade guarda uma cópia: atualiza também
          setEditingSkill((prev) => {
            if (!prev) return prev;
            const infos = { ...(prev.miniMissionInfos || {}) };
            if (String(info || '').trim()) infos[mm.trim()] = info;
            else delete infos[mm.trim()];
            return { ...prev, miniMissionInfos: infos };
          });
        }}
        playSound={playSound}
      />
      <button
        type="button"
        className="editor-remove-btn"
        onClick={async () => {
          setEditingMiniIdx(null);
          if (!(await ask({ title: tx("Excluir mini missão?"), message: `"${mm}"`, yes: tx("Excluir"), danger: true }))) return;
          if (playSound) playSound('delete');
          deleteMiniMissionFromSkill(editingSkill.id, idx);
          setEditingSkill((prev) => ({
            ...prev,
            miniMissions: (prev.miniMissions || []).filter((_, i) => i !== idx)
          }));
        }}
        title={tx("Excluir mini missão")}
      >
        ✕
      </button>
    </div>
  );
})
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', margin: '1rem 0' }}>
                <label style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>{tx("Digite a descrição da nova mini missão:")}</label>
                <input
                  type="text"
                  className="nickname-input"
                  style={{ width: '100%', textAlign: 'left', padding: '0.6rem', background: 'rgba(0, 0, 0, 0.4)', border: '1px solid var(--theme-border, #334155)', borderRadius: '6px', color: '#fff' }}
                  placeholder={tx("Ex: Fazer um esboço")}
                  value={newMiniMissionText}
                  onChange={(e) => setNewMiniMissionText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newMiniMissionText.trim()) {
                      addMiniMissionToSkill(editingSkill.id, newMiniMissionText.trim());
                      setEditingSkill(prev => ({
                        ...prev,
                        miniMissions: [...(prev.miniMissions || []), newMiniMissionText.trim()]
                      }));
                      setNewMiniMissionText('');
                      setMiniMissionsModalTab('list');
                    }
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  className="confirm-button"
                  onClick={() => {
                    if (newMiniMissionText.trim()) {
                      addMiniMissionToSkill(editingSkill.id, newMiniMissionText.trim());
                      setEditingSkill(prev => ({
                        ...prev,
                        miniMissions: [...(prev.miniMissions || []), newMiniMissionText.trim()]
                      }));
                      setNewMiniMissionText('');
                      setMiniMissionsModalTab('list');
                    }
                  }}
                >
                  {tx("Salvar e Atribuir Mini Missão")}
                </button>
              </div>
            )}

            <div className="modal-actions-bar" style={{ marginTop: '1rem' }}>
              <button className="confirm-button" onClick={() => setIsMiniMissionsModalOpen(false)}>
                {tx("Concluído")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GERENCIADOR DE PASTAS */}
      {isCategoryFilterModalOpen && (
        <div className="modal-backdrop layout-editor-modal-large" onClick={() => { playSound('click'); setIsCategoryFilterModalOpen(false); }}>
          <div className="modal-window layout-editor-modal-large" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '95vw', width: '1200px' }}>
            <div className="modal-header-row">
              <h3>{tx("Gerenciador de Pastas")}</h3>
              <button className="close-popup-btn" onClick={() => { playSound('click'); setIsCategoryFilterModalOpen(false); }}>×</button>
            </div>

            <p className="settings-description" style={{ marginBottom: '1rem' }}>
              {tx("Marque a")}{' '}<strong>{tx("caixa de seleção")}</strong>{' '}{tx("de cada pasta para deixar todas as suas habilidades visíveis ou não.")}
              <br />
              <strong>{tx("Arraste qualquer habilidade com o mouse")}</strong> {tx('ou')} <strong>{tx("pressione e segure o card no telemóvel")}</strong>{' '}{tx("para movê-la de pasta.")}
            </p>

            <div className="folder-manager-toolbar">
              <div className="folder-search-add-row">
                <input
                  type="text"
                  placeholder={tx("Pesquisar pasta ou habilidade...")}
                  value={folderSearchQuery}
                  onChange={(e) => setFolderSearchQuery(e.target.value)}
                  style={{ flex: 1, padding: '0.5rem 0.8rem', background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--theme-border, #334155)', borderRadius: '6px', color: '#fff' }}
                />
                <button
                  type="button"
                  className="confirm-button"
                  onClick={() => { playSound('click'); setNewFolderNameModalInput(''); setIsCreateFolderModalOpen(true); }}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  {tx("+ Criar Pasta")}
                </button>
              </div>

               <div className="folder-sort-container">
                <span style={{ fontSize: '0.85rem', color: '#94a3b8', fontWeight: 'bold' }}>{tx("Ordem das Pastas:")}</span>
                <select
                  value={folderSortOrder}
                  onChange={(e) => { playSound('click'); setFolderSortOrder(e.target.value); }}
                  style={{ padding: '0.45rem 0.8rem', borderRadius: '6px', background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--theme-border, #334155)', color: '#fff', fontSize: '0.85rem', cursor: 'pointer' }}
                >
                  <option value="default">{tx("Padrão")}</option>
                  <option value="a-z">{tx("A a Z (Alfabética)")}</option>
                  <option value="z-a">{tx("Z a A (Inversa)")}</option>
                  <option value="more-skills">{tx("Mais Habilidades")}</option>
                  <option value="less-skills">{tx("Menos Habilidades")}</option>
                  <option value="newest">{tx("Mais Novos")}</option>
                  <option value="oldest">{tx("Mais Antigos")}</option>
                </select>
              </div>
            </div>

            <div className="folders-horizontal-scroll-container">
              {filteredFoldersToRender.map((folderName) => {
                const folderSkills = skills.filter((s) => {
                  const isMatchFolder = (s.folder || 'Geral').trim() === folderName;
                  if (!isMatchFolder) return false;
                  if (!queryClean) return true;
                  const folderNameMatches = folderName.toLowerCase().includes(queryClean);
                  if (folderNameMatches) return true;
                  return (
                    (s.title || s.name || '').toLowerCase().includes(queryClean) ||
                    (s.category && s.category.toLowerCase().includes(queryClean))
                  );
                });

                const isFolderVisible = selectedFolderFilters.length === 0 || selectedFolderFilters.includes(folderName);
                const isDragOverThis = dragOverFolder === folderName;
                const isFolderBeingDragged = draggedFolderName === folderName;
                const isFolderDragTarget = dragOverFolderName === folderName && draggedFolderName !== folderName;

                return (
                  <div
                    key={folderName}
                    draggable={folderName !== 'Geral' && !draggedSkillId}
                    onDragStart={(e) => {
                      if (draggedSkillId) return;
                      setDraggedFolderName(folderName);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (draggedSkillId) {
                        setDragOverFolder(folderName);
                      } else if (draggedFolderName && draggedFolderName !== folderName) {
                        setDragOverFolderName(folderName);
                      }
                    }}
                    onDragLeave={() => {
                      if (draggedSkillId) {
                        setDragOverFolder(null);
                      } else {
                        setDragOverFolderName(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedSkillId) {
                        handleDropSkillToFolder(folderName);
                      } else if (draggedFolderName && draggedFolderName !== folderName) {
                        reorderFolders(draggedFolderName, folderName);
                      }
                      setDraggedFolderName(null);
                      setDragOverFolderName(null);
                    }}
                    onDragEnd={() => {
                      setDraggedFolderName(null);
                      setDragOverFolderName(null);
                    }}
                    style={{
                      flex: '0 0 290px',
                      background: isDragOverThis || isFolderDragTarget ? 'rgba(255, 255, 255, 0.08)' : 'var(--theme-modal-bg, #0e1626)',
                      border: isDragOverThis || isFolderDragTarget ? '2px dashed var(--theme-accent, #38bdf8)' : '1px solid var(--theme-border, #334155)',
                      borderRadius: '12px',
                      padding: '1rem',
                      display: 'flex',
                      flexDirection: 'column',
                      transition: 'all 0.2s ease',
                      boxShadow: isDragOverThis || isFolderDragTarget ? '0 0 15px rgba(56, 189, 248, 0.3)' : 'none',
                      opacity: isFolderBeingDragged ? 0.4 : 1,
                      cursor: folderName !== 'Geral' ? 'grab' : 'default'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem', borderBottom: '1px solid var(--theme-border, #334155)', paddingBottom: '0.6rem' }}>
                      {editingFolderName === folderName && folderName !== 'Geral' ? (
                        <input
                          type="text"
                          value={tempFolderNameInput}
                          onChange={(e) => setTempFolderNameInput(e.target.value)}
                          onBlur={() => handleRenameFolder(folderName, tempFolderNameInput)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleRenameFolder(folderName, tempFolderNameInput);
                            } else if (e.key === 'Escape') {
                              setEditingFolderName(null);
                            }
                          }}
                          autoFocus
                          style={{
                            fontSize: '0.9rem',
                            padding: '0.2rem 0.4rem',
                            background: 'rgba(0, 0, 0, 0.4)',
                            border: '1px solid var(--theme-accent, #38bdf8)',
                            borderRadius: '4px',
                            color: '#fff',
                            width: '120px'
                          }}
                        />
                      ) : (
                        <strong
                          onClick={() => {
                            if (folderName === 'Geral') return;
                            playSound('click');
                            setEditingFolderName(folderName);
                            setTempFolderNameInput(folderName);
                          }}
                          title={folderName === 'Geral' ? tx("Pasta Padrão") : tx("Clique para renomear esta pasta")}
                          style={{
                            fontSize: '1rem',
                            color: '#f8fafc',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '130px',
                            cursor: folderName === 'Geral' ? 'default' : 'pointer'
                          }}
                        >
                          {tx(folderName)} {folderName === 'Geral' ? tx("(Padrão)") : ''}
                        </strong>
                      )}

                      {deletingFolderName === folderName ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span style={{ fontSize: '0.78rem', color: '#f87171', fontWeight: 'bold' }}>{tx("Excluir?")}</span>
                          <button
                            type="button"
                            className="confirm-yes-btn"
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem', background: '#dc2626' }}
                            onClick={() => {
                              handleDeleteFolder(folderName);
                              setDeletingFolderName(null);
                            }}
                          >
                            {tx("Sim")}
                          </button>
                          <button
                            type="button"
                            className="confirm-no-btn"
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                            onClick={() => {
                              playSound('click');
                              setDeletingFolderName(null);
                            }}
                          >
                            {tx("Não")}
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          {folderName !== 'Geral' && (
                            <button
                              type="button"
                              className="delete-folder-icon-btn"
                              onClick={() => {
                                playSound('click');
                                setDeletingFolderName(folderName);
                              }}
                              title={tx('Excluir pasta "{name}"', { name: folderName })}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#ef4444',
                                fontSize: '0.95rem',
                                cursor: 'pointer',
                                padding: '0.1rem 0.3rem',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'background 0.2s, transform 0.1s'
                              }}
                            >
                              🗑️
                            </button>
                          )}

                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer', fontSize: '0.85rem', color: '#94a3b8', userSelect: 'none' }}>
                            <input
                              type="checkbox"
                              checked={isFolderVisible}
                              onChange={() => {
                                playSound('click');
                                if (selectedFolderFilters.length === 0) {
                                  const others = sortedAvailableFolders.filter((f) => f !== folderName);
                                  setSelectedFolderFilters(others);
                                } else {
                                  if (selectedFolderFilters.includes(folderName)) {
                                    const updated = selectedFolderFilters.filter((f) => f !== folderName);
                                    setSelectedFolderFilters(updated);
                                  } else {
                                    setSelectedFolderFilters([...selectedFolderFilters, folderName]);
                                  }
                                }
                              }}
                            />
                            <span>{tx("Visível")}</span>
                          </label>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenAddModalForFolder(folderName)}
                      style={{
                        width: '100%',
                        padding: '0.4rem 0.6rem',
                        marginBottom: '0.6rem',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px dashed var(--theme-accent, #38bdf8)',
                        borderRadius: '6px',
                        color: 'var(--theme-accent, #38bdf8)',
                        fontSize: '0.82rem',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.3rem'
                      }}
                    >
                      {tx("+ Habilidade")}
                    </button>

                    <div
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.6rem',
                        overflowY: 'auto',
                        maxHeight: '280px',
                        paddingRight: '0.2rem'
                      }}
                    >
{folderSkills.length === 0 ? (
  <div style={{ fontSize: '0.8rem', color: '#64748b', fontStyle: 'italic', textAlign: 'center', padding: '1rem 0' }}>
    {tx("Nenhuma habilidade nesta pasta...")}
  </div>
) : (
  folderSkills.map((sk) => {
    const isMax = sk.level >= sk.maxLevel;
    const skillColor = sk.color || '#3b82f6';

    return (
      <div
        key={sk.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          setDraggedSkillId(sk.id);
        }}
        onDragEnd={() => {
          setDraggedSkillId(null);
          setDragOverFolder(null);
        }}
        onTouchStart={(e) => handleCardTouchStart(e, sk, true)}
        onTouchEnd={handleCardTouchEndOrMove}
        onTouchMove={handleCardTouchEndOrMove}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          playSound('click');
          const pos = getClampedMenuPos(e.clientX, e.clientY, 200, 200);
          setFolderCardContextMenu({
            x: pos.x,
            y: pos.y,
            skill: sk
          });
        }}
        onClick={(e) => {
          if (e.target.closest('button') || e.target.closest('input')) return;
          playSound('click');
          // O Gerenciador de Pastas continua aberto por trás da edição
          setEditingSkill({ ...sk });
        }}
        className="skill-card"
        style={{
          ...getCardStyle(false, skillColor),
          borderColor: isMax ? '#facc15' : undefined,
          boxShadow: isMax ? '0 0 8px rgba(250, 204, 21, 0.4)' : 'none',
          padding: '0.6rem 0.8rem',
          cursor: 'pointer',
          userSelect: 'none',
          minHeight: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="skill-name" style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#f8fafc' }}>
            ⁞⁞ {sk.title || sk.name}
          </span>
          <span className="level-text" style={{ fontSize: '0.75rem' }}>
            {tx("Lvl")}{' '}{sk.level}/{sk.maxLevel}
          </span>
        </div>

        <div className="segments-center-zone" style={{ margin: 0 }}>
          <div className="segments-bar">
            {renderSegmentBars(sk.level, sk.maxLevel, skillColor, isMax)}
          </div>
        </div>

        <div style={{ fontSize: '0.75rem', opacity: 0.85, color: 'var(--theme-accent, #38bdf8)' }}>
          {tx("Cat:")}{' '}{sk.category || tx("Geral")}
        </div>
      </div>
    );
  })
)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="modal-actions-bar" style={{ marginTop: '1rem', position: 'relative' }}>
              <button
                type="button"
                className="cancel-button"
                onClick={() => {
                  playSound('click');
                  const areAllVisible =
                    !selectedFolderFilters.includes('__NONE__') &&
                    (selectedFolderFilters.length === 0 ||
                      sortedAvailableFolders.every((f) => selectedFolderFilters.includes(f)));

                  if (areAllVisible) {
                    setSelectedFolderFilters(['__NONE__']);
                  } else {
                    setSelectedFolderFilters([]);
                  }
                }}
              >
                {!selectedFolderFilters.includes('__NONE__') &&
                (selectedFolderFilters.length === 0 ||
                  sortedAvailableFolders.every((f) => selectedFolderFilters.includes(f)))
                  ? tx("Ocultar Todas as Pastas")
                  : tx("Mostrar Todas as Pastas")}
              </button>

              <div className="custom-folder-dropdown-container" style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="folder-list-select-btn"
                  onClick={() => {
                    playSound('click');
                    setIsFolderDropdownOpen((prev) => !prev);
                  }}
                >
                  {tx("📁 Lista de Pastas ▾")}
                </button>

                {isFolderDropdownOpen && (
                  <>
                    <div
                      className="dropdown-overlay-backdrop"
                      onClick={() => setIsFolderDropdownOpen(false)}
                      style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100vw',
                        height: '100vh',
                        zIndex: 99990,
                        background: 'transparent'
                      }}
                    />
                    <div
                      className="custom-folder-dropdown-menu"
                      style={{
                        position: 'absolute',
                        bottom: '100%',
                        left: 0,
                        marginBottom: '0.5rem',
                        background: '#1e293b',
                        border: '1px solid var(--theme-border, #334155)',
                        borderRadius: '8px',
                        boxShadow: '0 10px 25px rgba(0, 0, 0, 0.5)',
                        maxHeight: '260px',
                        overflowY: 'auto',
                        width: '220px',
                        zIndex: 99991,
                        display: 'flex',
                        flexDirection: 'column',
                        padding: '0.4rem 0'
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {sortedAvailableFolders.map((fName) => {
                        const isVisible =
                          !selectedFolderFilters.includes('__NONE__') &&
                          (selectedFolderFilters.length === 0 || selectedFolderFilters.includes(fName));

                        return (
                          <div
                            key={fName}
                            className="custom-folder-dropdown-item"
                            onClick={() => {
                              playSound('click');
                              if (selectedFolderFilters.length === 0) {
                                const others = sortedAvailableFolders.filter((f) => f !== fName);
                                setSelectedFolderFilters(others.length === 0 ? ['__NONE__'] : others);
                              } else if (selectedFolderFilters.includes('__NONE__')) {
                                setSelectedFolderFilters([fName]);
                              } else {
                                if (selectedFolderFilters.includes(fName)) {
                                  const updated = selectedFolderFilters.filter((f) => f !== fName);
                                  setSelectedFolderFilters(updated.length === 0 ? ['__NONE__'] : updated);
                                } else {
                                  setSelectedFolderFilters([...selectedFolderFilters, fName]);
                                }
                              }
                            }}
                            style={{
                              padding: '0.55rem 0.9rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.6rem',
                              color: '#f1f5f9',
                              fontSize: '0.85rem',
                              fontWeight: isVisible ? 'bold' : 'normal',
                              cursor: 'pointer',
                              userSelect: 'none',
                              transition: 'background 0.15s ease'
                            }}
                          >
                            <span style={{ fontSize: '1rem', color: isVisible ? 'var(--theme-accent, #38bdf8)' : '#64748b' }}>
                              {isVisible ? '☑' : '☐'}
                            </span>
                            <span>{tx(fName)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                className="confirm-button"
                onClick={() => {
                  playSound('click');
                  setIsFolderDropdownOpen(false);
                  setIsCategoryFilterModalOpen(false);
                }}
              >
                {tx("Concluído")}
              </button>
            </div>
          </div>
        </div>
      )}

      {isCreateFolderModalOpen && (
        <div className="modal-backdrop high-z-backdrop" onClick={() => { playSound('click'); setIsCreateFolderModalOpen(false); }}>
          <form className="modal-window high-z-window" onSubmit={handleConfirmCreateFolderModal} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div className="modal-header-row">
              <h3>{tx("Criar Nova Pasta")}</h3>
              <button type="button" className="close-popup-btn" onClick={() => { playSound('click'); setIsCreateFolderModalOpen(false); }}>×</button>
            </div>

            <div className="field-group" style={{ margin: '1rem 0' }}>
              <label>{tx("Nome da Pasta")}</label>
              <input
                type="text"
                placeholder={tx("Ex: Projetos, Design, Livros...")}
                value={newFolderNameModalInput}
                onChange={(e) => setNewFolderNameModalInput(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="modal-actions-bar">
              <button
                type="button"
                className="cancel-button"
                onClick={() => { playSound('click'); setIsCreateFolderModalOpen(false); }}
              >
                {tx("Cancelar")}
              </button>
              <button type="submit" className="confirm-button">
                {tx("Criar Pasta")}
              </button>
            </div>
          </form>
        </div>
      )}

      {folderCardContextMenu && (
        <>
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              zIndex: 99998,
              background: 'transparent'
            }}
            onClick={() => setFolderCardContextMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setFolderCardContextMenu(null);
            }}
          />
          <div
            className="custom-context-menu"
            style={{
              top: folderCardContextMenu.y,
              left: folderCardContextMenu.x,
              zIndex: 99999,
              minWidth: '200px'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '0.6rem 0.8rem', fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--theme-accent, #38bdf8)', borderBottom: '1px solid var(--theme-border, #334155)' }}>
              {tx("Mover \"")}{folderCardContextMenu.skill.title || folderCardContextMenu.skill.name}{tx("\" para:")}
            </div>
            <div style={{ maxHeight: '180px', overflowY: 'auto' }}>
              {sortedAvailableFolders.map((fName) => {
                const isCurrent = (folderCardContextMenu.skill.folder || 'Geral') === fName;
                return (
                  <button
                    key={fName}
                    type="button"
                    className="context-menu-item"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontWeight: isCurrent ? 'bold' : 'normal',
                      color: isCurrent ? '#34d399' : '#f8fafc'
                    }}
                    onClick={() => {
                      playSound('train');
                      moveSkillToFolder(folderCardContextMenu.skill.id, fName);
                      setFolderCardContextMenu(null);
                    }}
                  >
                    <span>{tx(fName)}</span>
                    {isCurrent && <span>✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {globalContextMenu && (
        <>
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              zIndex: 99998,
              background: 'transparent'
            }}
            onClick={() => setGlobalContextMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setGlobalContextMenu(null);
            }}
          />
          <div
            className="custom-context-menu"
            style={{ top: globalContextMenu.y, left: globalContextMenu.x, zIndex: 99999, minWidth: '220px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="context-menu-item"
              onClick={() => {
                playSound('click');
                setIsAddModalOpen(true);
                setGlobalContextMenu(null);
              }}
            >
              {tx("Criar Nova Habilidade")}
            </button>
            <button
              type="button"
              className="context-menu-item"
              onClick={() => {
                playSound('click');
                setIsLayoutEditorOpen(true);
                setGlobalContextMenu(null);
              }}
            >
              {tx("Organizar Habilidades e Ocultas")}
            </button>
            <button
              type="button"
              className="context-menu-item"
              onClick={() => {
                playSound('click');
                setIsCategoryFilterModalOpen(true);
                setGlobalContextMenu(null);
              }}
            >
              {tx("Gerenciador de Pastas")}
            </button>
            <button
              type="button"
              className="context-menu-item"
              onClick={() => {
                playSound('click');
                setGlobalContextMenu(null);
                pasteSticker();
              }}
            >
              {tx("Colar figurinha")}
            </button>
            <button
              type="button"
              className="context-menu-item"
              onClick={() => {
                playSound('click');
                setGlobalContextMenu(null);
                setStickerLayoutsOpen(true);
              }}
            >
              {tx("Layouts de figurinhas")} <small style={{ opacity: 0.6 }}>{tx('Shift+F')}</small>
            </button>
            {hasStickers() && (
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  playSound('click');
                  setGlobalContextMenu(null);
                  setStickerEditing(true);
                }}
              >
                {tx("Mexer nas figurinhas")}
              </button>
            )}
          </div>
        </>
      )}

      <XpPanel
        open={isXpHistoryModalOpen}
        onClose={() => setIsXpHistoryModalOpen(false)}
        playSound={playSound}
        xpHistory={xpHistory}
        totalXp={totalXp}
        playerLevel={playerLevel}
        rank={getRankTitle(playerLevel)}
        progress={currentXpProgress}
        needed={xpNeededForNext}
        onOpenLevels={() => {
          setIsXpHistoryModalOpen(false);
          setIsLevelInfoModalOpen(true);
        }}
      />

      {isMailModalOpen && (
        <div className="modal-backdrop high-z-backdrop" onClick={() => { playSound('click'); setIsMailModalOpen(false); }}>
          <div className="modal-window high-z-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3>{tx("✉️ Cartas de Transferência Recebidas")}</h3>
              <button className="close-popup-btn" onClick={() => { playSound('click'); setIsMailModalOpen(false); }}>×</button>
            </div>

            {(!pendingTransfers || pendingTransfers.length === 0) ? (
              <p className="no-colors-msg" style={{ margin: '1.5rem 0' }}>{tx("Sua caixa de entrada está vazia. Nenhuma transferência pendente!")}</p>
            ) : (
              <div className="levels-table-container" style={{ maxHeight: '350px', overflowY: 'auto' }}>
                {pendingTransfers.map((item) => (
                  <div key={item.id} className="profile-transfer-inline-box" style={{ margin: '0.6rem 0' }}>
                    <div className="transfer-header-row">
                      <span className="transfer-title">
                        {tx("✉ Transferência enviada por")}{' '}<strong>"{item.sourceName}"</strong>
                      </span>
                    </div>

                    <div className="transfer-type-options" style={{ padding: '0.5rem 0' }}>
                      {item.mode === 'all' ? (
                        <p className="transfer-info-notice">
                          📦 <strong>{tx("Habilidades + XP:")}</strong> {item.skills?.length || 0}{' '}{tx("habilidade(s) (")}{item.xpAmount}{' '}{tx("XP acumulado) serão transferidas para seu perfil.")}
                        </p>
                      ) : (
                        <p className="transfer-info-notice">
                          ⚡ <strong>{tx("Apenas XP:")}</strong>{' '}{tx("Você receberá")}{' '}<strong>+{item.xpAmount}{' '}{tx("XP")}</strong>{' '}{tx("diretamente na sua conta.")}
                        </p>
                      )}

                      <div className="transfer-actions-row" style={{ marginTop: '0.8rem' }}>
                        <button
                          type="button"
                          className="confirm-yes-btn"
                          onClick={() => {
                            playSound('train');
                            confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
                            acceptTransfer(item.id);
                          }}
                        >
                          {tx("✓ Aceitar Transferência")}
                        </button>
                        <button
                          type="button"
                          className="confirm-no-btn"
                          onClick={() => {
                            playSound('delete');
                            rejectTransfer(item.id);
                          }}
                        >
                          {tx("✕ Recusar")}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="modal-actions-bar">
              <button className="confirm-button" onClick={() => { playSound('click'); setIsMailModalOpen(false); }}>
                {tx("Fechar")}
              </button>
            </div>
          </div>
        </div>
      )}

      {isProfileModalOpen && (
        <ProfilesWindow
          profiles={profiles}
          activeProfileId={activeProfileId}
          getProfileStats={getProfileStats}
          onSwitch={(id) => switchProfile(id)}
          onCreate={(name, av) => createProfile(name, av)}
          onDelete={(id) => deleteProfile(id)}
          onUpdate={(id, patch) => updateProfile(id, patch)}
          sendTransferRequest={sendTransferRequest}
          playSound={playSound}
          onClose={() => {
            setDeletingProfileId(null);
            setTransferSourceId(null);
            setIsProfileModalOpen(false);
          }}
        />
      )}

      {isNewProfileModalOpen && (
        <div className="modal-backdrop high-z-backdrop" onClick={() => { playSound('click'); setIsNewProfileModalOpen(false); }}>
          <form className="modal-window high-z-window" onSubmit={handleCreateNewProfile} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3>{tx("Criar Novo Perfil")}</h3>
              <button className="close-popup-btn" onClick={() => { playSound('click'); setIsNewProfileModalOpen(false); }}>×</button>
            </div>

            <div className="field-group">
              <label>{tx("Nome do Perfil")}</label>
              <input
                type="text"
                placeholder={tx("Ex: Novo Herói, Trabalho, Estudo...")}
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="field-group">
              <label>{tx("Emoji do Perfil")}</label>
              <div
                className="new-profile-emoji-select"
                onClick={() => { playSound('click'); setIsNewProfileEmojiPickerOpen(true); }}
                title={tx("Clique para escolher o ícone")}
              >
                <span className="emoji-display">{newProfileAvatar}</span>
                <span className="emoji-change-label">{tx("Ícone")}</span>
              </div>
            </div>

            <div className="modal-actions-bar">
              <button
                type="button"
                className="cancel-button"
                onClick={() => { playSound('click'); setIsNewProfileModalOpen(false); }}
              >
                {tx("Cancelar")}
              </button>
              <button type="submit" className="confirm-button">
                {tx("Criar Perfil")}
              </button>
            </div>
          </form>
        </div>
      )}

      {isNewProfileEmojiPickerOpen && (
        <div className="modal-backdrop high-z-backdrop" onClick={() => { playSound('click'); setIsNewProfileEmojiPickerOpen(false); }}>
          <div onClick={(e) => e.stopPropagation()} className="high-z-window">
            <EmojiPicker
              onEmojiClick={(emojiData) => {
                playSound('click');
                setNewProfileAvatar(emojiData.emoji);
                setIsNewProfileEmojiPickerOpen(false);
              }}
              theme="dark"
              searchPlaceHolder={tx("Buscar emoji...")}
            />
          </div>
        </div>
      )}

      {isEmojiPickerOpen && (
        <div className="modal-backdrop" onClick={() => { playSound('click'); setIsEmojiPickerOpen(false); }}>
          <div onClick={(e) => e.stopPropagation()}>
            <EmojiPicker
              onEmojiClick={handleEmojiClick}
              theme="dark"
              searchPlaceHolder={tx("Buscar emoji...")}
            />
          </div>
        </div>
      )}

      {/* MODAL CONFIGURAÇÕES E DADOS (PADRONIZADO COM 1 COR ÚNICA DE BOTÕES) */}
      <CommandsModal
        isOpen={isCommandsModalOpen}
        onClose={() => setIsCommandsModalOpen(false)}
        playSound={playSound}
      />

      <LevelsPanel
        open={isLevelInfoModalOpen}
        onClose={() => setIsLevelInfoModalOpen(false)}
        playSound={playSound}
        playerLevel={playerLevel}
        progress={currentXpProgress}
        needed={xpNeededForNext}
        xpFor={getXpNeededForLevel}
      />

      {/* MENU CONTEXTUAL DE HABILIDADE (CLIQUE DIREITO) */}
      {contextMenu && (
        <>
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              zIndex: 99998,
              background: 'transparent'
            }}
            onClick={() => setContextMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu(null);
            }}
          />
          <div
            className="custom-context-menu"
            style={{ top: contextMenu.y, left: contextMenu.x, zIndex: 99999 }}
            onClick={(e) => e.stopPropagation()}
          >
            <>
                <button
                  type="button"
                  className="context-menu-item"
                  onClick={() => {
                    playSound('click');
                    setEditingSkill({ ...contextMenu.skill });
                    setContextMenu(null);
                  }}
                >
                  {tx("Editar Habilidade")}
                </button>
                <button
                  type="button"
                  className="context-menu-item"
                  onClick={() => {
                    playSound('click');
                    toggleHideSkill(contextMenu.skill.id);
                    setContextMenu(null);
                  }}
                >
                  {tx("Ocultar Habilidade")}
                </button>
                <button
                  type="button"
                  className="context-menu-item delete-item"
                  onClick={async () => {
                    playSound('click');
                    const skill = contextMenu.skill;
                    setContextMenu(null);
                    if (!(await ask({ title: tx("Excluir a habilidade?"), message: `"${skill.title}"`, yes: tx("Excluir"), danger: true }))) return;
                    playSound('delete');
                    deleteSkill(skill.id);
                  }}
                >
                  {tx("Excluir Habilidade")}
                </button>
            </>
          </div>
        </>
      )}

      {/* ORGANIZAR HABILIDADES (antigos "Editor de layout" + "Habilidades e ocultas") */}
      {isLayoutEditorOpen && (
        <SkillsManager
          skills={skills}
          hiddenSkillIds={hiddenSkillIds}
          folders={sortedAvailableFolders}
          linkSkillsByCategory={linkSkillsByCategory}
          applySkillLayout={applySkillLayout}
          playSound={playSound}
          onClose={() => setIsLayoutEditorOpen(false)}
          onEdit={(skill) => setEditingSkill({ ...skill })}
          onMissions={(skill) => {
            setEditingSkill(skill);
            setMiniMissionsModalTab('list');
            setIsMiniMissionsModalOpen(true);
          }}
        />
      )}

      <ColorDeckModal
        isOpen={isCustomColorModalOpen}
        onClose={() => setIsCustomColorModalOpen(false)}
        playSound={playSound}
        pickedColor={pickedColorHex}
        setPickedColor={setPickedColorHex}
        colorName={newColorName}
        setColorName={setNewColorName}
        currentColor={colorPickerTarget === 'editing' ? editingSkill?.color : newColor}
        presetDecks={PRESET_DECKS}
        activeDeckId={activeDeckId}
        setActiveDeckId={setActiveDeckId}
        customDeck={customColorDeck}
        onAddCustom={addCustomColorToDeck}
        onRemoveCustom={removeCustomColorFromDeck}
        onApply={handleApplyCustomColorDirectly}
      />

      <ThemeModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        playSound={playSound}
        nickname={nickname}
        currentTheme={currentTheme}
        setCurrentTheme={setCurrentTheme}
        customThemes={customThemes}
        setCustomThemes={setCustomThemes}
        favoriteThemes={favoriteThemes}
        setFavoriteThemes={setFavoriteThemes}
      />

      {activeTasksSkill && (
        <div className="modal-backdrop" onClick={() => { playSound('click'); setActiveTasksSkill(null); }}>
          <div className="modal-window tasks-modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3>{tx("Tasks para alcançar o Nível")}{' '}{activeTasksSkill.level + 1}</h3>
              <button className="close-popup-btn" onClick={() => { playSound('click'); setActiveTasksSkill(null); }}>×</button>
            </div>

            <div className="tasks-modal-list">
              {(activeTasksSkill.levelTasks?.[activeTasksSkill.level + 1] || []).map((task) => (
                <label key={task.id} className="tasks-modal-item">
                  <input
                    type="checkbox"
                    checked={task.done}
                    disabled={Boolean(task.book)}
                    title={task.book ? tx('Concluída sozinha pelo livro') : undefined}
                    onChange={() => {
                      if (task.book) return;
                      playSound('click');
                      toggleChecktask(activeTasksSkill.id, activeTasksSkill.level + 1, task.id);
                      setActiveTasksSkill((prev) => {
                        const lvl = prev.level + 1;
                        const updatedTasks = (prev.levelTasks?.[lvl] || []).map((t) =>
                          t.id === task.id ? { ...t, done: !t.done } : t
                        );
                        return {
                          ...prev,
                          levelTasks: { ...prev.levelTasks, [lvl]: updatedTasks }
                        };
                      });
                    }}
                  />
                  <span className={task.done ? 'done-text' : ''}>{task.text || tx("Sem descrição")}</span>
                  {task.book && <BookTaskBadge link={task.book} onClick={() => {}} />}
                </label>
              ))}
            </div>

            <div className="modal-actions-bar">
              <button className="confirm-button" onClick={() => { playSound('click'); setActiveTasksSkill(null); }}>
                {tx("Concluído")}
              </button>
            </div>
          </div>
        </div>
      )}

      {isAddModalOpen && (
        <div className="modal-backdrop" onClick={() => { playSound('click'); setIsAddModalOpen(false); }}>
          <form className="modal-window" onSubmit={handleCreateSkill} onClick={(e) => e.stopPropagation()}>
            <h3>{tx("Criar Nova Habilidade")}</h3>
            <input
              type="text"
              placeholder={tx("Nome da habilidade")}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              autoFocus
              required
            />
            <input
              type="text"
              placeholder={tx("Categoria (ex: Idiomas, Programação)")}
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            />

            <div className="field-group">
              <label>{tx("Adicionar em Pasta:")}</label>
              {!isCreatingFolderInModal ? (
                <select
                  value={newFolderSelect}
                  onChange={(e) => {
                    playSound('click');
                    if (e.target.value === '__CREATE_NEW__') {
                      setIsCreatingFolderInModal(true);
                      setNewCustomFolderInput('');
                    } else {
                      setNewFolderSelect(e.target.value);
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.8rem',
                    borderRadius: '6px',
                    background: 'rgba(0, 0, 0, 0.3)',
                    border: '1px solid var(--theme-border, #334155)',
                    color: '#fff',
                    fontSize: '0.9rem',
                    cursor: 'pointer'
                  }}
                >
                  {sortedAvailableFolders.map((f) => (
                    <option key={f} value={f}>
                      {tx(f)} {f === 'Geral' ? tx("(Padrão)") : ''}
                    </option>
                  ))}
                  <option value="__CREATE_NEW__">{tx("+ Criar Nova Pasta...")}</option>
                </select>
              ) : (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    type="text"
                    placeholder={tx("Nome da nova pasta...")}
                    value={newCustomFolderInput}
                    onChange={(e) => setNewCustomFolderInput(e.target.value)}
                    autoFocus
                    required
                  />
                  <button
                    type="button"
                    className="cancel-button"
                    style={{ padding: '0.4rem 0.7rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                    onClick={() => {
                      playSound('click');
                      setIsCreatingFolderInModal(false);
                      setNewFolderSelect('Geral');
                    }}
                  >
                    {tx("Voltar")}
                  </button>
                </div>
              )}
            </div>

            <div className="field-group">
              <label>{tx("Níveis Máximos:")}</label>
              <div className="level-input-preset-row">
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={newMaxLevel}
                  onChange={(e) => setNewMaxLevel(Number(e.target.value))}
                  required
                />
                <select
                  className="preset-level-dropdown"
                  value={LEVEL_PRESETS.includes(newMaxLevel) ? newMaxLevel : ''}
                  onChange={(e) => {
                    playSound('click');
                    if (e.target.value) setNewMaxLevel(Number(e.target.value));
                  }}
                >
                  <option value="" disabled>{tx("Presets Nível...")}</option>
                  {LEVEL_PRESETS.map((num) => (
                    <option key={num} value={num}>
                      {num}{' '}{tx("Níveis")}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field-group">
              <label>{tx("Cor Temática:")}</label>
              <div className="color-selector">
                {activeDeckColors.map((c) => (
                  <button
                    type="button"
                    key={c.hex}
                    className={`color-dot ${newColor === c.hex ? 'selected' : ''}`}
                    style={{ backgroundColor: c.hex }}
                    onClick={() => { playSound('click'); setNewColor(c.hex); }}
                    title={`${c.name || 'Cor'} (${c.hex})`}
                  />
                ))}

                <button
                  type="button"
                  className="add-custom-color-dot-btn"
                  onClick={() => handleOpenColorPickerModal('new', newColor)}
                  title={tx("Abrir gerenciador de cores e decks")}
                >
                  +
                </button>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={() => { playSound('click'); setIsAddModalOpen(false); }}
              >
                {tx("Cancelar")}
              </button>
              <button type="submit" className="confirm-button">
                {tx("Adicionar")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL DE EDIÇÃO DE HABILIDADE */}
      <Espelho />
      <Estudos />
      <ReleaseNotes />
      <MobileHub />

      {certEditor && (() => {
        const fromEdit = certEditor.fromEdit && editingSkill;
        const sk = fromEdit ? editingSkill : skills.find((x) => x.id === certEditor.skillId);
        if (!sk) return null;
        return (
          <CertificateEditor
            skill={sk}
            celebrate={certEditor.celebrate}
            onClose={() => setCertEditor(null)}
            onChange={(next) => {
              // o certificado é salvo na hora (mesmo se a janela da habilidade for fechada no ✕)
              const stored = skills.find((x) => x.id === next.id);
              if (stored) updateSkill(next.id, { ...stored, certificate: next.certificate });
              if (fromEdit) setEditingSkill((prev) => (prev ? { ...prev, certificate: next.certificate } : prev));
              window.dispatchEvent(new Event('orbe-cert-changed'));
            }}
          />
        );
      })()}

      {editingSkill && (
        <div className="modal-backdrop" onClick={() => handleSaveEdit()}>
          <form
            ref={skillWinRef}
            className={`modal-window full-screen-edit ${skillFull && !isMobileUi ? 'skill-win-full' : ''} ${skillWin.style && !skillFull ? 'skill-win-floating' : ''}`}
            style={skillFull ? undefined : skillWin.style}
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="modal-header-row skill-win-bar"
              onPointerDown={(e) => {
                if (!skillFull) skillWin.start(e, 'move', skillWinRef.current);
              }}
              onDoubleClick={(e) => {
                if (isMobileUi || e.target.closest('button, input, select, textarea')) return;
                setSkillFull((v) => !v);
              }}
              title={isMobileUi ? undefined : skillFull ? tx('Duplo clique: tamanho normal') : tx('Arraste para mover · duplo clique: tela cheia')}
            >
              <h2>{tx("Editar Habilidade:")}{' '}{editingSkill.title || editingSkill.name}</h2>
<div className="header-action-row-right">
  <button
    type="button"
    className="delete-btn"
    onClick={() => {
      playSound('delete');
      deleteSkill(editingSkill.id);
      setEditingSkill(null);
    }}
  >
    {tx("Excluir Habilidade")}
  </button>

  {!isMobileUi && (
    <button
      type="button"
      className="skill-size-btn"
      onClick={() => {
        playSound('click');
        setSkillFull((v) => !v);
      }}
      title={skillFull ? tx('Tamanho normal') : tx('Tela cheia')}
      aria-label={skillFull ? tx('Tamanho normal') : tx('Tela cheia')}
    >
      {skillFull ? (
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7.5 3v4.5H3M12.5 3v4.5H17M7.5 17v-4.5H3M12.5 17v-4.5H17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
      ) : (
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3 7.5V3h4.5M17 7.5V3h-4.5M3 12.5V17h4.5M17 12.5V17h-4.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
      )}
    </button>
  )}
  <button
    type="button"
    className="close-modal-x-btn"
    onClick={() => {
      playSound('click');
      setEditingSkill(null);
    }}
    title={tx("Fechar")}
  >
    ✕
  </button>
</div>
            </div>

            <div className="horizontal-info-bar">
              {/* Identidade: nome, mini missões e categoria */}
              <div className="control-box ep-card ep-identity">
                <div className="ep-field-col">
                  <label className="lp-label" htmlFor="ep-skill-name">{tx("Nome da habilidade")}</label>
                  <div className="ep-row">
                    <div className="ep-input-wrap">
                      <span className="ep-color-dot" style={{ background: editingSkill.color || '#3b82f6' }} aria-hidden="true" />
                      <input
                        id="ep-skill-name"
                        className="ep-input"
                        type="text"
                        value={editingSkill.title || editingSkill.name || ''}
                        onChange={(e) => setEditingSkill({ ...editingSkill, title: e.target.value, name: e.target.value })}
                        placeholder={tx("Ex.: Violão, Inglês, Corrida…")}
                        required
                      />
                    </div>
                    <button
                      type="button"
                      className="ep-chip-btn mini-missions-envelope-btn"
                      onClick={() => {
                        playSound('click');
                        setMiniMissionsModalTab('list');
                        setIsMiniMissionsModalOpen(true);
                      }}
                      title={tx("Gerenciar Mini Missões")}
                    >
                      ✉ <span>{tx("Missões")}</span>
                      {(editingSkill.miniMissions || []).length > 0 && <b className="ep-count">{(editingSkill.miniMissions || []).length}</b>}
                    </button>
                  </div>
                </div>
                <div className="ep-field-col">
                  <label className="lp-label" htmlFor="ep-skill-cat">{tx("Categoria")}</label>
                  <div className="ep-row">
                    <div className="ep-input-wrap">
                      <input
                        id="ep-skill-cat"
                        className="ep-input"
                        type="text"
                        list="ep-categories"
                        value={editingSkill.category || ''}
                        onChange={(e) => setEditingSkill({ ...editingSkill, category: e.target.value })}
                        placeholder={tx("Geral")}
                      />
                      <datalist id="ep-categories">
                        {[...new Set(skills.map((s) => (s.category || '').trim()).filter(Boolean))].map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </div>
                    <button
                      type="button"
                      className="ep-chip-btn link-new-skill-btn"
                      onClick={handleLinkNewSkillInSameCategory}
                      title={tx("Criar outra habilidade com esta mesma categoria")}
                    >
                      ＋ <span>{tx("Nova nesta categoria")}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Organização e visual: pasta e cor */}
              <div className="control-box ep-card ep-style">
                <div className="ep-field-col">
                  <label className="lp-label" htmlFor="ep-skill-folder">{tx("Pasta")}</label>
                  <div className="ep-input-wrap ep-select-wrap">
                    <select
                      id="ep-skill-folder"
                      className="ep-input"
                      value={editingSkill.folder || 'Geral'}
                      onChange={(e) => setEditingSkill({ ...editingSkill, folder: e.target.value })}
                    >
                      {sortedAvailableFolders.map((f) => (
                        <option key={f} value={f}>{tx(f)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="ep-field-col">
                  <label className="lp-label">{tx("Cor")}</label>
                  <div className="ep-colors color-selector">
                    {activeDeckColors.map((c) => (
                      <button
                        type="button"
                        key={c.hex}
                        className={`color-dot ep-dot ${editingSkill.color === c.hex ? 'selected' : ''}`}
                        style={{ backgroundColor: c.hex }}
                        onClick={() => { playSound('click'); setEditingSkill({ ...editingSkill, color: c.hex }); }}
                        title={`${c.name || 'Cor'} (${c.hex})`}
                        aria-pressed={editingSkill.color === c.hex}
                      />
                    ))}
                    <button
                      type="button"
                      className="add-custom-color-dot-btn ep-dot-add"
                      onClick={() => handleOpenColorPickerModal('editing', editingSkill.color)}
                      title={tx("Abrir gerenciador de cores e decks")}
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="ep-field-col">
                  <label className="lp-label">{tx("Certificado")}</label>
                  <button
                    type="button"
                    className={`ep-chip-btn ep-cert-btn ${certOf(editingSkill).enabled ? 'on' : ''}`}
                    onClick={() => { playSound('click'); setCertEditor({ skillId: editingSkill.id, fromEdit: true }); }}
                    title={tx("Gerar um certificado desta habilidade (nome, datas, modelo…)")}
                  >
                    🎓 {certOf(editingSkill).issuedAt ? tx('Emitido · ver') : certOf(editingSkill).enabled ? tx('Ligado · personalizar') : tx('Configurar')}
                  </button>
                </div>
              </div>

              {/* Nível: concluídos e máximo no mesmo quadro (segure − / + para repetir) */}
              <div className="control-box level-panel">
                <div className="lp-row">
                  <div className="lp-col">
                    <span className="lp-label">{tx("Concluídos")}</span>
                    <div className="lp-stepper">
                      <button
                        type="button"
                        className="lp-btn"
                        disabled={editingSkill.level <= 0}
                        onMouseDown={() => startHoldAction(() => {
                          playSound('click');
                          downgradeSkill(editingSkill.id);
                          setEditingSkill((prev) => ({ ...prev, level: Math.max(0, prev.level - 1) }));
                        })}
                        onMouseUp={stopHold}
                        onMouseLeave={stopHold}
                        onTouchStart={() => startHoldAction(() => {
                          playSound('click');
                          downgradeSkill(editingSkill.id);
                          setEditingSkill((prev) => ({ ...prev, level: Math.max(0, prev.level - 1) }));
                        })}
                        onTouchEnd={stopHold}
                        title={tx("Diminuir nível")}
                        aria-label={tx("Diminuir nível")}
                      >
                        −
                      </button>
                      <span className="lp-value">
                        <small>{tx("Lvl")}</small>
                        {editingSkill.level}
                      </span>
                      <button
                        type="button"
                        className="lp-btn"
                        disabled={editingSkill.level >= editingSkill.maxLevel}
                        onMouseDown={() => startHoldAction(() => {
                          playSound('train');
                          trainSkill(editingSkill.id);
                          setEditingSkill((prev) => ({ ...prev, level: Math.min(prev.maxLevel, prev.level + 1) }));
                        })}
                        onMouseUp={stopHold}
                        onMouseLeave={stopHold}
                        onTouchStart={() => startHoldAction(() => {
                          playSound('train');
                          trainSkill(editingSkill.id);
                          setEditingSkill((prev) => ({ ...prev, level: Math.min(prev.maxLevel, prev.level + 1) }));
                        })}
                        onTouchEnd={stopHold}
                        title={tx("Aumentar nível")}
                        aria-label={tx("Aumentar nível")}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <span className="lp-of" aria-hidden="true">{tx("de")}</span>

                  <div className="lp-col">
                    <span className="lp-label">{tx("Nível máximo")}</span>
                    <div className="lp-stepper">
                      <button
                        type="button"
                        className="lp-btn"
                        disabled={editingSkill.maxLevel <= 1}
                        onMouseDown={() => startHoldAction(() => {
                          playSound('click');
                          setEditingSkill((prev) => withMaxLevel(prev, prev.maxLevel - 1));
                        })}
                        onMouseUp={stopHold}
                        onMouseLeave={stopHold}
                        onTouchStart={() => startHoldAction(() => {
                          playSound('click');
                          setEditingSkill((prev) => withMaxLevel(prev, prev.maxLevel - 1));
                        })}
                        onTouchEnd={stopHold}
                        title={tx("Diminuir nível máximo")}
                        aria-label={tx("Diminuir nível máximo")}
                      >
                        −
                      </button>
                      <input
                        type="number"
                        className="lp-input"
                        min="1"
                        max="500"
                        value={editingSkill.maxLevel}
                        onFocus={(e) => {
                          e.target.select();
                          maxLevelAtFocus.current = editingSkill.maxLevel;
                        }}
                        onChange={(e) => {
                          const n = Math.round(Number(e.target.value));
                          if (!Number.isFinite(n) || n < 1) return;
                          // enquanto digita (ex.: "2" antes de "25") nada é apagado
                          setEditingSkill((prev) => ({ ...prev, maxLevel: Math.min(500, n) }));
                        }}
                        onBlur={() => commitMaxLevel(maxLevelAtFocus.current, editingSkill.maxLevel)}
                        title={tx("Digite a quantidade de níveis")}
                        aria-label={tx("Nível máximo")}
                      />
                      <button
                        type="button"
                        className="lp-btn"
                        disabled={editingSkill.maxLevel >= 500}
                        onMouseDown={() => startHoldAction(() => {
                          playSound('click');
                          setEditingSkill((prev) => withMaxLevel(prev, prev.maxLevel + 1));
                        })}
                        onMouseUp={stopHold}
                        onMouseLeave={stopHold}
                        onTouchStart={() => startHoldAction(() => {
                          playSound('click');
                          setEditingSkill((prev) => withMaxLevel(prev, prev.maxLevel + 1));
                        })}
                        onTouchEnd={stopHold}
                        title={tx("Adicionar nível máximo")}
                        aria-label={tx("Adicionar nível máximo")}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lp-bar" aria-hidden="true">
                  <i style={{ width: `${Math.min(100, Math.round((editingSkill.level / Math.max(1, editingSkill.maxLevel)) * 100))}%` }} />
                </div>

                <div className="lp-presets" role="group" aria-label={tx("Níveis prontos")}>
                  {LEVEL_PRESETS.map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={editingSkill.maxLevel === num ? 'on' : ''}
                      onClick={() => {
                        playSound('click');
                        commitMaxLevel(editingSkill.maxLevel, num);
                      }}
                      title={tx("{n} níveis", { n: num })}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="objectives-section-wrapper">
<ModuleTabs
  skill={editingSkill}
  setSkill={setEditingSkill}
  playSound={playSound}
  onMoveToSkill={moveModuleToSkill}
  tools={(
  <div className="mt-data" style={{ position: 'relative', display: 'inline-block' }}>
    <button
      type="button"
      className="ep-chip-btn mt-data-btn"
      title={tx("Importar, exportar ou escrever as metas e tarefas desta habilidade")}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setShowImportOptions(!showImportOptions);
      }}
    >
      {tx("Importar / exportar")} ▾
    </button>

    {showImportOptions && (
      <>
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 99998,
            background: 'transparent'
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setShowImportOptions(false);
          }}
        />
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: '100%',
            marginTop: '0.4rem',
            background: 'var(--theme-modal-bg, #1e293b)',
            border: '1px solid var(--theme-border, #334155)',
            borderRadius: '8px',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.5)',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            minWidth: '170px',
            overflow: 'hidden'
          }}
        >
          <button
            type="button"
            className="context-menu-item"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowImportOptions(false);
              importDataFileRef.current?.click();
            }}
          >
            {tx("Importar arquivo")}
          </button>

          <button
            type="button"
            className="context-menu-item"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowImportOptions(false);
              handleExportSkillData();
            }}
          >
            {tx("Exportar arquivo")}
          </button>

          <button
            type="button"
            className="context-menu-item"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowImportOptions(false);
              setWrittenDataText(generateTextFromSkill(editingSkill));
              setIsWriteDataOpen(true);
            }}
          >
            {tx("Escrever dados")}
          </button>
        </div>
      </>
    )}

    <input
      type="file"
      ref={importDataFileRef}
      onChange={handleFileImport}
      accept=".json,.txt"
      style={{ display: 'none' }}
    />
  </div>
  )}
/>
              <div
                className="horizontal-levels-grid"
                onPointerDown={(e) =>
                  startLongPressReorder(e, {
                    itemSelector: '.lv-card[data-lv]',
                    getKey: (el) => Number(el.getAttribute('data-lv')),
                    delay: 500,
                    onLift: () => playSound('click'),
                    onMove: moveLevel
                  })
                }
              >
                {Array.from({ length: editingSkill.maxLevel }).map((_, idx) => {
                  const lvlNum = idx + 1;
                  const targetActiveLevel = editingSkill.level + 1;
                  const isCurrentActive = lvlNum === targetActiveLevel;
                  const isPassed = lvlNum <= editingSkill.level;
                  const tasksForLvl = editingSkill.levelTasks?.[lvlNum] || [];
                  const doneTasks = tasksForLvl.filter((t) => t.done).length;
                  const hasInfo = Boolean((editingSkill.levelInfos?.[lvlNum] || '').trim());
                  // + Item: cria e já coloca o cursor na tarefa nova
                  const addTask = () => {
                    handleAddTaskToLevel(lvlNum);
                    setTimeout(() => {
                      const list = document.querySelectorAll(`[data-lv="${lvlNum}"] .subtask-row input[type="text"]`);
                      if (list.length) list[list.length - 1].focus();
                    }, 30);
                  };

                  return (
                    <div
                      key={lvlNum}
                      data-lv={lvlNum}
                      className={`level-card-item lv-card ${isCurrentActive ? 'active-level' : ''} ${isPassed ? 'passed-level' : ''}`}
                      style={{ '--lv-color': editingSkill.color || '#3b82f6' }}
                    >
<div className="level-card-header lv-head" title={tx('Segure meio segundo e arraste para mudar a ordem do nível')}>
  <span className="lv-num" aria-hidden="true">{isPassed ? '✓' : lvlNum}</span>
  <span className="lv-title">{tx("Nível")}{' '}{lvlNum}</span>
  {isCurrentActive && <span className="lv-status now">{tx("Em progresso")}</span>}
  {isPassed && <span className="lv-status done">{tx("Concluído")}</span>}

  {/* Info/Descritivo do nível */}
  <button
    type="button"
    className={`btn-level-info lv-info ${hasInfo ? 'has' : ''}`}
    onClick={() => setLevelInfoModal({ isOpen: true, levelNumber: lvlNum })}
    title={hasInfo ? tx("Ver / editar o descritivo deste nível") : tx("Escrever um descritivo para este nível")}
    aria-label={tx("Info do nível")}
  >
    i
  </button>
</div>

                      <textarea
                        className="lv-goal"
                        rows={2}
                        placeholder={tx('Meta principal do Nível {n}', { n: lvlNum })}
                        value={editingSkill.levelDescriptions?.[lvlNum] || ''}
                        onChange={(e) => handleLevelDescChange(lvlNum, e.target.value)}
                      />

                      <div className="subtasks-editor lv-tasks">
                        <div className="subtasks-header lv-tasks-head">
                          <span className="lv-tasks-title">
                            {tx("Sub-tarefas")}
                            {tasksForLvl.length > 0 && <b>{doneTasks}/{tasksForLvl.length}</b>}
                          </span>
                          {tasksForLvl.length > 0 && (
                            <span className="lv-tasks-bar" aria-hidden="true">
                              <i style={{ width: `${Math.round((doneTasks / tasksForLvl.length) * 100)}%` }} />
                            </span>
                          )}
                          <button
                            type="button"
                            className="add-task-mini-btn lv-add"
                            onClick={addTask}
                          >
                            ＋ {tx("Item")}
                          </button>
                        </div>
                        <div className="subtasks-inputs-list">
                          {tasksForLvl.map((task) => (
                            <div key={task.id} className="subtask-row" style={{ width: '100%', boxSizing: 'border-box' }}>
                              <input
                                type="checkbox"
                                className="task-checkbox"
                                checked={task.book ? bookTaskProgress(task.book, readEstudos().books).done : task.done}
                                disabled={Boolean(task.book)}
                                title={task.book ? tx('Concluída sozinha pelo livro') : undefined}
                                onChange={() => handleToggleTaskInModal(lvlNum, task.id)}
                              />
                              <input
                                type="text"
                                placeholder={tx("Descrição da tarefa...")}
                                value={task.text}
                                style={{ flex: 1, minWidth: 0 }}
                                onChange={(e) =>
                                  handleUpdateTaskText(lvlNum, task.id, e.target.value)
                                }
                                onKeyDown={(e) => {
                                  // Enter: próxima tarefa (sem salvar a janela)
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addTask();
                                  }
                                }}
                              />
                              {task.book ? (
                                <BookTaskBadge link={task.book} onClick={() => setBookTaskEdit(bookTaskEdit && bookTaskEdit.id === task.id ? null : { lvl: lvlNum, id: task.id })} />
                              ) : (
                                <button
                                  type="button"
                                  className="bt-btn-book"
                                  title={tx('Ligar a um livro (ler páginas ou terminar)')}
                                  onClick={() => setBookTaskEdit(bookTaskEdit && bookTaskEdit.id === task.id ? null : { lvl: lvlNum, id: task.id })}
                                >
                                  <AppIcon name="book" size={16} />
                                </button>
                              )}
                              <button
                                type="button"
                                className="remove-task-btn"
                                style={{ flexShrink: 0 }}
                                onClick={() => handleDeleteTask(lvlNum, task.id)}
                              >
                                ×
                              </button>
                              {bookTaskEdit && bookTaskEdit.id === task.id && (
                                <BookTaskPicker
                                  value={task.book || null}
                                  onClose={() => setBookTaskEdit(null)}
                                  onChange={(link) => {
                                    handleSetTaskBook(lvlNum, task.id, link);
                                    setBookTaskEdit(null);
                                  }}
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="modal-actions-bar">
              <button
                type="button"
                className="cancel-button"
                onClick={() => { playSound('click'); setEditingSkill(null); }}
              >
                {tx("Cancelar")}
              </button>
<button type="submit" className="confirm-button">
  {tx("Salvar Alterações")}
</button>
            </div>
            {/* cantos para mudar o tamanho (como as outras janelas) */}
            {!isMobileUi && !skillFull && (
              <>
                <span className="fw-resize br" onPointerDown={(e) => skillWin.start(e, 'br', skillWinRef.current)} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
                <span className="fw-resize tr" onPointerDown={(e) => skillWin.start(e, 'tr', skillWinRef.current)} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
              </>
            )}
          </form>
        </div>
      )}

      {/* COMPONENTES DO POMODORO E TAREFAS */}
      <PomodoroModal pomodoro={pomodoro} playSound={playSound} />
      <PomodoroWidget pomodoro={pomodoro} playSound={playSound} />
      <AlarmClockHost />
      <DictionaryHost />
      {!tasksDocked && <TaskModal taskState={taskState} playSound={playSound} />}
      {rotinasOpen && !rotinasDocked && (
        <Suspense fallback={null}>
          <RotinasWindow pid={activeProfileId} playSound={playSound} onClose={() => setRotinasOpen(false)} />
        </Suspense>
      )}
      <ChefeOverlay pid={activeProfileId} playSound={playSound} />
      {!mobileLayout && <RoutineFloats playSound={playSound} />}
      {!flashDocked && <FlashcardsModal fc={flashcards} skills={skills} playSound={playSound} />}
{/* ... outros modais do final do App.jsx ... */}

      <EditMissionsModal
        isOpen={isEditMissionsModalOpen}
        onClose={() => setIsEditMissionsModalOpen(false)}
        initialTab={editMissionsTab}
        setMiniMissionOdds={setMiniMissionOdds}
        addMiniMissionToSkill={addMiniMissionToSkill}
        deleteMiniMissionFromSkill={deleteMiniMissionFromSkill}
        milestones={milestones}
        addMilestone={addMilestone}
        updateMilestone={updateMilestone}
        deleteMilestone={deleteMilestone}
        reorderMilestones={reorderMilestones}
        skills={skills}
        dailyMissionsQuota={dailyMissionsQuota}
        setDailyMissionsQuota={setDailyMissionsQuota}
        prioritizedMissions={prioritizedMissions}
        togglePrioritizeMission={togglePrioritizeMission}
        updateMiniMissionText={updateMiniMissionText}
        setMiniMissionInfo={setMiniMissionInfo}
        playSound={playSound}
      />

      {/* === COLE O PASSO 3 AQUI (LOGO ABAIXO DO EditMissionsModal) === */}
      <MissionHistoryModal
        isOpen={isMissionsHistoryModalOpen}
        onClose={() => setIsMissionsHistoryModalOpen(false)}
        diamondLog={diamondLog}
        playSound={playSound}
      />

      <DiamondHistoryModal
        isOpen={isDiamondHistoryOpen}
        onClose={() => setIsDiamondHistoryOpen(false)}
        diamondLog={diamondLog}
        diamonds={diamonds}
        playSound={playSound}
        onSpend={spendDiamonds}
        onExchange={grantExchangeDiamonds}
        profileId={activeProfileId}
      />
      {/* ============================================================ */}
{/* JANELA POPUP DE INFO / DESCRITIVO DO NÍVEL */}
{levelInfoModal.isOpen && (
  <div
    className="modal-backdrop high-z-backdrop"
    onClick={() => setLevelInfoModal({ isOpen: false, levelNumber: null })}
  >
    <div
      className="modal-window high-z-window"
      onClick={(e) => e.stopPropagation()}
      style={{ maxWidth: '680px', width: '94vw', maxHeight: '92vh' }}
    >
      <div className="modal-header-row">
        <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--theme-accent, #38bdf8)' }}>
          {tx("Info/Descritivo - Nível")}{' '}{levelInfoModal.levelNumber}
        </h3>
        <button
          type="button"
          className="close-popup-btn"
          onClick={() => setLevelInfoModal({ isOpen: false, levelNumber: null })}
        >
          ✕
        </button>
      </div>

      <div style={{ marginTop: '1rem', marginBottom: '1rem' }}>
        <textarea
          className="info-textarea"
          placeholder={tx("Escreva aqui anotações, descrições ou observações para este nível...")}
          rows={12}
          value={editingSkill?.levelInfos?.[levelInfoModal.levelNumber] || ''}
          onChange={(e) => {
            const val = e.target.value;
            setEditingSkill((prev) => ({
              ...prev,
              levelInfos: {
                ...(prev?.levelInfos || {}),
                [levelInfoModal.levelNumber]: val
              }
            }));
          }}
          style={{
            width: '100%',
            background: 'rgba(0, 0, 0, 0.4)',
            border: '1px solid var(--theme-border, rgba(255, 255, 255, 0.15))',
            borderRadius: '8px',
            padding: '0.75rem',
            color: '#f8fafc',
            fontSize: '0.88rem',
            resize: 'vertical',
            minHeight: 'min(45vh, 300px)',
            lineHeight: 1.5,
            outline: 'none',
            boxSizing: 'border-box'
          }}
        />
      </div>

      <div className="modal-actions-bar">
        <button
          type="button"
          className="confirm-button"
          style={{ width: '100%', background: 'var(--theme-accent, #38bdf8)', color: '#000', fontWeight: 'bold' }}
          onClick={() => setLevelInfoModal({ isOpen: false, levelNumber: null })}
        >
          {tx("Concluído")}
        </button>
      </div>
    </div>
  </div>
)}

{isWriteDataOpen && (
  <div
    className="modal-backdrop high-z-backdrop"
    onClick={(e) => {
      e.preventDefault();
      e.stopPropagation();
      setIsWriteDataOpen(false);
    }}
  >
    <div
      className="modal-window high-z-window"
      onClick={(e) => e.stopPropagation()}
      style={{ maxWidth: '520px', width: '92vw' }}
    >
      <div className="modal-header-row">
        <h3>{tx("✍️ Escrever / Colar Dados")}</h3>
        <button
          type="button"
          className="close-popup-btn"
          onClick={() => setIsWriteDataOpen(false)}
        >
          ✕
        </button>
      </div>

      <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '0.5rem 0' }}>
        {tx("Cole ou digite os dados no campo abaixo:")}
      </p>

<textarea
  rows={10}
  value={writtenDataText}
  onChange={(e) => setWrittenDataText(e.target.value)}
  placeholder={tx(`[Nível 1]\nMeta: Digite a meta principal aqui\nInfo: Explicação detalhada do nível (opcional)\n- Primeira subtarefa\n- Segunda subtarefa\n\n[Nível 2]\nMeta: Próxima meta do nível 2...`)}
  style={{
    width: '100%',
    background: 'rgba(0, 0, 0, 0.4)',
    border: '1px solid var(--theme-border, rgba(255, 255, 255, 0.15))',
    borderRadius: '8px',
    padding: '0.75rem',
    color: '#f8fafc',
    fontSize: '0.88rem',
    resize: 'vertical',
    outline: 'none',
    boxSizing: 'border-box',
    lineHeight: '1.4'
  }}
/>
<div className="modal-actions-bar" style={{ marginTop: '1rem' }}>
          <button
            type="button"
            className="cancel-button"
            onClick={() => setIsWriteDataOpen(false)}
          >
            {tx("Cancelar")}
          </button>
          <button
            type="button"
            className="confirm-button"
            onClick={handleSaveWrittenData}
          >
            {tx("Salvar Dados")}
          </button>
        </div>
      </div>
    </div>
  )}
  </div>
  );
}