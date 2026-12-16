// =========================================================
// 🪟 TAREFAS E FLASHCARDS SOLTOS NO DESKTOP (#dock=tasks | #dock=flash)
// As mesmas janelas de dentro do programa, ocupando uma janela do Windows.
// Os dados vêm do mesmo lugar (e as duas janelas se avisam). O XP, os
// diamantes e os hábitos de concluir uma tarefa ou estudar são dados pela
// janela principal (dockCall), igual a quando a janela está dentro.
// Fechar (✕ / T / F) → volta para dentro do programa.
// =========================================================
import React, { useEffect, useRef } from 'react';
import { useActiveProfileId } from '../shared/activeProfile.js';
import { dockBack, dockCall } from '../shared/dockWindows.js';
import { useAppData } from '../shared/appBridge.js';
import { uiSound } from '../modes/arvore/lib/sound.js';
import { useTaskUpdate } from '../atualizacao2_0/TaskUpdate.js';
import { TaskModal } from '../atualizacao2_0/TaskUpdate.jsx';
import { useFlashcards } from '../atualizacao2_0/Flashcards.js';
import { FlashcardsModal } from '../atualizacao2_0/Flashcards.jsx';
import { readProfile } from '../shared/activity.js';

const playSound = (t) => {
  try {
    uiSound(t);
  } catch {
    /* sem som */
  }
};

// abre ao começar; fechou → volta para o programa
function useOpenUntilClosed(isOpen, setIsOpen) {
  const started = useRef(false);
  useEffect(() => {
    setIsOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir
  }, []);
  useEffect(() => {
    if (isOpen) started.current = true;
    else if (started.current) dockBack();
  }, [isOpen]);
}

export function DockTasks() {
  const pid = useActiveProfileId();
  const taskState = useTaskUpdate(pid, {
    onTaskXp: (xp, title, list, ids) => dockCall('taskXp', xp, title, null, ids),
    onListComplete: (listTitle) => dockCall('listComplete', listTitle)
  });
  useOpenUntilClosed(taskState.isOpen, taskState.setIsOpen);
  return <TaskModal taskState={taskState} playSound={playSound} />;
}

export function DockFlash() {
  const pid = useActiveProfileId();
  const fc = useFlashcards(pid, {
    onReward: (xp, deckName, skill) => dockCall('flashReward', xp, deckName, skill ? { category: skill.category } : null),
    onStudied: (deckName, deckIds) => dockCall('flashStudied', deckName, deckIds)
  });
  // habilidades: as que a janela principal mandou; se ainda não chegaram, as guardadas
  const app = useAppData();
  const skills = app.skills && app.skills.length ? app.skills : (readProfile(pid).skills || []);
  useOpenUntilClosed(fc.isOpen, fc.setIsOpen);
  return <FlashcardsModal fc={fc} skills={skills} playSound={playSound} />;
}
