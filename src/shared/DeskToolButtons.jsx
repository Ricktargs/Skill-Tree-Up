// =========================================================
// Ferramentas em quadradinhos (só PC e tablet, na tela de Habilidades):
// 🎮 Videogame · Conquistas · Estatísticas.
// Os mesmos botões da barra de baixo, que some em Habilidades
// (nos outros modos e no celular a barra continua igual).
// O Kanban não tem quadradinho: a prévia dele (acima) já abre a janela.
// O Quadro Digital fica num botão retangular, embaixo (no App).
// =========================================================
import React from 'react';
import { tx } from '../i18n/index.jsx';
import ToolIcon from './ToolIcon.jsx';
import { sfx } from '../modes/arvore/lib/sound.js';
import { toggleVideogame, useVideogameOpen } from './videogamePanel.js';
import { toggleProgressPanel, useProgressPanel } from './progressPanel.js';

export default function DeskToolButtons() {
  const game = useVideogameOpen();
  const progress = useProgressPanel();
  const items = [
    ['game', 'Jogos: palavras e estudo', game, toggleVideogame],
    ['trophy', 'Conquistas', progress === 'conquistas', () => toggleProgressPanel('conquistas')],
    ['stats', 'Estatísticas', progress === 'estatisticas', () => toggleProgressPanel('estatisticas')]
  ];
  return items.map(([icon, name, on, toggle]) => (
    <button
      key={icon}
      type="button"
      className={`top-icon-button ${on ? 'is-on' : ''}`}
      title={tx(name)}
      aria-label={tx(name)}
      aria-pressed={on}
      onClick={() => {
        sfx.play('tick');
        toggle();
      }}
    >
      <ToolIcon id={icon} size={18} />
    </button>
  ));
}
