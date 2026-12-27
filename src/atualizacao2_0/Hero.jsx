import React, { useState, useRef, useEffect, useMemo } from 'react';
import './Hero.css';
import ThoughtBubble from './ThoughtBubble.jsx';
import { tx, useLanguage } from '../i18n/index.jsx';
import {
  RACES,
  GENDERS,
  SKILLS,
  OUTFIT_COLORS,
  DETAIL_COLORS,
  PANTS_COLORS,
  SHOE_COLORS,
  TRIM_COLORS,
  WING_COLORS,
  normalizeHero,
  getLook,
  heroSize,
  SKIN_COLORS,
  EYE_COLORS,
  HAIR_COLORS,
  WEAPON_NAMES,
  addChar,
  charName,
  currentChar,
  getHeroClass,
  genderOf,
  heroAs,
  isOther,
  lookKey,
  pxKey,
  moldOf,
  patchChar,
  raceName,
  raceOf,
  removeChar,
  skillName
} from './HeroModels.js';
import { GRID, backCells, buildHero2D, cellsFromPixels, pixelsFromHero, HAIR_STYLES_2D, BEARD_STYLES_2D, MOUTH_STYLES_2D, EYE_STYLES_2D, CUTS_2D, CHESTS_2D, HATS_2D } from './Hero2D.js';
import { CellsSvg } from './Hero2DView.jsx';
import PixelEditor from './PixelEditor.jsx';
import { ask } from '../shared/Dialog.jsx';
import { hasSkin, heroSkinPath, itemSkinPath, loadSkinPixels, skinUrl, useSkinPixels } from '../shared/skins.js';
import CharSheet, { ClassTraits, GemCount, RaceTraits } from './CharSheet.jsx';
import { settleGems } from './heroGems.js';
import { perksOf } from './heroSkills.js';
import { profileKey, readProfileValue } from './ProfileStorage.js';
import { useUndoRestore } from './GlobalUndo.js';
import { getActiveProfileId } from '../shared/activeProfile.js';
import { iconUrl } from '../modes/arvore/components/pixelIcons.jsx';

// =========================================================
// HERÓI 2D EM PIXEL (no formato desenhado pelo Ricardo)
// Clique abre o personagem · arraste para os lados vira de lado
// =========================================================

// Desenho do personagem: o molde da raça e da habilidade, montado por camadas, ou feito à mão no criador
// Ordem: desenho à mão > skin da pasta (public/skins) > código
// `skinPath`: imagem própria (moradores da vila); sem ela, não usa a skin do personagem principal
function Hero2DSvg({ hero, cls, skinPath, noItem = false, held = null, heldL = null, raised = false, back = false }) {
  const override = hero.pixelOverrides ? hero.pixelOverrides[cls] : null;
  const skin = useSkinPixels(override ? null : skinPath !== undefined ? skinPath : heroSkinPath(cls, isOther(cls, hero.g)), GRID.c0, GRID.r0);
  const base = override || skin ? null : getLook(hero, cls);
  // `noItem`: sem a arma da classe (no Santuário, só aparece quando está na mão)
  const look = base && noItem ? { ...base, item: false } : base;
  const lookKey = look ? JSON.stringify(look) : '';
  const cells = useMemo(
    () =>
      override ? cellsFromPixels(override) : skin ? cellsFromPixels(skin) : buildHero2D(cls, look),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [override, skin, cls, lookKey]
  );
  const shown = useMemo(() => (back ? backCells(cells, look, cls) : cells), [cells, back]); // eslint-disable-line react-hooks/exhaustive-deps
  return <CellsSvg cells={shown} extra={held} extraL={heldL} raised={raised} back={back} fine={Boolean(look)} />;
}

// Personagem completo. `rotation` (herança do 3D) decide para que lado ele olha;
// `flip` força olhar para a esquerda. `pose`: idle · walk · jump (Santuário);
// climb (cipó e escada de mão) mostra o personagem de costas.
export function HeroModel({ hero, cls, rotation = 0, hop = 0, size = 1, still = false, limbs = false, pose = null, flip, skinPath, noItem = false, held = null, heldL = null }) {
  const h = normalizeHero(hero);
  const id = cls || h.cls;
  const deg = (((rotation % 360) + 360) % 360);
  const back = pose === 'climb';
  // morador da vila: tamanho normal, menos as fadas e os mineiros
  const own = skinPath === undefined || ['fairy', 'miner'].includes(raceOf(id)) ? id : '';
  const left = flip !== undefined ? flip : deg > 90 && deg < 270;
  return (
    <div className={`h2d-model ${still ? 'still' : ''} ${limbs ? 'limbs' : ''} ${pose ? `pose-${pose}` : ''} ${own ? `is-${raceOf(own)}` : ''}`} style={{ '--h2d-size': size, '--h2d-k': own ? heroSize(own) : 1, '--h2d-lean': left ? '-5deg' : '5deg' }}>
      <div className="h2d-shadow" />
      <div className={`h2d-hop ${hop ? 'hopping' : ''}`} key={hop}>
        <div className={`h2d-flip ${left ? 'left' : ''}`}>
          <Hero2DSvg hero={h} cls={id} skinPath={skinPath} noItem={noItem} held={held} heldL={heldL} raised={pose === 'zip' || pose === 'climb'} back={back} />
        </div>
      </div>
    </div>
  );
}

// Arrastar para girar + clique + segurar (toque longo)
function useHeroGestures({ onTap, onHold } = {}) {
  const [rotation, setRotation] = useState(0);
  const drag = useRef(null);
  const holdTimer = useRef(null);

  useEffect(() => () => clearTimeout(holdTimer.current), []);

  const handlers = {
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag.current = { x: e.clientX, start: rotation, moved: false, held: false };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (err) {}
      clearTimeout(holdTimer.current);
      if (onHold) {
        holdTimer.current = setTimeout(() => {
          if (drag.current && !drag.current.moved) {
            drag.current.held = true;
            onHold();
          }
        }, 550);
      }
    },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) > 5) {
        d.moved = true;
        clearTimeout(holdTimer.current);
      }
      if (d.moved) setRotation(dx < 0 ? 180 : 0);
    },
    onPointerUp: () => {
      clearTimeout(holdTimer.current);
      const d = drag.current;
      drag.current = null;
      if (d && !d.moved && !d.held && onTap) onTap();
    },
    onPointerCancel: () => {
      clearTimeout(holdTimer.current);
      drag.current = null;
    },
    onContextMenu: (e) => e.preventDefault()
  };

  return { rotation, handlers };
}

// ---------- Tela inicial: herói + balão de pensamento (ThoughtBubble.jsx) ----------
export function HeroStage({ emoji, onEmojiPick, thoughts, phrases, setPhrases, playSound, hero: rawHero, onOpenMenu }) {
  useLanguage();
  const hero = normalizeHero(rawHero);
  // Clique (ou segurar) abre o personagem; arrastar para os lados gira
  const { rotation, handlers } = useHeroGestures({ onTap: onOpenMenu, onHold: onOpenMenu });

  return (
    <div className="hero-stage">
      <div className="vx-stage" {...handlers} title={tx('Clique para abrir o personagem · arraste para virar de lado')}>
        <HeroModel hero={hero} rotation={rotation} />
      </div>
      <ThoughtBubble emoji={emoji} onPick={onEmojiPick} thoughts={thoughts} phrases={phrases} setPhrases={setPhrases} playSound={playSound} />
    </div>
  );
}

// Fileira de amostras de cor (com cor personalizada no fim).
// O nome da cor aparece ao passar o mouse (e fica mostrando a escolhida).
function Swatches({ colors, value, onPick, click, allowTheme = false, customFallback = '#ffffff' }) {
  const [hover, setHover] = useState(null);
  const items = colors
    .map((c) => (typeof c === 'string' ? { hex: c, name: c } : c))
    .filter((c) => c.hex);
  const nameOf = (hex) => {
    if (!hex) return tx('Cor do tema');
    const found = items.find((c) => c.hex.toLowerCase() === String(hex).toLowerCase());
    return found ? tx(found.name) : `${tx('Cor personalizada')} (${hex})`;
  };
  const shown = hover || { hex: value, name: nameOf(value) };
  const tip = (name) => ({
    title: name,
    'aria-label': name,
    onBlur: () => setHover(null)
  });

  return (
    <div className="hm-swatch-group" onMouseLeave={() => setHover(null)}>
      <div className="hm-swatch-caption">
        <span
          className={`hm-swatch-caption-dot ${!shown.hex ? 'theme' : ''}`}
          style={shown.hex ? { background: shown.hex } : undefined}
        />
        <span>{shown.name}</span>
      </div>
      <div className="hm-swatches">
        {allowTheme && (
          <button
            type="button"
            className={`hm-swatch theme ${!value ? 'active' : ''}`}
            {...tip(tx('Cor do tema'))}
            onMouseEnter={() => setHover({ hex: null, name: tx('Cor do tema') })}
            onFocus={() => setHover({ hex: null, name: tx('Cor do tema') })}
            onClick={() => {
              click();
              onPick(null);
            }}
          />
        )}
        {items.map((c) => (
          <button
            key={c.hex}
            type="button"
            className={`hm-swatch ${value === c.hex ? 'active' : ''}`}
            style={{ background: c.hex }}
            {...tip(tx(c.name))}
            onMouseEnter={() => setHover({ hex: c.hex, name: tx(c.name) })}
            onFocus={() => setHover({ hex: c.hex, name: tx(c.name) })}
            onClick={() => {
              click();
              onPick(c.hex);
            }}
          />
        ))}
        <label
          className="hm-swatch custom"
          title={tx('Cor personalizada')}
          onMouseEnter={() => setHover({ hex: value || customFallback, name: tx('Cor personalizada') })}
        >
          <input type="color" value={value || customFallback} onChange={(e) => onPick(e.target.value)} />
          <span>＋</span>
        </label>
      </div>
    </div>
  );
}

// Botões de escolha (estilo de cabelo, barba, armadura, elmo)
function OptionChips({ options, value, onPick, click }) {
  return (
    <div className="hm-chips">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className={`hm-chip ${value === o.id ? 'active' : ''}`}
          onClick={() => {
            if (value !== o.id) click();
            onPick(o.id);
          }}
        >
          {o.icon && <span aria-hidden="true">{o.icon}</span>}
          {tx(o.name)}
        </button>
      ))}
    </div>
  );
}

// Nome e gênero (na criação e na edição)
function NameAndGender({ name, nick, g, onName, onGender, children }) {
  return (
    <div className="hm-name">
      <label>
        <span>{tx('Nome')}</span>
        <input value={name} maxLength={24} placeholder={nick} onChange={(e) => onName(e.target.value)} />
      </label>
      <div className="hm-tabs" role="group" aria-label={tx('Gênero')}>
        {GENDERS.map((q) => (
          <button key={q.id} type="button" className={g === q.id ? 'active' : ''} aria-pressed={g === q.id} onClick={() => g !== q.id && onGender(q.id)}>
            {tx(q.name)}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
const weaponPic = (weapon) => {
  const own = itemSkinPath('weapon', weapon);
  return hasSkin(own) ? skinUrl(own) : iconUrl(`weapon:${weapon}`);
};

// Vitrine: só mostra as raças e as habilidades que existem
function KindsShowcase() {
  return (
    <div className="hm-colors">
      <section>
        <h4>{tx('Raças')}</h4>
        <div className="hm-info-grid">
          {RACES.map((r) => {
            const cls = moldOf(r.id, 'archer').id;
            return (
              <article key={r.id} className="hm-info">
                <span className="hm-info-models">
                  {GENDERS.map((q) => (
                    <span key={q.id}>
                      <HeroModel hero={{ cls, g: q.id }} size={0.56} still noItem />
                    </span>
                  ))}
                </span>
                <b>{[...new Set([tx(r.names.m), tx(r.names.f)])].join(' · ')}</b>
                <small>{tx(r.desc)}</small>
                <RaceTraits race={r.id} />
              </article>
            );
          })}
        </div>
      </section>
      <section>
        <h4>{tx('Habilidades')}</h4>
        <div className="hm-skills">
          {SKILLS.map((sk) => (
            <article key={sk.id} className="hm-info">
              <span className="hm-info-arms">
                {[...new Set(RACES.map((r) => moldOf(r.id, sk.id).weapon))].map((w) => (
                  <img key={w} src={weaponPic(w)} alt={tx(WEAPON_NAMES[w])} title={tx(WEAPON_NAMES[w])} draggable={false} />
                ))}
              </span>
              <b>{`${tx(sk.names.m)} · ${tx(sk.names.f)}`}</b>
              <small>{tx(sk.desc)}</small>
              <ClassTraits skill={sk.id} />
            </article>
          ))}
        </div>
      </section>
      <p className="hm-hint hm-base">{tx('A raça e a habilidade são escolhidas ao criar um personagem.')}</p>
    </div>
  );
}

const NEW_CHAR = { name: '', cls: 'wizard', g: 'm' };

// ---------- Menu do personagem ----------
export function HeroMenu({ nick = '', isOpen, start = 'chars', onClose, hero: rawHero, setHero, playSound }) {
  useLanguage();
  const [tab, setTab] = useState('chars'); // chars (a ficha) · info · new (criando) · edit (aparência do que está em uso)
  const [draft, setDraft] = useState(NEW_CHAR);
  const [drawing, setDrawing] = useState(null); // { name, pixels } aberto no criador
  const { rotation, handlers } = useHeroGestures();

  // Ctrl+Z e Ctrl+Y numa skill (ou num personagem excluído): a conta de ametistas acompanha
  useUndoRestore(
    (k) => k === profileKey('rpg_hero_v1', getActiveProfileId()),
    () => settleGems(normalizeHero(readProfileValue('rpg_hero_v1', getActiveProfileId(), null)))
  );

  // skill melhorada pela janela do Santuário (PixelSanctuary.jsx)
  const heroNow = useRef(rawHero);
  heroNow.current = rawHero;
  useEffect(() => {
    const onUp = (e) => {
      const next = patchChar(normalizeHero(heroNow.current), { up: e.detail });
      heroNow.current = next;
      setHero(next);
      settleGems(next);
    };
    window.addEventListener('orbe-hero-up', onUp);
    return () => window.removeEventListener('orbe-hero-up', onUp);
  }, [setHero]);

  // Ao abrir, começa na lista de personagens (ou na aparência, pelo guarda-roupa do Santuário)
  useEffect(() => {
    if (isOpen) setTab(start);
  }, [isOpen, start]);

  if (!isOpen) return null;

  const hero = normalizeHero(rawHero);
  const me = currentChar(hero);
  const mold = getHeroClass(me.cls);
  const making = tab === 'new';
  const plan = getHeroClass(draft.cls); // o que está sendo criado
  const shown = making ? draft : me;
  const look = getLook(hero, me.cls);
  const g = genderOf(me);
  const drawn = me.px[pxKey(me)]; // desenho à mão deste molde
  const nameOf = (c) => charName(c, nick);
  const kind = (c) => `${tx(raceName(c))} · ${tx(skillName(c))}`;

  const power = perksOf(shown);
  const click = (type = 'click') => playSound && playSound(type);
  const close = () => {
    click();
    onClose();
  };
  const go = (id) => {
    click();
    setTab(id);
  };
  const save = (fn) => setHero((prev) => fn(normalizeHero(prev)));
  const patch = (fields) => save((h) => patchChar(h, fields));
  // Tudo que for personalizado fica só no personagem atual (cada raça e gênero lembra a sua aparência)
  const updateLook = (fields) =>
    save((h) => {
      const c = currentChar(h);
      const k = lookKey(c);
      return patchChar(h, { looks: { ...c.looks, [k]: { ...(c.looks[k] || {}), ...fields } } });
    });
  const startNew = () => {
    click();
    setDraft(NEW_CHAR);
    setTab('new');
  };
  const choose = (race, skill) => {
    click('train');
    setDraft((d) => ({ ...d, cls: moldOf(race, skill).id }));
  };
  const create = () => {
    click('train');
    save((h) => addChar(h, { ...draft, name: draft.name.trim() }));
    setTab('edit');
  };
  const remove = async () => {
    if (!(await ask({ title: tx('Excluir personagem?'), message: `${nameOf(me)} (${kind(me)}). ${tx('As ametistas usadas nas skills voltam para você.')}`, yes: tx('Excluir'), danger: true }))) return;
    click('delete');
    save((h) => removeChar(h, me.id));
    settleGems(removeChar(hero, me.id));
    setTab('chars');
  };

  return (
    <div className="modal-backdrop" onClick={drawing ? undefined : close}>
      {drawing && (
        <PixelEditor
          initial={drawing.pixels ? drawing : null}
          lockedName={drawing.name}
          hero={hero}
          playSound={playSound}
          onCancel={() => setDrawing(null)}
          onSave={({ pixels }) => {
            patch({ px: { ...me.px, [pxKey(me)]: pixels } });
            setDrawing(null);
          }}
        />
      )}
      <div className="modal-window hm-window hm2-window" onClick={(e) => e.stopPropagation()}>
        <div className="hm-header">
          <h3>{tx('Personagens')}</h3>
          <div className="hm-tabs">
            {[
              ['chars', 'Meus personagens'],
              ['info', tx('Raças e habilidades')]
            ].map(([id, label]) => (
              <button key={id} type="button" className={(tab === 'info') === (id === 'info') ? 'active' : ''} onClick={() => go(id)}>
                {tx(label)}
              </button>
            ))}
          </div>
          {tab === 'chars' && <GemCount hero={hero} />}
          <button type="button" className="st-close" onClick={close} title={tx('Fechar (Esc)')}>
            ✕
          </button>
        </div>

        {tab === 'chars' && (
          <CharSheet
            hero={hero}
            me={me}
            nameOf={nameOf}
            kind={kind(me)}
            model={<HeroModel hero={hero} rotation={rotation} size={1} />}
            portrait={(c) => <HeroModel hero={heroAs(hero, c.id)} size={0.4} still />}
            gestures={handlers}
            click={click}
            onPick={(id) => save((h) => heroAs(h, id))}
            onNew={startNew}
            onEdit={() => go('edit')}
            onRaise={(up) => {
              patch({ up });
              settleGems(patchChar(hero, { up }));
            }}
          />
        )}
        {tab === 'info' && (
          <div className="hm-body hm2 hm-wide">
            <KindsShowcase />
          </div>
        )}
        {(making || tab === 'edit') && (
        <div className="hm-body hm2">
          {/* Prévia grande, gira arrastando */}
          <div className="hm-preview-col">
            <div className="hm-preview" {...handlers} title={tx('Arraste para virar de lado')}>
              <div className="hm-preview-model">
                <HeroModel hero={making ? { cls: draft.cls, g: draft.g } : hero} rotation={rotation} size={1.25} />
              </div>
              <div className="hm-pedestal" />
              <div className="hm-preview-info">
                <strong>{nameOf(shown)}</strong>
                <span>{kind(shown)}</span>
                <span className="sk-power" title={tx('Para as batalhas')}>
                  {tx('Vida')} <b>{power.life}</b> · {tx('Ataque')} <b>{power.attack}</b>
                </span>
              </div>
            </div>
          </div>

          <div className="hm-panel">
            {making && (
              <div className="hm-colors">
                <div className="hm-bar">
                  <button type="button" className="hm-reset" onClick={() => go('chars')}>
                    {tx('Voltar')}
                  </button>
                  <strong>{tx('Novo personagem')}</strong>
                  <button type="button" className="hm-create" onClick={create}>
                    {tx('Criar personagem')}
                  </button>
                </div>
                <NameAndGender name={draft.name} nick={nick} g={draft.g} onName={(name) => setDraft((d) => ({ ...d, name }))} onGender={(v) => { click(); setDraft((d) => ({ ...d, g: v })); }} />
                <section>
                  <h4>{tx('Raça')}</h4>
                  <div className="hm-races">
                    {RACES.map((r) => {
                      const cls = moldOf(r.id, plan.skill).id;
                      return (
                        <button key={r.id} type="button" className={`hm-race ${plan.race === r.id ? 'active' : ''}`} aria-pressed={plan.race === r.id} onClick={() => plan.race !== r.id && choose(r.id, plan.skill)}>
                          <span className="hm-race-model">
                            <HeroModel hero={{ cls, g: draft.g }} size={0.56} still />
                          </span>
                          <b>{tx(r.names[draft.g])}</b>
                          <small>{tx(r.desc)}</small>
                          <RaceTraits race={r.id} />
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section>
                  <h4>{tx('Habilidade')}</h4>
                  <div className="hm-skills">
                    {SKILLS.map((sk) => {
                      const c = moldOf(plan.race, sk.id);
                      return (
                        <button key={sk.id} type="button" className={`hm-skill ${plan.skill === sk.id ? 'active' : ''}`} aria-pressed={plan.skill === sk.id} onClick={() => plan.skill !== sk.id && choose(plan.race, sk.id)}>
                          <img src={weaponPic(c.weapon)} alt="" draggable={false} />
                          <span>
                            <b>{tx(sk.names[draft.g])}</b>
                            <small>{tx(WEAPON_NAMES[c.weapon])}</small>
                            <small>{tx(sk.desc)}</small>
                            <ClassTraits skill={sk.id} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {tab === 'edit' && (
              <div className="hm-colors">
                <div className="hm-bar">
                  <button type="button" className="hm-reset" onClick={() => go('chars')}>
                    {tx('Voltar')}
                  </button>
                  <strong>{kind(me)}</strong>
                  {hero.chars.length > 1 && (
                    <button type="button" className="hm-reset" onClick={remove}>
                      {tx('Excluir')}
                    </button>
                  )}
                </div>
                <NameAndGender name={me.name} nick={nick} g={g} onName={(name) => patch({ name })} onGender={(v) => { click('train'); patch({ g: v }); }} />
                {!drawn && (
                  <>
                <section>
                  <h4>{tx('Cabelo')}</h4>
                  <OptionChips options={HAIR_STYLES_2D} value={look.hairStyle} onPick={(v) => updateLook({ hairStyle: v })} click={click} />
                  <Swatches colors={HAIR_COLORS} value={look.hair} onPick={(v) => updateLook({ hair: v })} click={click} />
                </section>
                <section>
                  <h4>{tx('Barba')}</h4>
                  <OptionChips options={BEARD_STYLES_2D} value={look.beard} onPick={(v) => updateLook({ beard: v })} click={click} />
                </section>
                <section>
                  <h4>{tx('Rosto')}</h4>
                  <OptionChips options={EYE_STYLES_2D} value={look.eyes} onPick={(v) => updateLook({ eyes: v })} click={click} />
                  <OptionChips options={MOUTH_STYLES_2D} value={look.mouth} onPick={(v) => updateLook({ mouth: v })} click={click} />
                  <div className="hm-chips hm-chips-gap">
                    <button type="button" className={`hm-chip ${look.blush ? 'active' : ''}`} onClick={() => { click(); updateLook({ blush: !look.blush }); }}>
                      {tx('Bochechas rosadas')}
                    </button>
                    <button type="button" className={`hm-chip ${look.ears === 'elfo' ? 'active' : ''}`} onClick={() => { click(); updateLook({ ears: look.ears === 'elfo' ? null : 'elfo' }); }}>
                      {tx('Orelhas de elfo')}
                    </button>
                  </div>
                  <p className="hm-hint hm-hint-gap">{tx('Cor dos olhos')}</p>
                  <Swatches colors={EYE_COLORS} value={look.eye} onPick={(v) => updateLook({ eye: v })} click={click} />
                  <p className="hm-hint hm-hint-gap">{tx('Pele')}</p>
                  <Swatches colors={SKIN_COLORS} value={look.skin} onPick={(v) => updateLook({ skin: v })} click={click} />
                </section>
                <section>
                  <h4>{tx('Roupa')}</h4>
                  <OptionChips options={CUTS_2D} value={look.cut} onPick={(v) => updateLook({ cut: v })} click={click} />
                  <p className="hm-hint hm-hint-gap">{tx('No peito')}</p>
                  <OptionChips options={CHESTS_2D} value={look.chest} onPick={(v) => updateLook({ chest: v })} click={click} />
                  <p className="hm-hint hm-hint-gap">{tx('Cor da roupa')}</p>
                  <Swatches colors={OUTFIT_COLORS} value={look.outfit} onPick={(v) => updateLook({ outfit: v })} click={click} />
                  <p className="hm-hint hm-hint-gap">{tx('Mangas, alça e detalhes')}</p>
                  <Swatches colors={DETAIL_COLORS} value={look.outfit2} onPick={(v) => updateLook({ outfit2: v })} click={click} />
                  <p className="hm-hint hm-hint-gap">{tx('Calça')}</p>
                  <Swatches colors={PANTS_COLORS} value={look.pants} onPick={(v) => updateLook({ pants: v })} click={click} />
                  <p className="hm-hint hm-hint-gap">{tx('Sapatos')}</p>
                  <Swatches colors={SHOE_COLORS} value={look.shoes} onPick={(v) => updateLook({ shoes: v })} click={click} />
                </section>
                {look.wings && (
                  <section>
                    <h4>{tx('Asas')}</h4>
                    <Swatches colors={WING_COLORS} value={look.wings} onPick={(v) => updateLook({ wings: v })} click={click} />
                  </section>
                )}
                    <section>
                      <h4>{tx('Na cabeça e na mão')}</h4>
                      <OptionChips
                        options={[{ id: 'nada', name: 'Nada' }, ...HATS_2D]}
                        value={look.headgear && look.hat ? look.hat : 'nada'}
                        onPick={(v) => updateLook(v === 'nada' ? { headgear: false } : { headgear: true, hat: v })}
                        click={click}
                      />
                      <div className="hm-chips hm-chips-gap">
                        <button type="button" className={`hm-chip ${look.item ? 'active' : ''}`} aria-pressed={Boolean(look.item)} onClick={() => { click(); updateLook({ item: !look.item }); }}>
                          {tx(mold.itemName)}
                        </button>
                      </div>
                      <p className="hm-hint hm-hint-gap">{tx('Detalhes (gema, pena, penacho)')}</p>
                      <Swatches colors={TRIM_COLORS} value={look.trim} onPick={(v) => updateLook({ trim: v })} click={click} />
                    </section>
                  </>
                )}
                <section>
                  <h4>{tx('Pixel art')}</h4>
                  <p className="hm-hint">
                    {drawn
                      ? tx('Este personagem está com o seu desenho. As outras opções voltam a valer quando você voltar ao molde.')
                      : tx('Abra o personagem no criador e pinte pixel por pixel o que quiser mudar.')}
                  </p>
                  <div className="hm-chips">
                    <button
                      type="button"
                      className="hm-chip active"
                      onClick={async () => {
                        click();
                        const skinPx = drawn ? null : await loadSkinPixels(heroSkinPath(me.cls, isOther(me.cls, me.g)), GRID.c0, GRID.r0);
                        setDrawing({ name: nameOf(me), pixels: drawn || skinPx || pixelsFromHero(me.cls, look) });
                      }}
                    >
                      {tx('Editar em pixel art')}
                    </button>
                    {drawn ? (
                      <button
                        type="button"
                        className="hm-chip"
                        onClick={async () => {
                          if (!(await ask({ title: tx('Voltar ao molde?'), message: tx('O desenho em pixel art deste personagem será apagado.'), yes: tx('Voltar') }))) return;
                          click('delete');
                          const { [pxKey(me)]: _, ...px } = me.px;
                          patch({ px });
                        }}
                      >
                        {tx('Voltar ao molde')}
                      </button>
                    ) : (
                      <button type="button" className="hm-chip" onClick={() => { click(); setDrawing({ name: nameOf(me), pixels: null }); }}>
                        {tx('Desenhar do zero')}
                      </button>
                    )}
                  </div>
                </section>
                {!drawn && (
                  <button
                    type="button"
                    className="hm-reset"
                    onClick={() => {
                      click('delete');
                      patch({ looks: { ...me.looks, [lookKey(me)]: {} } });
                    }}
                  >
                    {tx('Restaurar padrão')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
