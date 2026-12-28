import PasswordsManager from '../shared/PasswordsManager.jsx';
import { hasVault } from '../shared/vault.js';
import React, { useEffect, useState } from 'react';
import './Settings.css';
import { useLanguage, LANGUAGES, tx } from '../i18n/index.jsx';
import { useMode, MODES, setMode } from '../modes/modeState.js';
import { useUiTheme, setDark, setStyle, setPadraoAccent, PADRAO_ACCENTS } from '../shared/uiTheme.js';
import { useModeActions } from '../shared/modeBridge.js';
import RtIcon from '../rotinas/RtIcon.jsx';
import { useSoundSettings, setSoundSettings, sfx, keySound, KEY_STYLES, KEY_EXTRAS, keyStyleOf } from '../modes/arvore/lib/sound.js';
import { TRACKS } from '../modes/arvore/lib/music.js';
import { isDesktopApp, useDesktopSettings } from '../shared/desktop.js';
import { setReleaseNotesOpen } from '../shared/ReleaseNotes.jsx';
import { APP_VERSION, DOWNLOADS, IS_IOS_HOME, PLATFORM, PLATFORM_LABEL, RELEASES_PAGE, checkForUpdate, downloadFor, hasUpdate, installUpdate, openDownload, useUpdate, visitorSystem } from '../shared/updater.js';
import { startTutorial } from '../shared/tutorial.js';
import ControlsPanel from '../shared/ControlsPanel.jsx';
import { CloudCard } from '../shared/cloud/CloudPanel.jsx';
import { autoBackupError, autoSnapshot, daysSince, hasDesktopFolder, lastAutoAt, lastBackupAt, listSnapshots, openDesktopFolder, readSnapshot } from '../shared/autoBackup.js';
import { useNeuronios } from '../modes/neuronios/store.js';

// Interruptor no padrão das Configurações
function Toggle({ title, desc, checked, onChange }) {
  return (
    <label className="st-row st-toggle-row">
      <div className="st-row-text">
        <strong>{title}</strong>
        {desc && <span>{desc}</span>}
      </div>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="st-switch" />
    </label>
  );
}

// Opções do editor de notas e do Kanban guardadas no aparelho
const readLocal = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
};
const writeLocal = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* só não lembra */
  }
};

// Categorias da janela principal (cada uma abre a janelinha dela)
const SECTIONS = [
  ['aparencia', '🎨', 'Aparência'],
  ['idioma', '🌐', 'Idioma'],
  ['som', '🔊', 'Som'],
  ['habilidades', '🧩', 'Habilidades'],
  ['santuario', '🏕️', 'Santuário'],
  ['neuronios', '🧠', 'Neurônios'],
  ['notas', '✏️', 'Notas e Kanban'],
  ['senhas', '🔐', 'Senhas'],
  ['app', '💻', 'App e downloads']
];

// =========================================================
// CONFIGURAÇÕES (Esc)
// Janela principal limpa: só as categorias, com um resumo de cada.
// Clicar numa categoria abre uma janela menor por cima, com as opções.
// Todas as categorias aparecem em qualquer modo.
// =========================================================
// cópias automáticas (uma por dia, sozinhas) + quando foi o último backup em arquivo
function AutoBackupRow({ onRestore, click }) {
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const load = () => listSnapshots().then(setList);
  useEffect(() => {
    load();
  }, []);
  const ago = (t) => {
    const d = daysSince(t);
    if (d === null) return tx('nunca');
    if (d === 0) return tx('hoje');
    if (d === 1) return tx('ontem');
    return tx('há {n} dias', { n: d });
  };
  const fmt = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  return (
    <div className="st-autobk">
      <div className="st-autobk-head">
        <span aria-hidden="true">🛟</span>
        <div>
          <strong>{tx('Cópias automáticas')}</strong>
          <small>
            {tx('Uma por dia, sozinhas')}
            {hasDesktopFolder() ? ` · ${tx('também em Documentos/ORBE-G')}` : ''} · {tx('última')}: {ago(lastAutoAt())} · {tx('backup em arquivo')}: {ago(lastBackupAt())}
          </small>
          {autoBackupError() && <small role="alert">{tx('A última cópia automática falhou: {msg}', { msg: autoBackupError().msg })}</small>}
        </div>
        <button
          type="button"
          className="st-btn"
          disabled={busy}
          onClick={async () => {
            click();
            setBusy(true);
            try {
              await autoSnapshot({ force: true });
              await load();
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? '⏳' : `➕ ${tx('Fazer cópia agora')}`}
        </button>
        <button
          type="button"
          className="st-btn"
          onClick={() => {
            click();
            setShow((v) => !v);
          }}
        >
          {show ? tx('Esconder') : `${tx('Ver cópias')} (${list.length})`}
        </button>
        {hasDesktopFolder() && (
          <button
            type="button"
            className="st-btn"
            onClick={() => {
              click();
              openDesktopFolder();
            }}
          >
            📂 {tx('Abrir pasta')}
          </button>
        )}
      </div>
      {show && (
        <div className="st-autobk-list">
          {!list.length && <small>{tx('Ainda não tem cópia automática. A primeira é feita uns segundos depois de abrir o programa.')}</small>}
          {list.map((c) => (
            <div key={c.key} className="st-autobk-item">
              <span>
                {c.date.toLocaleString()} · {fmt(c.size)}
              </span>
              <button
                type="button"
                className="st-btn"
                onClick={async () => {
                  click();
                  const bytes = await readSnapshot(c.key);
                  if (bytes && onRestore) onRestore(bytes, c.date.toLocaleString());
                }}
              >
                ↩ {tx('Restaurar')}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsModal({
  isOpen,
  onClose,
  playSound,
  themeName,
  themeColor,
  boxColorType,
  setBoxColorType,
  linkSkillsByCategory,
  setLinkSkillsByCategory,
  onOpenTheme,
  onOpenLayoutEditor,
  onOpenFolders,
  onOpenCommands,
  onExport,
  onImport,
  onRestoreBytes,
  backupBusy = false
}) {
  const { lang, setLanguage } = useLanguage();
  const mode = useMode();
  const ui = useUiTheme();
  const arvore = useModeActions('arvore');
  const growth = useModeActions('arvoreGrowth');
  // Neurônios: as opções do mapa vêm direto das notas (funcionam em qualquer modo)
  const nr = useNeuronios();
  const nrView = nr.view || {};
  const sound = useSoundSettings();
  const [moreSounds, setMoreSounds] = useState(null); // "+Sons" do teclado
  const [desk, setDesk] = useDesktopSettings();
  const upd = useUpdate();
  const [section, setSection] = useState(null);
  const [dataOpen, setDataOpen] = useState(false); // "Seus dados": nuvem e cópias automáticas
  // opções locais do ✏️ e do Kanban (valem na próxima vez que abrirem)
  const [notesView, setNotesView] = useState(() => readLocal('nr-notes-view', 'large'));
  const [kbView, setKbView] = useState(() => readLocal('kb-view', 'large'));
  const [toolbarHidden, setToolbarHidden] = useState(() => {
    try {
      return localStorage.getItem('nr-toolbar-hidden-v2') !== '0';
    } catch {
      return true;
    }
  });

  // Esc com uma categoria aberta: fecha só ela (a janela principal continua)
  useEffect(() => {
    if (!section) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || document.querySelector('.ui-dialog-backdrop')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setSection(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [section]);
  useEffect(() => {
    if (!isOpen) setSection(null);
  }, [isOpen]);

  if (!isOpen) return null;
  const modeName = (MODES.find((m) => m.id === mode) || {}).name;

  const click = (type = 'click') => playSound && playSound(type);
  const close = () => {
    click();
    onClose();
  };
  const open = (fn) => () => {
    click();
    fn();
  };

  // Resumo que aparece embaixo do nome de cada categoria
  const summary = {
    aparencia: `${ui.style === 'padrao' ? tx('Padrão') : tx('Gameficado')} · ${ui.dark ? tx('Noturno') : tx('Claro')}`,
    idioma: (LANGUAGES.find((l) => l.code === lang) || {}).native || lang,
    som: `${sound.ambient ? `${tx((TRACKS.find((t) => t.id === sound.music) || TRACKS[0]).name)}` : tx('Sem música')} · ${Math.round((sound.volume || 0) * 100)}%`,
    habilidades: linkSkillsByCategory ? tx('Interligadas por categoria') : tx('Ordem manual'),
    santuario: tx('Teclas, controle e crescimento'),
    neuronios: [nrView.tagNodes ? tx('Tags no mapa') : null, nrView.hideOrphans ? tx('Só ligados') : null].filter(Boolean).join(' · ') || tx('Mapa completo'),
    notas: tx('Janelas e barra de formatação'),
    senhas: hasVault() ? tx('Cofre trancado') : tx('Crie o seu cofre'),
    app: isDesktopApp ? tx('Bandeja, iniciar com o PC e downloads') : tx('Baixar para PC e celular'),
  };

  const sizeSeg = (value, onPick) => (
    <div className="st-segmented">
      {[
        ['small', tx('Pequena')],
        ['large', tx('Grande')],
        ['full', tx('Tela cheia')]
      ].map(([v, label]) => (
        <button
          key={v}
          type="button"
          className={value === v ? 'active' : ''}
          onClick={() => {
            click();
            onPick(v);
          }}
        >
          {tx(label)}
        </button>
      ))}
    </div>
  );

  // ---------- Conteúdo de cada categoria ----------
  const renderSection = (id) => {
    if (id === 'aparencia')
      return (
        <>
          <div className="st-row">
            <div className="st-row-text">
              <strong>{tx('Estilo')}</strong>
              <span>{tx('Padrão: limpo, em preto e branco. Gameficado: temas de jogo.')}</span>
            </div>
            <div className="st-segmented">
              <button
                type="button"
                className={ui.style === 'padrao' ? 'active' : ''}
                onClick={() => {
                  click('train');
                  setStyle('padrao');
                }}
              >
                {tx('Padrão')}
              </button>
              <button
                type="button"
                className={ui.style === 'gamificado' ? 'active' : ''}
                onClick={() => {
                  click('train');
                  setStyle('gamificado');
                }}
              >
                {tx('Gameficado')}
              </button>
            </div>
          </div>
          <Toggle
            title={tx('Modo noturno')}
            desc={tx('Desligado: tudo fica claro. Também troca o dia/noite do Santuário.')}
            checked={ui.dark}
            onChange={(v) => {
              click();
              setDark(v);
            }}
          />
          {ui.style === 'padrao' ? (
            <div className="st-row st-row-col">
              <div className="st-row-text">
                <strong>{tx('Cor de destaque')}</strong>
                <span>{tx('O fundo continua neutro; o destaque aparece nos botões e seleções.')}</span>
              </div>
              <div className="st-accents" data-keep-colors>
                {PADRAO_ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`st-accent ${ui.accent === a.id ? 'active' : ''}`}
                    onClick={() => {
                      click('train');
                      setPadraoAccent(a.id);
                    }}
                    title={tx(a.name)}
                    aria-label={tx(a.name)}
                  >
                    <span style={{ background: ui.dark ? a.dark : a.light }} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="st-row">
              <div className="st-row-text">
                <strong>{tx('Tema de cores')}</strong>
                <span>
                  {tx('Atual')}: <em className="st-theme-name" data-keep-colors>
                    <i style={{ background: themeColor }} aria-hidden="true" />
                    {tx(themeName)}
                  </em>
                </span>
              </div>
              <button type="button" className="st-btn" onClick={open(onOpenTheme)}>
                {tx('Escolher')} <kbd>C</kbd>
              </button>
            </div>
          )}
          <div className="st-row">
            <div className="st-row-text">
              <strong>{tx('Cor das caixas de habilidade')}</strong>
              <span>{tx('Fundo dos cards na tela das Habilidades')}</span>
            </div>
            <div className="st-segmented">
              <button
                type="button"
                className={boxColorType !== 'theme' ? 'active' : ''}
                onClick={() => {
                  click();
                  setBoxColorType('default');
                }}
              >
                {tx('Padrão')}
              </button>
              <button
                type="button"
                className={boxColorType === 'theme' ? 'active' : ''}
                onClick={() => {
                  click();
                  setBoxColorType('theme');
                }}
              >
                {tx('Do tema')}
              </button>
            </div>
          </div>
          <button type="button" className="st-btn wide" onClick={open(onOpenTheme)}>
            <span>🎨 {tx('Abrir a janela de temas')}</span> <kbd>C</kbd>
          </button>
        </>
      );
    if (id === 'idioma')
      return (
        <div className="st-langs">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              className={`st-lang ${lang === l.code ? 'active' : ''}`}
              onClick={() => {
                if (lang !== l.code) click('train');
                setLanguage(l.code);
              }}
            >
              <span className="st-lang-flag">{l.flag}</span>
              <span>{l.native}</span>
            </button>
          ))}
        </div>
      );
    if (id === 'som') {
      const slider = (label, keyName, disabled = false) => (
        <div className="st-row">
          <div className="st-row-text">
            <strong>{label}</strong>
            <span>{Math.round((sound[keyName] ?? 0) * 100)}%</span>
          </div>
          <input className="st-range" type="range" min="0" max="1" step="0.05" value={sound[keyName] ?? 0} disabled={disabled} onChange={(e) => setSoundSettings({ [keyName]: Number(e.target.value) })} />
        </div>
      );
      const keyCard = (k) => (
        <button
          key={k.id}
          type="button"
          className={`st-track ${keyStyleOf(sound.typingStyle) === k.id ? 'on' : ''}`}
          onClick={() => {
            setSoundSettings({ typingStyle: k.id });
            // amostra: algumas teclas e um Enter
            [['key', 0], ['key', 130], ['key', 250], ['key', 390], ['space', 540], ['enter', 760]].forEach(([kd, at]) =>
              setTimeout(() => {
                keySound(kd, false, k.id);
                setTimeout(() => keySound(kd, true, k.id), 60);
              }, at)
            );
          }}
        >
          <span style={k.color ? { color: k.color } : undefined}><RtIcon name={k.icon} size={22} /></span>
          <b>{tx(k.name)}</b>
          <small>{tx(k.desc)}</small>
        </button>
      );
      // aberto se a pessoa abriu, ou se o som atual é um dos extras
      const showExtras = moreSounds ?? KEY_EXTRAS.some((k) => k.id === keyStyleOf(sound.typingStyle));
      return (
        <>
          {slider(tx('Volume geral'), 'volume')}
          <Toggle title={tx('Música')} desc={tx('Música de fundo, gerada ao vivo (nunca repete igual)')} checked={sound.ambient} onChange={(v) => setSoundSettings({ ambient: v })} />
          <div className="st-tracks">
            {TRACKS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`st-track ${sound.music === t.id ? 'on' : ''}`}
                onClick={() => {
                  setSoundSettings({ music: t.id, ambient: true });
                  setTimeout(() => sfx.play('ui'), 50);
                }}
              >
                <span><RtIcon name={t.icon} size={22} /></span>
                <b>{tx(t.name)}</b>
                <small>{tx(t.desc)}</small>
              </button>
            ))}
          </div>
          {slider(tx('Volume da música'), 'musicVolume', !sound.ambient)}
          <Toggle
            title={tx('Efeitos sonoros')}
            desc={tx('Cliques, conquistas e ações (sempre no tom da música)')}
            checked={sound.enabled}
            onChange={(v) => {
              setSoundSettings({ enabled: v });
              if (v) sfx.play('success');
            }}
          />
          {slider(tx('Volume dos efeitos'), 'sfxVolume', !sound.enabled)}
          <Toggle
            title={tx('⌨️ Som de teclado')}
            desc={tx('Ao digitar em qualquer lugar do programa (notas, tarefas, buscas…)')}
            checked={sound.typing !== false}
            onChange={(v) => {
              setSoundSettings({ typing: v });
              if (v) setTimeout(() => keySound('key'), 30);
            }}
          />
          {slider(tx('Volume do teclado'), 'typingVolume', sound.typing === false)}
          <div className={`st-tracks ${sound.typing === false ? 'st-off' : ''}`}>
            {KEY_STYLES.map(keyCard)}
          </div>
          <button
            type="button"
            className={`st-btn st-more-sounds ${sound.typing === false ? 'st-off' : ''}`}
            aria-expanded={showExtras}
            onClick={() => setMoreSounds(!showExtras)}
          >
            <RtIcon name={showExtras ? 'up' : 'plus'} size={14} /> {tx('Sons')}
          </button>
          {showExtras && <div className={`st-tracks ${sound.typing === false ? 'st-off' : ''}`}>{KEY_EXTRAS.map(keyCard)}</div>}
          {sound.enabled && (
            <div className="st-row st-sound-test">
              <div className="st-row-text">
                <strong>{tx('Testar')}</strong>
              </div>
              <div className="st-sound-btns">
                {[
                  ['ui', '🖱️'],
                  ['success', '⭐'],
                  ['save', '🔔'],
                  ['remove', '🗑️'],
                  ['error', '⚠️']
                ].map(([n, ic]) => (
                  <button key={n} type="button" className="st-btn" onClick={() => sfx.play(n)} title={n}>
                    {ic}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      );
    }
    if (id === 'habilidades')
      return (
        <>
          <label className="st-row st-toggle-row">
            <div className="st-row-text">
              <strong>{tx('Interligar por categoria')}</strong>
              <span>{linkSkillsByCategory ? tx('Habilidades da mesma categoria ficam interligadas') : tx('As habilidades seguem só a ordem manual')}</span>
            </div>
            <input
              type="checkbox"
              checked={!!linkSkillsByCategory}
              onChange={() => {
                click();
                setLinkSkillsByCategory(!linkSkillsByCategory);
              }}
            />
            <span className="st-switch" />
          </label>
          <div className="st-actions list">
            <button type="button" className="st-btn wide" onClick={open(onOpenLayoutEditor)}>
              <span>{tx('Organizar habilidades (ordem, ocultas e pastas)')}</span> <kbd>L</kbd>
            </button>
            <button type="button" className="st-btn wide" onClick={open(onOpenFolders)}>
              <span>🗂️ {tx('Pastas')}</span> <kbd>G</kbd>
            </button>
          </div>
        </>
      );
    if (id === 'santuario') {
      if (mode !== 'arvore' || !arvore)
        return (
          <>
            <p className="st-note">{tx('Estas opções ficam no próprio Santuário. Abra-o e elas aparecem aqui.')}</p>
            <button
              type="button"
              className="st-btn primary wide"
              onClick={() => {
                click('train');
                setMode('arvore');
              }}
            >
              <span>🏕️ {tx('Ir para o Santuário')}</span>
            </button>
            <ControlsPanel />
          </>
        );
      return (
        <>
          {growth && (
            <>
              <Toggle
                title={tx('Dividir o tronco ao crescer')}
                desc={tx('Com muitos galhos, o tronco vira dois (um saindo do outro)')}
                checked={growth.fork === true}
                onChange={(v) => {
                  click();
                  growth.setFork(v);
                }}
              />
              <Toggle
                title={tx('Árvores novas ao lado')}
                desc={growth.allowTrees ? tx('Quando ficar grande demais, os galhos novos crescem numa árvore ligada pelas raízes') : tx('Recusado: todos os galhos ficam numa árvore só')}
                checked={growth.allowTrees}
                onChange={(v) => {
                  click();
                  growth.setAllowTrees(v);
                }}
              />
              {growth.extraTrees && (
                <div className="st-actions list">
                  <button
                    type="button"
                    className="st-btn wide"
                    onClick={() => {
                      click();
                      growth.mergeTrees();
                    }}
                  >
                    <span>🌳 {tx('Recusar árvores extras e juntar numa só')}</span>
                  </button>
                </div>
              )}
            </>
          )}
          <div className="st-actions list">
            <button type="button" className="st-btn wide" onClick={open(arvore.shuffle)}>
              <span>🔀 {tx('Aleatorizar galhos')}</span> <kbd>Ctrl+M</kbd>
            </button>
            <button
              type="button"
              className="st-btn wide"
              onClick={() => {
                click();
                onClose();
                arvore.openRevisions();
              }}
            >
              <span>🕰️ {tx('Pontos de restauração (diários)')}</span>
            </button>
          </div>
          <ControlsPanel />
        </>
      );
    }
    if (id === 'neuronios')
      return (
        <>
          <Toggle
            title={tx('Tags no mapa')}
            desc={tx('Mostra as tags como nós ligados aos neurônios')}
            checked={Boolean(nrView.tagNodes)}
            onChange={(v) => {
              click();
              nr.setView({ tagNodes: v });
            }}
          />
          <Toggle
            title={tx('Esconder neurônios sem ligação')}
            desc={tx('Deixa no mapa só quem está ligado a alguém')}
            checked={Boolean(nrView.hideOrphans)}
            onChange={(v) => {
              click();
              nr.setView({ hideOrphans: v });
            }}
          />
        </>
      );
    if (id === 'senhas') return <PasswordsManager click={() => click()} />;
    if (id === 'notas')
      return (
        <>
          <div className="st-row st-row-col">
            <div className="st-row-text">
              <strong>✏️ {tx('Tamanho da janela de notas')}</strong>
              <span>{tx('Vale na próxima vez que abrir')}</span>
            </div>
            {sizeSeg(notesView, (v) => {
              setNotesView(v);
              writeLocal('nr-notes-view', v);
            })}
          </div>
          <Toggle
            title={tx('Barra de formatação escondida')}
            desc={tx('Fica só a setinha; clicar nela mostra a barra')}
            checked={toolbarHidden}
            onChange={(v) => {
              click();
              setToolbarHidden(v);
              try {
                localStorage.setItem('nr-toolbar-hidden-v2', v ? '1' : '0');
              } catch {
                /* só não lembra */
              }
              window.dispatchEvent(new CustomEvent('nr-toolbar-hidden', { detail: v }));
            }}
          />
          <div className="st-row st-row-col">
            <div className="st-row-text">
              <strong>▦ {tx('Tamanho da janela do Kanban')}</strong>
              <span>{tx('Vale na próxima vez que abrir')}</span>
            </div>
            {sizeSeg(kbView, (v) => {
              setKbView(v);
              writeLocal('kb-view', v);
            })}
          </div>
        </>
      );
    if (id === 'app')
      return (
        <>
          {isDesktopApp && (
            <>
              <Toggle
                title={tx('Manter aberto na bandeja ao fechar')}
                desc={tx('Fechar a janela deixa o ORBE-G perto do relógio; para sair de vez use "Sair" no ícone da bandeja')}
                checked={desk ? desk.closeToTray : true}
                onChange={(v) => {
                  click();
                  setDesk({ closeToTray: v });
                }}
              />
              <Toggle
                title={tx('Iniciar junto com o PC')}
                desc={desk && desk.canStartWithPc === false ? tx('Só funciona no app instalado') : tx('Abre escondido na bandeja quando o Windows liga')}
                checked={desk ? desk.openAtLogin : false}
                onChange={(v) => {
                  click();
                  setDesk({ openAtLogin: v });
                }}
              />
            </>
          )}
          <div className="st-downloads">
            <strong>⬇ {tx('Baixar o ORBE-G')}</strong>
            <div className="st-download-btns">
              {Object.entries(DOWNLOADS).map(([dl, d]) => (
                <button
                  key={dl}
                  type="button"
                  className={`st-download ${visitorSystem === dl ? 'mine' : ''}`}
                  title={tx(d.file)}
                  onClick={() => {
                    click();
                    downloadFor(dl);
                  }}
                >
                  <span className="st-download-ico">{d.icon}</span>
                  <span>{tx(d.label)}</span>
                  {visitorSystem === dl && <small>{PLATFORM === dl || (dl === 'iphone' && IS_IOS_HOME) ? tx('este app') : tx('seu sistema')}</small>}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="st-download-page"
              onClick={() => {
                click();
                openDownload(RELEASES_PAGE);
              }}
            >
              🔗 {tx('Página de downloads e novidades')}
            </button>
          </div>
          <div className="st-row">
            <div className="st-row-text">
              <strong>{tx('Tutorial')}</strong>
              <span>{tx('Passeio rápido pelos 3 modos: Habilidades, Santuário e Neurônios')}</span>
            </div>
            <button
              type="button"
              className="st-btn"
              onClick={() => {
                click();
                onClose();
                startTutorial();
              }}
            >
              ▶ {tx('Ver tutorial')}
            </button>
          </div>
        </>
      );
    return null;
  };

  const current = SECTIONS.find((s) => s[0] === section);

  return (
    <div className="modal-backdrop st-blur" onClick={close}>
      <div className="modal-window st-window st-window-grid" onClick={(e) => e.stopPropagation()}>
        <div className="st-header">
          <div>
            <h3>⚙️ {tx('Configurações')}</h3>
            <p>{tx('Vale para todos os modos')} · v{APP_VERSION}</p>
          </div>
          <button type="button" className="st-close" onClick={close} title={tx('Fechar (Esc)')}>
            ✕
          </button>
        </div>

        {/* Atualização: sempre à vista, em cima de tudo */}
        <div className={`st-backup st-upd-card ${hasUpdate(upd) ? 'has-update' : ''}`}>
          <span className="st-backup-ico" aria-hidden="true">
            ⟳
          </span>
          <div className="st-backup-text">
            <strong>
              {tx('Atualização')}
              {hasUpdate(upd) && <span className="st-update-tag">{tx('Nova versão!')}</span>}
            </strong>
            <small>
              {tx(PLATFORM_LABEL)} · v{APP_VERSION}
              {upd.status === 'none' && ` · ${tx('Você está na versão mais recente')}`}
              {upd.status === 'checking' && ` · ${tx('Procurando…')}`}
              {upd.status === 'error' && ` · ${tx('Não deu para verificar agora')}`}
              {hasUpdate(upd) && upd.version && upd.version !== 'nova' && ` → v${upd.version}`}
              {upd.status === 'downloading' && ` · ${tx('Baixando')} ${upd.progress || 0}%`}
            </small>
          </div>
          <div className="st-backup-btns">
            <button
              type="button"
              className="st-btn"
              onClick={() => {
                click();
                setReleaseNotesOpen(true);
              }}
              title={tx('O que mudou em cada versão')}
            >
              📜 {tx('Notas de atualização')}
            </button>
            {hasUpdate(upd) ? (
              <button
                type="button"
                className="st-btn primary st-update-btn"
                onClick={() => {
                  click('train');
                  installUpdate();
                }}
                title={PLATFORM === 'windows' ? tx('Baixa, fecha e reinstala sozinho') : PLATFORM === 'web' ? tx('Recarrega com a versão nova') : tx('Baixa o instalador da versão nova')}
              >
                ⟳ {tx('Atualizar')}
              </button>
            ) : (
              <button
                type="button"
                className="st-btn"
                disabled={upd.status === 'checking' || upd.status === 'downloading'}
                onClick={() => {
                  click();
                  checkForUpdate();
                }}
              >
                {upd.status === 'downloading' ? `⬇ ${upd.progress || 0}%` : `🔄 ${tx('Procurar')}`}
              </button>
            )}
          </div>
        </div>

        {/* 💾 Seus dados: a NUVEM é o principal; backup em arquivo e cópias automáticas ficam no "Mais" */}
        <div className={`st-data ${dataOpen ? 'open' : ''}`}>
          <div className="st-data-cloud">
            <CloudCard click={click} />
            <button type="button" className={`st-btn st-data-more-btn ${dataOpen ? 'on' : ''}`} onClick={() => (click(), setDataOpen((v) => !v))} title={tx('Backup em arquivo e cópias automáticas')}>
              {dataOpen ? tx('Menos ▴') : tx('Mais ▾')}
            </button>
          </div>
          {dataOpen && (
            <div className="st-data-more">
              <div className="st-backup st-data-file">
                <span className="st-backup-ico" aria-hidden="true">
                  🗂️
                </span>
                <div className="st-backup-text">
                  <strong>{tx('Backup em arquivo')}</strong>
                  <small>{tx('Tudo de todos os perfis num arquivo só (com fotos e áudios).')}</small>
                </div>
                <div className="st-backup-btns">
                  <button type="button" className="st-btn" onClick={onExport} disabled={backupBusy}>
                    {backupBusy ? `⏳ ${tx('Gerando…')}` : `⬇️ ${tx('Fazer backup')}`}
                  </button>
                  <button type="button" className="st-btn" onClick={open(onImport)}>
                    ⬆️ {tx('Importar')}
                  </button>
                </div>
              </div>
              <AutoBackupRow onRestore={onRestoreBytes} click={click} />
            </div>
          )}
        </div>

        <div className="st-tiles">
          {SECTIONS.map(([id, icon, name]) => (
            <button
              key={id}
              type="button"
              className={`st-tile ${section === id ? 'active' : ''}`}
              onClick={() => {
                click();
                setSection(id);
              }}
            >
              <span className="st-tile-ico" aria-hidden="true">
                {icon}
              </span>
              <span className="st-tile-text">
                <strong>{tx(name)}</strong>
                <small>{tx(summary[id])}</small>
              </span>
              <span className="st-tile-go" aria-hidden="true">
                ›
              </span>
            </button>
          ))}
        </div>

        <div className="st-footer st-footer-row">
          <button type="button" className="st-link" onClick={open(onOpenCommands)}>
            ⌨️ {tx('Ver os atalhos de {mode}', { mode: tx(modeName) })}
          </button>
          <span>{tx('Feito por Ricardo Bezerra :D')}</span>
        </div>
      </div>

      {/* Janela menor da categoria escolhida */}
      {current && (
        <div
          className="st-sub-backdrop"
          onClick={(e) => {
            e.stopPropagation();
            setSection(null);
          }}
        >
          <div className="modal-window st-window st-sub-window" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={tx(current[2])}>
            <div className="st-header">
              <button type="button" className="st-back" onClick={() => (click(), setSection(null))} title={tx('Voltar (Esc)')} aria-label={tx('Voltar')}>
                ‹
              </button>
              <h3>
                {tx(current[1])} {tx(current[2])}
              </h3>
              <button type="button" className="st-close" onClick={close} title={tx('Fechar tudo')}>
                ✕
              </button>
            </div>
            <div className="st-body st-sub-body">{renderSection(current[0])}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================
// COMANDOS DO SISTEMA — lista completa, agrupada
// =========================================================
// Atalhos que valem nos três modos
const SHARED_GROUPS = [
  {
    title: 'Em todos os modos',
    items: [
      { keys: ['Alt', '1'], alt: ['Alt', '3'], text: 'Troca entre Neurônios, Santuário e Habilidades.' },
      { keys: ['A'], text: 'Perfis (no Santuário o A anda com o personagem).' },
      { keys: ['O'], text: 'Organizador (semana, mês, rotina, dinheiro e planilhas).' },
      { keys: ['Q'], text: 'Quadro Digital (tela infinita).' },
      { keys: ['K'], text: 'Kanban.' },
      { keys: ['M'], text: 'Missões diárias e diamantes.' },
      { keys: ['C'], text: 'Temas.' },
      { keys: ['T'], text: 'Checklists (tarefas).' },
      { keys: ['F'], text: 'Flashcards.' },
      { keys: ['R'], text: 'Pomodoro.' },
      { keys: ['Esc'], text: 'Fecha a janela da frente.' },
      { keys: ['Enter'], alt: ['Esc'], text: 'Numa pergunta: Sim / Não.' }
    ]
  }
];

const ARVORE_GROUPS = [
  {
    title: 'Santuário',
    items: [
      { keys: ['A', 'D'], text: 'Anda com o personagem (o cenário acompanha).' },
      { keys: ['A', 'A'], alt: ['D', 'D'], text: 'Toque duplo na direção: corre 1,5x mais rápido (vale na horta, mina e madeireira também).' },
      { keys: ['Espaço'], alt: ['W'], text: 'Pula (e nada, dentro do lago).' },
      { keys: ['Espaço', 'A ou D'], text: 'Nadando na superfície: salta para fora da água, mais longe e mais rápido. Segure para dar um salto atrás do outro.' },
      { keys: ['↑'], alt: ['↓'], text: 'Entra/sai pela porta e sobe/desce a escada.' },
      { keys: ['Num 1'], text: 'Interage: porta, baú, relógio, estante, cama, escada, horta, placa da vila e a vara de colher mangas.' },
      { keys: ['Num 2'], text: 'Bate, atira e usa a arma: o arqueiro atira flechas, o mago solta magia e o guerreiro usa a espada. A raça muda algumas armas: a Elfa maga joga folhas, a Fada maga lança estrelas e o Mineiro guerreiro usa a picareta. Também bate com a picareta e o machado.' },
      { keys: ['Num 3'], text: 'Coloca ou usa o item da mão: lança a vara de pesca (no lago ou no mar da praia), rega, planta, põe vasos, come verduras e frutas.' },
      { keys: ['1', '…', '9'], alt: ['0'], text: 'Escolhe o item da barra (os números de cima do teclado). A roda do mouse também troca. Com o inventário ou o baú aberto, aponte o mouse para um item e aperte o número: ele vai para aquele espaço.' },
      { keys: ['Num 8'], text: 'Inventário: arma, colheita e sementes (20 espaços).' },
      { keys: ['Num 7'], text: 'Skills do personagem em uso, para ver e melhorar sem sair do Santuário. Também abre pelo botão Skills do inventário.' },
      { keys: ['Num 5'], text: 'Destrói o pote ou a jardineira perto de você: o vaso e o que estava plantado voltam para a mochila (Ctrl+Z põe o vaso de volta). Árvore adulta leva os mesmos golpes do machado.' },
      { keys: ['Num 6'], text: 'Orbe do anel (Casateleportador: volta para casa).' },
      { keys: ['Espaço'], text: 'Fada: ela não pula, voa. Segure 0,5 segundo para encher a barra "voou" e decolar; no ar, são mais 10 cliques (mais com a skill Voo), cada um dá um impulso para cima. Toda queda dela é devagar, planando. A Fada não entra na água: passa flutuando por cima.' },
      { keys: ['Controle'], text: 'Controle de Xbox: o analógico esquerdo anda e o direito olha em volta. As setas só viram a mira da arma ou da ferramenta. A pula, X bate, Y ou LT interage, RT usa o item da mão, dois toques no analógico correm, LB e RB trocam o item da barra, Menu abre o inventário, View as skills e B sai. Nas janelas ele vira um cursor. Para trocar os botões ou as teclas, vá em Configurações › Santuário.' },
      { keys: ['Mata'], text: 'Ao lado da saída da madeireira tem um totem: Num 1 entra na mata. W, A, S e D (ou as setas) andam, o mapa no canto vai abrindo conforme você passa e Esc volta para casa. As trilhas mudam a cada visita.' },
      { keys: ['Skills'], text: 'Na janela Personagens, ao lado do personagem: Força, Coleta (itens extras na horta, nas frutas, na mina, na madeira e na pesca, essências, peixes raros e ametistas), Velocidade, Resistência, Botânico (na horta e nos potes: soma mais item extra e mais essência às chances da Coleta, plantas adiantadas, mais gigantes e rega que às vezes não gasta água) e Alquimia (erra menos no caldeirão e as poções saem com mais estrelas), mais 1 skill da raça e 1 da habilidade. Elfo e fada começam com vantagem em Botânico, e mago em Alquimia. Cada nível custa ametistas: compre por 600 moedas cada da Rubi, na mina, ou do Traceiro, na vila, ou ache minerando. Cada personagem guarda as skills dele e leva para o Santuário; a vida e o ataque são para as batalhas que vêm por aí. Ctrl+Z desfaz a melhoria e devolve as ametistas; excluir o personagem também devolve.' },
      { keys: ['Mineiro'], text: 'Quebra qualquer minério com 1 ou 2 golpes, com qualquer picareta. O Mineiro guerreiro luta com a picareta de safira, mais forte que a de ametista, que também minera.' },
      { keys: ['←', '→'], text: 'Com a vara de colher na mão: inclina a vara para pegar as mangas (nasce 1 a cada 30 minutos, até 40) e as florzinhas de ipê da copa (voltam em 10 minutos). As flores do alto se colhem no topo da copa, com Num 1.' },
      { keys: ['Placa'], text: 'À esquerda da horta fica a placa da vila; mais para lá, a mina e a madeireira.' },
      { keys: ['Arrastar'], text: 'Com o mouse: olha em volta (duplo clique volta).' },
      { keys: ['Ctrl', 'Roda'], alt: ['+', '−'], text: 'Zoom (Num 0 volta ao normal).' },
      { keys: ['L'], text: 'Cenário (Campo, Ilha voadora, Praia), estação, céu e chuva (automática, chovendo ou sem chuva). A chuva que você escolher também rega as plantas.' }
    ]
  },
  {
    title: 'Casa na árvore',
    items: [
      { keys: ['Baú'], text: 'Guarda quantos itens você quiser. O que está nele também vale no caldeirão, na forja e nas estantes do porão, como se estivesse na bolsa. Os botões no alto filtram por categoria (plantas, peixes, minérios…).' },
      { keys: ['Relógio'], text: 'Abre o Pomodoro.' },
      { keys: ['Estante'], text: 'Fica na biblioteca, à esquerda no andar de cima: abre as Notas.' },
      { keys: ['Poltrona'], text: 'Na biblioteca, embaixo da janela redonda: dá para sentar.' },
      { keys: ['Guarda-roupa'], text: 'No quarto, em cima da cozinha: muda a aparência do seu personagem.' },
      { keys: ['Cama'], text: 'Dorme: troca entre dia e noite.' }
    ]
  },
  {
    title: 'Horta',
    items: [
      { keys: ['W', 'A', 'S', 'D'], text: 'Anda pela horta (vista de cima).' },
      { keys: ['Num 1'], text: 'Colhe o que está pronto / sai pela porteira.' },
      { keys: ['Num 1'], text: 'Na caixa de verduras da horta (ou clique nela): mostra ou esconde o balão com as moedas e o que você já colheu.' },
      { keys: ['Num 3'], text: 'Com a semente na mão: planta. Com o regador: rega (no poço: enche).' },
      { keys: ['Num 3'], text: 'Com o adubo de esterco na mão (700 moedas na lojinha): a planta ou muda da frente cresce na hora, também na madeireira, no pote e na jardineira. Gasta 1.' },
      { keys: ['Num 3'], text: 'Cesto de adubo (100 moedas): cada esterco colocado dentro soma 100. Com o cesto na mão, passe perto das plantas, matos e mudas: ele derrama e cada uma cresce uma fase na hora; 1 segundo depois, se você ainda estiver por ali ou passar de novo, cresce mais uma. Cada fase gasta 1.' },
      { keys: ['Num 3'], text: 'Com o húmus de minhoca na mão (100 moedas na lojinha): solta 10 minhocas no canteiro por 12 horas. Tudo nele cresce 2x mais rápido, tem 30% de chance de vir em dobro e ganha uma estrela, que vale 10% a mais (cenoura e batatas, 30%).' },
      { keys: ['Clique'], text: 'Num quadradinho perto: usa o item da mão ali.' },
      { keys: ['Clique', 'Num 1'], text: 'Com um mato colhido na mão: clique (ou Num 1) para plantar num pote, numa jardineira, num canteiro ou direto na terra, do lado de fora, no chão da vila, na horta e na madeireira. Ele fica ali como enfeite; Num 1 pega de volta e Ctrl+Z desfaz. O dente-de-leão solta as sementinhas onde estiver.' },
      { keys: ['Num 3'], text: 'Com o pote (30 moedas) ou a jardineira redonda (50) na mão: a prévia mostra onde vai ficar (aponte com o mouse e clique, ou aperte Num 3). Põe no chão na casa, na vila, no topo da copa ou no caminho. O pote leva uma semente e a jardineira, uma muda: com ela na mão, aperte 3 na frente do vaso; depois é igual à horta e à madeireira. Regue com o regador: a planta do pote cresce 2x mais rápido por 30 minutos; a árvore da jardineira, uma vez a cada 12 horas, cresce e dá frutas e flores 1,5x mais rápido. O húmus também serve: as frutas da árvore saem com estrela.' },
      { keys: ['Espaço'], text: 'Ponte do lago: pule perto da margem para subir nela; sem pular, você entra na água. Em cima dela, duas vezes para baixo cai no lago.' },
      { keys: ['Num 1'], text: 'Vasos e árvores da vila: pode colher tudo. Os moradores regam, e a cada 12 horas plantam de novo nos vasos vazios.' },
      { keys: ['Num 1'], text: 'Perto de um vaso: colhe, mostra quanto falta ou, vazio, guarda na mochila. Machado, picareta ou foice (Num 3) tiram só a planta; Num 5 tira o vaso com tudo.' },
      { keys: ['Q'], text: 'Troca a semente.' },
      { keys: ['Esc'], text: 'Sai da horta.' }
    ]
  },
  {
    title: 'Mina e madeireira',
    items: [
      { keys: ['Num 2'], text: 'Mina: com a picareta na mão, de frente para um minério, até quebrar (pedra, carvão, ferro, cobre, ouro e a rara ametista). A picareta básica precisa de 10 golpes; as mais caras, de menos. Cada minério volta 12 horas depois de quebrado.' },
      { keys: ['Num 2'], text: 'Madeireira: com o machado na mão, de frente para uma árvore adulta, até derrubar (dá a madeira, a muda e as frutas ou flores dela).' },
      { keys: ['Num 1'], text: 'Perto de uma árvore carregada (na madeireira ou no caminho): colhe as frutas ou florzinhas sem derrubar e, às vezes, vem uma muda. As flores voltam em 10 minutos e as frutas em 30: passe o mouse na árvore para ver quanto falta.' },
      { keys: ['Num 3'], text: 'Com a semente na mão, segure 0,5 segundo (ou segure o clique) para plantar 4 de uma vez: 2 em cima e 2 embaixo ou, sem espaço, nos vazios mais perto do canteiro.' },
      { keys: ['Num 2'], text: 'Segure (ou segure o clique) para continuar batendo com a picareta ou o machado.' },
      { keys: ['Num 3'], text: 'Num toco: a árvore derrubada cresce de novo sozinha, 12 horas depois do corte. Com uma muda na mão, você troca pela árvore da muda, sem perder o tempo que já passou.' },
      { keys: ['José'], text: 'Couraria na vila: aumenta a sua mochila em 6 níveis, com mais 10 espaços em cada um (de 30 até 90). Os preços vão de 300 a 50 mil moedas. No inventário aparecem 3 fileiras por vez: role com o mouse para ver as outras. Ele também vende capas de livro, papel, tinteiro, pólvora e corantes de 12 cores (12 moedas cada). Na aba Vender, ele paga mais que o Seu Bartolomeu por madeira e mudas.' },
      { keys: ['Regador'], text: 'O José vende 3 melhores: cobre (60 de água, molha 3 × 3), ferro (120, 4 × 4) e ametista (240, o canteiro inteiro). Um toque no Num 3 rega um quadradinho; segurando, a barra enche e rega a área toda.' },
      { keys: ['Corantes'], text: 'Cada poção leva 1 ou 2. Compre com o José ou faça no pilão da cozinha; guarde na estante do porão, em Materiais.' },
      { keys: ['Cozinha'], text: 'Fica do outro lado da árvore, pela abertura ao lado da escada. Na tábua, a faca pica qualquer planta, mato ou fruta (com estrela rende 1 a mais; a gigante, 5). No pilão, 3 picados iguais viram 1 corante, da cor da planta: tomate e maçã dão vermelho, jabuticaba dá preto... Ponha o que quiser com o mouse e clique 3 vezes para picar ou bater.' },
      { keys: ['Receitas'], text: 'Toda poção leva de 3 a 5 itens diferentes: plantas picadas, essências e corantes.' },
      { keys: ['Bombas'], text: 'O caldeirão também faz saquinhos de bombas: 3 carvões, 2 pólvoras (com o José), 1 papel, 2 essências de cana-de-açúcar e 1 corante preto, e saem de 1 a 3 saquinhos. Com ele na mão, aperte Num2 ou Num3 para jogar. Na mina, a explosão quebra os minérios em volta de onde caiu (3 × 3).' },
      { keys: ['Traceiro'], text: 'O alquimista mora na árvore da vila, no andar da taverna. Ao entrar, ele está no caldeirão; quando te vê, corre para a bancada: vende os 6 matos do jogo, poções prontas e ametistas (600 moedas). Na aba Vender, ele paga mais que o Seu Bartolomeu por matos, picados, essências e poções.' },
      { keys: ['Porão'], text: 'Fica embaixo da casa, escuro até você comprar da Rubi, na mina, o caldeirão (10 minérios de ferro, 25 pedras e 500 moedas) ou a forja. Depois aparece o alçapão, perto da mesa: desça para fazer poções e guardar materiais, essências, plantas e poções nas estantes. O caldeirão usa o que está na bolsa e nas estantes. A poção pode dar errado e os ingredientes se perdem: 45% das vezes no nível 1 de Alquimia, e nunca no nível 10. As que dão certo saem com 1, 2 ou 3 estrelas.' },
      { keys: ['Fadas'], text: 'Florina, Melissa e Zéfiro passam metade do tempo passeando num andar da vila e a outra metade voando por toda ela, parando no ar de vez em quando.' },
      { keys: ['Essências'], text: 'Cada verdura da horta e cada fruta das árvores tem a sua. Vem às vezes na colheita: 7% por item no nível 1 de Coleta, até 25% no nível 10, e magos ganham mais 4%. Junto com as plantas picadas e os corantes, são os ingredientes das poções que você faz no caldeirão do porão. Também dá para vender na lojinha.' },
      { keys: ['Poções'], text: 'O Traceiro vende prontas: velocidade (80 moedas), salto (80), sorte (100), flutuação (60; segure o pulo no ar para flutuar), força (100; +20%) e regeneração (120; recupera 30% da vida, para as batalhas que vêm por aí). Na barra, Num3 bebe: dura 3 minutos com 1 estrela, 6 com 2 e 10 com 3 (as do Traceiro têm 3), e bebendo outra soma até 30. O tempo que falta aparece na esquerda da tela.' },
      { keys: ['Refinar'], text: 'Ferro, cobre, ouro e ametista saem da mina brutos, ainda na pedra. A Rubi, na mina, refina por poucas moedas: de 4 a 15 cada. Refinado vale mais e é o que serve para melhorar ferramentas e skills.' },
      { keys: ['Atril'], text: 'Ao lado do caldeirão, guarda os livros. O de receitas mostra os ingredientes de cada poção; as que você ainda não fez ficam em cinza, e o ingrediente ganha cor quando você tem a quantidade toda (passe o mouse para ver o nome).' },
      { keys: ['Forja'], text: 'A Rubi vende a forja (40 minérios de ferro, 100 pedras e 100 moedas) e a marreta (400 moedas). Ela fica no porão, no lado esquerdo, e refina minério bruto sem moedas: arraste o carvão para a forja (1 por minério) e depois os minérios, sem limite. Dá para arrastar de volta e tirar; um clique leva tudo e o botão direito leva 1. Ferro leva 3 minutos, cobre 5, ouro 7 e ametista 10. Pronto, pegue o balde de metal derretido, leve à bigorna do lado (Num 1 põe o balde) e bata 3 vezes com a marreta (Num 1) para virar minério.' },
      { keys: ['Rubi'], text: 'Loja no canto de baixo da mina, à esquerda; fale com ela pela ponta do balcão: vende minério bruto e refinado, refina e compra os seus (paga 10% a menos do que valem; na ametista, 20%), melhora a picareta (cobre e ferro) e o machado (cobre, ferro e ouro) e vende as picaretas de ouro, de ouro-fundido-com-ametista e de ametista, além do caldeirão, da forja e da marreta do porão.' },
      { keys: ['Esc'], text: 'Sai (ou ande até a saída embaixo).' }
    ]
  }
];

const NEURONIOS_GROUPS = [
  {
    title: 'Mapa',
    items: [
      { keys: ['Shift', 'N'], text: 'Novo neurônio.' },
      { keys: ['/'], text: 'Buscar neurônios.' },
      { keys: ['Clique duplo'], text: 'No vazio do mapa: cria um neurônio ali.' },
      { keys: ['Clique'], text: 'Num neurônio: abre no editor.' },
      { keys: ['Ctrl', 'Clique'], text: 'Abre numa aba nova.' },
      { keys: ['Arrastar'], text: 'Move o mapa ou um neurônio.' },
      { keys: ['Roda do mouse'], text: 'Zoom.' },
      { keys: ['Esc'], text: 'Fecha a aba aberta.' }
    ]
  },
  {
    title: 'Editor',
    items: [
      { keys: ['[['], text: 'Liga a outro neurônio (ou cria um novo).' },
      { keys: ['#', 'Espaço'], text: 'Título (## e ### para menores).' },
      { keys: ['-', 'Espaço'], text: 'Lista.' },
      { keys: ['1.', 'Espaço'], text: 'Lista numerada.' },
      { keys: ['[]', 'Espaço'], text: 'Caixa de tarefa.' },
      { keys: ['>', 'Espaço'], text: 'Citação.' },
      { keys: ['Ctrl', 'K'], text: 'Link.' },
      { keys: ['Ctrl', 'Enter'], text: 'Marca/desmarca a caixa de tarefa.' },
      { keys: ['Ctrl', 'B'], alt: ['Ctrl', 'I'], text: 'Negrito / itálico.' }
    ]
  }
];

const COMMAND_GROUPS = [
  {
    title: 'Geral',
    items: [
      { keys: ['Esc'], text: 'Fecha a janela aberta. Na tela inicial, abre as Configurações.' },
      { keys: ['Espaço'], text: 'Buscar uma habilidade.' },
      { keys: ['Ctrl', 'Espaço'], text: 'Criar uma nova habilidade.' },
      { keys: ['Ctrl', 'Z'], text: 'Desfazer a última ação (vale para tudo no programa).' },
      { keys: ['Ctrl', 'Y'], alt: ['Ctrl', 'Shift', 'Z'], text: 'Refazer.' }
    ]
  },
  {
    title: 'Abrir janelas',
    items: [
      { keys: ['A'], text: 'Emoji do avatar.' },
      { keys: ['G'], text: 'Pastas e filtros.' },
      { keys: ['N'], alt: ['E'], text: 'Editor de notas (em qualquer modo).' },
      { keys: ['L'], text: 'Organizar habilidades: ordem, ocultas, pastas e edição.' }
    ]
  },
  {
    title: 'Mouse e toque',
    items: [
      { keys: ['Botão direito'], text: 'Numa habilidade: editar, ocultar ou excluir.' },
      { keys: ['Botão direito'], text: 'Num espaço vazio da tela: criar nova habilidade.' },
      { keys: ['Segurar'], text: 'No celular, segurar o dedo faz o mesmo que o botão direito.' },
      { keys: ['Clique'], text: 'No contador de diamantes: ver o histórico de diamantes.' },
      { keys: ['Clique'], text: 'Na barra de XP: ver o histórico de XP.' }
    ]
  },
  {
    title: 'Checklists',
    items: [
      { keys: ['Enter'], text: 'Adiciona a tarefa digitada na adição rápida.' },
      { keys: ['Ctrl', 'Enter'], text: 'Salva a tarefa no editor.' },
      { keys: ['Clique duplo'], text: 'No nome da lista: renomear.' },
      { keys: ['Botão direito'], text: 'Numa tarefa: abrir o editor.' }
    ]
  },
  {
    title: 'Flashcards',
    items: [
      { keys: ['Espaço'], text: 'Vira a carta e mostra a resposta.' },
      { keys: ['1', '2', '3', '4'], text: 'Avalia a resposta: Errei, Difícil, Bom ou Fácil.' },
      { keys: ['Ctrl', 'Enter'], text: 'Adiciona a carta digitada no editor do deck.' },
      { keys: ['Clique duplo'], text: 'Numa carta da lista: editar.' },
      { keys: ['Botão direito'], text: 'Num deck: editar, adicionar cartas, excluir ou ligar/desligar a notificação.' }
    ]
  },
  {
    title: 'Pomodoro',
    items: [
      { keys: ['Clique'], text: 'No tempo: editar minutos e segundos.' },
      { keys: ['Enter'], text: 'Salva o tempo editado.' },
      { keys: ['Arrastar'], text: 'Move a janelinha flutuante do Pomodoro.' },
      { keys: ['Botão direito'], text: 'Na janelinha flutuante: criar um novo timer.' }
    ]
  }
];

const Keys = ({ keys }) => (
  <span className="cm-keys">
    {keys.map((k, i) => (
      <React.Fragment key={i}>
        {i > 0 && <span className="cm-plus">+</span>}
        <kbd>{tx(k)}</kbd>
      </React.Fragment>
    ))}
  </span>
);

const TABS = [
  { id: 'neuronios', name: 'Neurônios', groups: NEURONIOS_GROUPS },
  { id: 'arvore', name: 'Santuário', groups: ARVORE_GROUPS },
  { id: 'skills', name: 'Habilidades', groups: COMMAND_GROUPS },
  { id: 'shared', name: 'Ferramentas', groups: SHARED_GROUPS }
];

export function CommandsModal({ isOpen, onClose, playSound }) {
  useLanguage();
  const mode = useMode();
  const [tab, setTab] = useState(mode);
  // Abre na aba do modo em que você está
  useEffect(() => {
    if (isOpen) setTab(mode);
  }, [isOpen, mode]);
  if (!isOpen) return null;
  const current = TABS.find((t) => t.id === tab) || TABS[2];

  const close = () => {
    if (playSound) playSound('click');
    onClose();
  };

  return (
    <div className="modal-backdrop high-z-backdrop" onClick={close}>
      <div className="modal-window st-window cm-window high-z-window" onClick={(e) => e.stopPropagation()}>
        <div className="st-header">
          <div>
            <h3>⌨️ {tx('Comandos do sistema')}</h3>
            <p>{tx('Atalhos de teclado, mouse e toque')}</p>
          </div>
          <button type="button" className="st-close" onClick={close} title={tx('Fechar (Esc)')}>
            ✕
          </button>
        </div>

        <div className="cm-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? 'active' : ''}
              onClick={() => {
                if (playSound) playSound('click');
                setTab(t.id);
              }}
            >
              {tx(t.name)}
            </button>
          ))}
        </div>

        <div className="st-body">
          {current.groups.map((group) => (
            <section key={group.title} className="st-section">
              <h4>{tx(group.title)}</h4>
              <div className="cm-list">
                {group.items.map((item, i) => (
                  <div key={i} className="cm-item">
                    <span className="cm-combo">
                      <Keys keys={item.keys} />
                      {item.alt && (
                        <>
                          <span className="cm-or">{tx('ou')}</span>
                          <Keys keys={item.alt} />
                        </>
                      )}
                    </span>
                    <span className="cm-text">
                      {tx(item.text)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
