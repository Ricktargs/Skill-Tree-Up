// =========================================================
// FICHA DO PERSONAGEM (estilo RPG)
// O personagem no centro do gráfico das skills; de um lado as principais,
// do outro a da raça, a da habilidade e os atributos. Embaixo, os personagens.
// =========================================================
import { useEffect, useRef, useState } from 'react';
import { tx } from '../i18n/index.jsx';
import { itemSkinPath, hasSkin, skinUrl } from '../shared/skins.js';
import { iconUrl } from '../modes/arvore/components/pixelIcons.jsx';
import { CLASS_SKILLS, CLASS_TRAITS, MAIN_SKILLS, RACE_SKILLS, RACE_TRAITS, SKILL_MAX, charLevel, levelOf, mainSkill, perksOf, raised, skillsOf, traitOf, upgradeCost } from './heroSkills.js';
import { freeGems } from './heroGems.js';
import { BIG_CHANCE } from '../modes/arvore/lib/garden.js';
import { getHeroClass, raceName, skillName } from './HeroModels.js';

const gemPic = () => {
  const own = itemSkinPath('ore:ametista');
  return hasSkin(own) ? skinUrl(own) : iconUrl('ore:ametista');
};
const WHERE = 'Ametistas: no Santuário, compre da Rubi (mina) ou do Traceiro (vila), ou ache minerando';
// ícones de linha, na cor da skill
const ICONS = {
  forca: 'M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12',
  coleta: 'M3 10h18l-2 10H5L3 10ZM8 10l3-6M16 10l-3-6M9 14v3M15 14v3',
  velocidade: 'M13 3 5 13h6l-1 8 9-11h-6l1-7Z',
  resistencia: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Z',
  botanico: 'M12 21v-9M12 13C6 13 4 9 4 5c5 0 8 3 8 8Zm0-1c0-4 3-7 8-7 0 4-2 7-8 7ZM8 21h8',
  alquimia: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9',
  nado: 'M2 9c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 16c3-3 5 3 8 0s5 3 8 0 3 0 4 0',
  salto: 'M12 15V3M7 8l5-5 5 5M4 20h16',
  mineracao: 'M4 8c5-5 11-5 16 0M12 5v16',
  voo: 'M12 20C6 19 3 13 3 5c5 0 9 4 9 10 0-6 4-10 9-10 0 8-3 14-9 15Z',
  magia: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2 2-7Z',
  pontaria: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 1v5M12 18v5M1 12h5M18 12h5',
  combate: 'M20 3l-1 5-10 10-3-3L16 4l4-1ZM4 14l6 6M7 17l-4 4'
};
const Icon = ({ id, color }) => (
  <svg style={{ color }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[id]} />
  </svg>
);

/** O que a raça tem de melhor, de pior e só dela. */
export function RaceTraits({ race }) {
  const names = (list) => list.map((id) => tx(mainSkill(id).name)).join(', ');
  return (
    <span className="sk-traits">
      <span className="up">+ {names(RACE_TRAITS[race].up)}</span>
      <span className="down">− {names(RACE_TRAITS[race].down)}</span>
      <span>
        {tx('Especial')}: {tx(RACE_SKILLS[race].name)}
      </span>
    </span>
  );
}

/** A vantagem de quem escolhe a habilidade (só o mago tem, por enquanto). */
export const ClassTraits = ({ skill }) =>
  CLASS_TRAITS[skill] ? (
    <span className="sk-traits">
      <span className="up">+ {CLASS_TRAITS[skill].map((id) => tx(mainSkill(id).name)).join(', ')}</span>
    </span>
  ) : null;

const useGems = (hero) => {
  const [gems, setGems] = useState(() => freeGems(hero));
  useEffect(() => {
    const read = () => setGems(freeGems(hero));
    read();
    window.addEventListener('orbe-garden-changed', read);
    return () => window.removeEventListener('orbe-garden-changed', read);
  }, [hero]);
  return gems;
};
export function GemCount({ hero }) {
  const gems = useGems(hero);
  return (
    <span className="sk-gems" title={tx(WHERE)}>
      <img src={gemPic()} alt="" draggable={false} /> <b>{gems}</b> {tx(gems === 1 ? 'ametista' : 'ametistas')}
    </span>
  );
}

// gráfico: o nível 0 fica em volta do personagem e o 10 no círculo de fora
const W = 480;
const H = 372;
const CX = W / 2;
const CY = 184;
const R = 148;
const INNER = 0.5;
const at = (i, n, r) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  return [CX + Math.cos(a) * r, CY + Math.sin(a) * r];
};
const reach = (level) => R * (INNER + ((1 - INNER) * level) / SKILL_MAX);
function Radar({ list, levels, aim }) {
  const shape = (up) => list.map((s, i) => at(i, list.length, reach(levels[i] + (up && s.id === aim ? 1 : 0))).join()).join(' ');
  return (
    <svg className="cs-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={list.map((s, i) => `${tx(s.name)} ${levels[i]}`).join(', ')}>
      {[2, 4, 6, 8, 10].map((n) => (
        <circle key={n} cx={CX} cy={CY} r={reach(n)} fill="none" stroke="#fff" strokeOpacity={n === 10 ? 0.7 : 0.15} strokeWidth={n === 10 ? 2.5 : 1} />
      ))}
      {list.map((s, i) => {
        const [x, y] = at(i, list.length, R);
        return <line key={s.id} x1={CX} y1={CY} x2={x} y2={y} stroke="#fff" strokeOpacity="0.15" />;
      })}
      <polygon className="cs-shape" points={shape(false)} />
      {aim && <polygon className="cs-next" points={shape(true)} />}
      {list.map((s, i) => {
        const [x, y] = at(i, list.length, R);
        const [lx, ly] = at(i, list.length, R + 15);
        const side = lx - CX;
        return (
          <g key={s.id}>
            <rect x={x - 5} y={y - 5} width="10" height="10" fill={s.color} />
            <text x={lx} y={ly + 4} textAnchor={Math.abs(side) < 20 ? 'middle' : side > 0 ? 'start' : 'end'}>
              {tx(s.name)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** `model` e `portrait(personagem)`: os desenhos, que vêm do Hero.jsx. */
/** `here` = dentro do Santuário: mais compacto, só do personagem em uso (sem trocar nem editar). */
export default function CharSheet({ here = false, hero, me, nameOf, kind, model, portrait, gestures, click, onPick, onNew, onEdit, onRaise }) {
  const gems = useGems(hero);
  const [aim, setAim] = useState(null); // skill apontada: mostra como fica depois de melhorar
  const team = useRef(null);
  useEffect(() => {
    if (team.current) team.current.scrollLeft = 0; // mostra o escolhido, que foi para a frente
  }, [me.id]);
  const { race, skill } = getHeroClass(me.cls);
  const list = skillsOf(me);
  const now = perksOf(me);
  const pct = (v) => `${Math.round(v * 1000) / 10}%`.replace('.', ',');
  const card = (s, about) => {
    const n = levelOf(me, s.id);
    const cost = upgradeCost(n);
    const trait = traitOf({ race, skill }, s.id);
    const point = (on) => () => setAim(on ? s.id : null);
    return (
      <div key={s.id} className={`sk-card ${here ? "pw-paper" : ""}`} style={{ '--sk': s.color }} title={tx(s.desc)}>
        <div className="sk-head">
          <Icon id={s.id} color={s.color} />
          <b>{tx(s.name)}</b>
          {trait && <span className={`sk-tag ${trait}`} title={tx(trait === 'up' ? 'Vantagem' : 'Desvantagem')}>{tx(trait === 'up' ? 'Vantagem' : 'Desvantagem')}</span>}
          {cost === null ? (
            <span className="sk-max">{tx('Máximo')}</span>
          ) : (
            <button
              type="button"
              className={`sk-up ${here ? "pw-bt go" : ""}`}
              disabled={gems < cost}
              aria-label={`${tx('Melhorar')} ${tx(s.name)}: ${cost} ${tx(cost === 1 ? 'ametista' : 'ametistas')}`}
              title={gems < cost ? tx(WHERE) : `${tx('Melhorar')} ${tx(s.name)}`}
              onPointerEnter={point(true)}
              onPointerLeave={point(false)}
              onFocus={point(true)}
              onBlur={point(false)}
              onClick={() => {
                if (freeGems(hero) < cost) return;
                click('train');
                onRaise(raised(me, s.id));
              }}
            >
              <img src={gemPic()} alt="" draggable={false} /> {cost}
            </button>
          )}
        </div>
        {about && !here && <span>{tx(s.desc)}</span>}
        <div className="sk-line">
          {tx(s.label)}
          <b>
            {s.show(s.gives(n))}
            {cost !== null && ` → ${s.show(s.gives(n + 1))}`}
          </b>
        </div>
        <div className="sk-pips" role="img" aria-label={`${tx('Nível')} ${n} ${tx('de')} ${SKILL_MAX}`}>
          {Array.from({ length: SKILL_MAX }, (_, i) => (
            <i key={i} className={i < n ? 'on' : ''} />
          ))}
        </div>
      </div>
    );
  };
  const stats = [
    ['Vida', now.life],
    ['Ataque', now.attack],
    ['Velocidade', pct(now.speed)],
    ['Item extra', pct(now.extra)],
    ['Achar essência', pct(now.essence)],
    ['Item extra na horta', pct(now.extra + now.cropExtra)],
    ['Essência na horta', pct(now.essence + now.cropEssence)],
    ['Nasce adiantada', pct(now.sprout)],
    ['Planta gigante', pct(BIG_CHANCE + now.giant)],
    ['Regar sem gastar', pct(now.thrift)],
    ['Peixes raros', `+${pct(now.fish - 1)}`],
    ['Ametista ao minerar', pct(now.gem)]
  ];
  return (
    <div className={`cs ${here ? "here" : ""}`}>
      <div className="cs-main">
        <div className="cs-col">
          <h4>{tx('Principais')}</h4>
          {MAIN_SKILLS.map((s) => card(s))}
        </div>
        <div className={`cs-mid ${here ? "pw-well" : ""}`}>
          <div className="cs-radar" {...gestures} title={tx('Arraste para virar de lado')}>
            <Radar list={list} levels={list.map((s) => levelOf(me, s.id))} aim={aim} />
            <div className="cs-model">{model}</div>
          </div>
          <div className="cs-id">
            <strong>{nameOf(me)}</strong>
            <span>{kind}</span>
            <span>
              {tx('Nível')} {charLevel(me)}
            </span>
            {!here && (
              <button type="button" className="hm-reset" onClick={onEdit}>
                {tx('Editar')}
              </button>
            )}
          </div>
        </div>
        <div className="cs-col">
          <h4>{`${tx('Da raça')}: ${tx(raceName(me))}`}</h4>
          {card(RACE_SKILLS[race], true)}
          <h4>{`${tx('Da habilidade')}: ${tx(skillName(me))}`}</h4>
          {card(CLASS_SKILLS[skill], true)}
          <h4>{tx('Atributos')}</h4>
          <dl className={`cs-stats ${here ? "pw-paper" : ""}`}>
            {stats.map(([label, value]) => (
              <div key={label}>
                <dt>{tx(label)}</dt>
                <dd>{tx(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      {!here && (
      <div ref={team} className="cs-team" role="group" aria-label={tx('Meus personagens')}>
        {/* o escolhido fica na frente; os outros seguem na ordem em que foram criados */}
        {[me, ...hero.chars.filter((c) => c.id !== me.id)].map((c) => {
          const on = c.id === me.id;
          return (
            <button
              key={c.id}
              type="button"
              className={`cs-face ${on ? 'active' : ''}`}
              aria-pressed={on}
              title={`${nameOf(c)}: ${tx(raceName(c))} · ${tx(skillName(c))}`}
              onClick={() => {
                if (on) return;
                click('train');
                onPick(c.id);
              }}
            >
              <span>{portrait(c)}</span>
              <span className="cs-face-name">{nameOf(c)}</span>
            </button>
          );
        })}
        <button type="button" className="cs-face new" title={tx('Novo personagem')} onClick={onNew}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          {tx('Novo')}
        </button>
      </div>
      )}
    </div>
  );
}
