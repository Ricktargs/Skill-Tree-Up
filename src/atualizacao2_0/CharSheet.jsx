// =========================================================
// ESCOLHA DO PERSONAGEM
// Cartões com o cenário da raça: os personagens criados e um pronto de cada
// raça que falta. Clicar escolhe; cada um tem o seu "Editar" e o último cria outro.
// =========================================================
import { useState } from 'react';
import { tx } from '../i18n/index.jsx';
import { RACES, raceOf, readyChars, raceName, skillName } from './HeroModels.js';
import { raceScene } from './heroScenes.js';

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** `portrait(personagem, parado)` e `weaponPic(molde)`: os desenhos, que vêm do Hero.jsx. */
export default function CharSheet({ hero, me, nameOf, weaponPic, portrait, onPick, onNew, onEdit }) {
  const [over, setOver] = useState(null); // com o mouse em cima, ele se mexe
  // sempre na ordem das raças: escolher não muda nenhum cartão de lugar
  const place = (c) => RACES.findIndex((r) => r.id === raceOf(c.cls));
  const cards = [...hero.chars, ...readyChars(hero)].sort((a, b) => place(a) - place(b));
  return (
    <div className="hpick" role="group" aria-label={tx('Meus personagens')}>
      {cards.map((c) => {
        const on = c.id === me.id;
        const race = raceOf(c.cls);
        return (
          <div key={c.id} className={`hpick-card race-${race} ${on ? 'active' : ''}`} onMouseEnter={() => setOver(c.id)} onMouseLeave={() => setOver(null)}>
            <button type="button" className="hpick-pick" aria-pressed={on} onClick={() => !on && onPick(c)}>
              <span className="hpick-scene" style={{ backgroundImage: `url("${raceScene(race)}")` }}>
                <span className="hpick-model">{portrait(c, !on && over !== c.id)}</span>
                {on && <span className="hpick-on">{tx('Em uso')}</span>}
              </span>
              <strong>{nameOf(c)}</strong>
              <span className="hpick-tags">
                <span className="hpick-race">{tx(raceName(c))}</span>
                <span>
                  <img src={weaponPic(c.cls)} alt="" draggable={false} />
                  {tx(skillName(c))}
                </span>
              </span>
              <small>{tx(RACES.find((r) => r.id === race).desc)}</small>
            </button>
            <button type="button" className="hpick-edit" onClick={() => onEdit(c)}>
              <Icon d="M4 20h4L19 9l-4-4L4 16v4z" />
              {tx('Editar')}
            </button>
          </div>
        );
      })}
      <button type="button" className="hpick-card hpick-new" onClick={onNew}>
        <span className="hpick-plus">
          <Icon d="M12 5v14M5 12h14" />
        </span>
        <strong>{tx('Criar outro')}</strong>
        <small>{tx('Escolha a raça, a classe, o nome e a aparência.')}</small>
      </button>
    </div>
  );
}
