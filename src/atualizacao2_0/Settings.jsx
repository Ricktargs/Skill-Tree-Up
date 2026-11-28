import React, { useEffect, useState } from 'react';
import './Settings.css';
import { useLanguage, LANGUAGES, tx } from '../i18n/index.jsx';
import { useMode, MODES } from '../modes/modeState.js';
import { useUiTheme, setVisual, setDark, VISUAL_THEMES } from '../shared/uiTheme.js';
import { useModeActions } from '../shared/modeBridge.js';
import { useSoundSettings, setSoundSettings, sfx } from '../modes/arvore/lib/sound.js';
import { isDesktopApp, useDesktopSettings } from '../shared/desktop.js';
import { APP_VERSION, DOWNLOADS, IS_IOS_HOME, PLATFORM, PLATFORM_LABEL, RELEASES_PAGE, checkForUpdate, downloadFor, hasUpdate, installUpdate, openDownload, useUpdate, visitorSystem } from '../shared/updater.js';
import { startTutorial } from '../shared/tutorial.js';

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

// =========================================================
// CONFIGURAÇÕES (Esc) — tudo num lugar só, agrupado por assunto
// =========================================================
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
  onImport
}) {
  const { lang, setLanguage } = useLanguage();
  const mode = useMode();
  const ui = useUiTheme();
  const arvore = useModeActions('arvore');
  const growth = useModeActions('arvoreGrowth');
  const neuronios = useModeActions('neuronios');
  const sound = useSoundSettings();
  const [desk, setDesk] = useDesktopSettings();
  const upd = useUpdate();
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

  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="modal-window st-window" onClick={(e) => e.stopPropagation()}>
        <div className="st-header">
          <div>
            <h3>⚙️ {tx('Configurações')}</h3>
            <p>{tx('Vale para Neurônios, Santuário e Habilidades')}</p>
          </div>
          <button type="button" className="st-close" onClick={close} title={tx('Fechar (Esc)')}>
            ✕
          </button>
        </div>

        <div className="st-body">
          {/* Idioma */}
          <section className="st-section">
            <h4>🌐 {tx('Idioma')}</h4>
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
          </section>

          {/* App de PC e tutorial */}
          <section className="st-section">
            <h4>💻 {tx('App de PC e tutorial')}</h4>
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
            {/* Atualização: pisca quando tem versão nova */}
            <div className={`st-row st-update ${hasUpdate(upd) ? 'has-update' : ''}`}>
              <div className="st-row-text">
                <strong>
                  {tx('Atualização')}
                  {hasUpdate(upd) && <span className="st-update-tag">{tx('Nova versão!')}</span>}
                </strong>
                <span>
                  {tx(PLATFORM_LABEL)} · v{APP_VERSION}
                  {upd.status === 'none' && ` · ${tx('Você está na versão mais recente')}`}
                  {upd.status === 'checking' && ` · ${tx('Procurando…')}`}
                  {upd.status === 'error' && ` · ${tx('Não deu para verificar agora')}`}
                  {hasUpdate(upd) && upd.version && upd.version !== 'nova' && ` → v${upd.version}`}
                  {upd.status === 'downloading' && ` · ${tx('Baixando')} ${upd.progress || 0}%`}
                </span>
              </div>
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

            {/* Downloads (centralizados) */}
            <div className="st-downloads">
              <strong>⬇ {tx('Baixar o ORBE-G')}</strong>
              <div className="st-download-btns">
                {Object.entries(DOWNLOADS).map(([id, d]) => (
                  <button
                    key={id}
                    type="button"
                    className={`st-download ${visitorSystem === id ? 'mine' : ''}`}
                    title={d.file}
                    onClick={() => {
                      click();
                      downloadFor(id);
                    }}
                  >
                    <span className="st-download-ico">{d.icon}</span>
                    <span>{d.label}</span>
                    {visitorSystem === id && <small>{PLATFORM === id || (id === 'iphone' && IS_IOS_HOME) ? tx('este app') : tx('seu sistema')}</small>}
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
          </section>

          {/* Aparência (todos os modos) */}
          <section className="st-section">
            <h4>🎨 {tx('Aparência')}</h4>
            <Toggle
              title={tx('Modo noturno')}
              desc={tx('Desligado: todos os temas ficam claros. Também troca o dia/noite do Santuário.')}
              checked={ui.dark}
              onChange={(v) => {
                click();
                setDark(v);
              }}
            />
          </section>

          {mode === 'skills' && (
          <section className="st-section">
            <h4>🖌️ {tx('Cores das Habilidades')}</h4>
            <div className="st-row">
              <div className="st-row-text">
                <strong>{ui.visual === 'nanquim' ? tx('Cor da tinta') : tx('Tema de cores')}</strong>
                <span>
                  {tx('Atual')}: <em style={{ color: themeColor }}>{tx(themeName)}</em>
                </span>
              </div>
              <button type="button" className="st-btn" onClick={open(onOpenTheme)}>
                {tx('Personalizar')} <kbd>C</kbd>
              </button>
            </div>
            <div className="st-row">
              <div className="st-row-text">
                <strong>{tx('Cor das caixas de habilidade')}</strong>
                <span>{tx('Fundo dos cards na tela inicial')}</span>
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
          </section>
          )}

          {/* Opções do modo aberto */}
          {mode === 'arvore' && (
            <section className="st-section">
              <h4>🏕️ {tx('Santuário')}</h4>
              {arvore ? (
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
                        desc={
                          growth.allowTrees
                            ? tx('Quando ficar grande demais, os galhos novos crescem numa árvore ligada pelas raízes')
                            : tx('Recusado: todos os galhos ficam numa árvore só')
                        }
                        checked={growth.allowTrees}
                        onChange={(v) => {
                          click();
                          growth.setAllowTrees(v);
                        }}
                      />
                      {growth.extraTrees && (
                        <div className="st-actions list">
                          <button type="button" className="st-btn wide" onClick={() => { click(); growth.mergeTrees(); }}>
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
                </>
              ) : (
                <p className="st-note">{tx('Carregando…')}</p>
              )}
            </section>
          )}

          {mode === 'neuronios' && (
            <section className="st-section">
              <h4>🧠 {tx('Neurônios')}</h4>
              {neuronios ? (
                <>
                  <Toggle
                    title={tx('Tags no mapa')}
                    desc={tx('Mostra as tags como nós ligados aos neurônios')}
                    checked={neuronios.tagNodes}
                    onChange={(v) => {
                      click();
                      neuronios.setView({ tagNodes: v });
                    }}
                  />
                  <Toggle
                    title={tx('Esconder neurônios sem ligação')}
                    desc={tx('Deixa no mapa só quem está ligado a alguém')}
                    checked={neuronios.hideOrphans}
                    onChange={(v) => {
                      click();
                      neuronios.setView({ hideOrphans: v });
                    }}
                  />
                </>
              ) : (
                <p className="st-note">{tx('Carregando…')}</p>
              )}
            </section>
          )}

          {mode === 'skills' && (
          <section className="st-section">
            <h4>🧩 {tx('Habilidades')}</h4>
            <label className="st-row st-toggle-row">
              <div className="st-row-text">
                <strong>{tx('Interligar por categoria')}</strong>
                <span>
                  {linkSkillsByCategory
                    ? tx('Habilidades da mesma categoria ficam interligadas')
                    : tx('As habilidades seguem só a ordem manual')}
                </span>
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
          </section>
          )}

          {/* Dados */}
          {/* Som: vale nos 3 modos (Neurônios, Santuário e Habilidades) */}
          <section className="st-section">
            <h4>🔊 {tx('Som')}</h4>
            <Toggle
              title={tx('Efeitos sonoros')}
              desc={tx('Sons ao criar galhos, notas e pastas')}
              checked={sound.enabled}
              onChange={(v) => {
                setSoundSettings({ enabled: v });
                if (v) sfx.play('grow');
              }}
            />
            <Toggle
              title={tx('Som ambiente')}
              desc={tx('Vento e pássaros')}
              checked={sound.ambient}
              onChange={(v) => setSoundSettings({ ambient: v })}
            />
            <div className="st-row">
              <div className="st-row-text">
                <strong>{tx('Volume')}</strong>
              </div>
              <input
                className="st-range"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={sound.volume}
                disabled={!sound.enabled}
                onChange={(e) => setSoundSettings({ volume: Number(e.target.value) })}
              />
            </div>
          </section>

          <section className="st-section">
            <h4>💾 {tx('Dados e backup')}</h4>
            <p className="st-note">
              {tx('Um backup só para os três modos: Neurônios, Santuário e Habilidades de todos os perfis, com tarefas, flashcards, Pomodoro e aparência.')}
            </p>
            <div className="st-actions two">
              <button type="button" className="st-btn primary" onClick={onExport}>
                ⬇️ {tx('Fazer backup')}
              </button>
              <button type="button" className="st-btn" onClick={open(onImport)}>
                ⬆️ {tx('Importar backup')}
              </button>
            </div>
          </section>

          {/* Atalhos */}
          <section className="st-section">
            <h4>⌨️ {tx('Atalhos')}</h4>
            <button type="button" className="st-btn wide" onClick={open(onOpenCommands)}>
              {tx('Ver os atalhos de {mode}', { mode: tx(modeName) })} →
            </button>
          </section>
        </div>

        <div className="st-footer">Feito por Ricardo Bezerra :D</div>
      </div>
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
      { keys: ['P'], text: 'Perfis.' },
      { keys: ['M'], text: 'Missões diárias e diamantes.' },
      { keys: ['C'], text: 'Temas.' },
      { keys: ['T'], text: 'Checklists (tarefas).' },
      { keys: ['F'], text: 'Flashcards.' },
      { keys: ['R'], text: 'Pomodoro.' },
      { keys: ['Esc'], text: 'Fecha a janela da frente.' },
      { keys: ['Enter'], alt: ['Esc'], text: 'Numa pergunta: Sim / Não.' },
      { keys: ['Ctrl', 'Shift', 'H'], text: 'Menu Hack: XP, diamantes e moedas do Santuário.', action: 'hack', button: 'Abrir' }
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
      { keys: ['↑'], alt: ['↓'], text: 'Entra/sai pela porta e sobe/desce a escada.' },
      { keys: ['Num 1'], text: 'Interage: porta, baú, relógio, estante, cama, escada, horta, placa da vila e a vara de colher maçãs.' },
      { keys: ['Num 2'], text: 'Ataca: arqueiro atira flecha, mago solta feitiço, guerreiro usa a espada, elfa joga folhas.' },
      { keys: ['Num 3'], text: 'Usa o item da mão: lança a vara de pesca, rega, planta, come verduras e maçãs.' },
      { keys: ['1', '…', '9'], alt: ['0'], text: 'Escolhe o item da barra (os números de cima do teclado). A roda do mouse também troca.' },
      { keys: ['Num 8'], text: 'Mostra / esconde a barra de itens.' },
      { keys: ['Num 4'], text: 'Inventário: arma, colheita e sementes (20 espaços).' },
      { keys: ['Num 6'], text: 'Orbe do anel (Casateleportador: volta para casa).' },
      { keys: ['←', '→'], text: 'Com a vara de colher na mão: inclina a vara para pegar as maçãs da copa (nasce 1 a cada 2 horas, até 20).' },
      { keys: ['Placa'], text: 'À esquerda da horta fica a placa da vila; mais para lá, a mina e a madeireira.' },
      { keys: ['Arrastar'], text: 'Com o mouse: olha em volta (duplo clique volta).' },
      { keys: ['Ctrl', 'Roda'], alt: ['+', '−'], text: 'Zoom (Num 0 volta ao normal).' },
      { keys: ['L'], text: 'Cenário (Campo, Ilha voadora, Praia), estação e céu.' }
    ]
  },
  {
    title: 'Casa na árvore',
    items: [
      { keys: ['Baú'], text: 'Guarda até 5 mil itens (e tem o botão do Personagem).' },
      { keys: ['Relógio'], text: 'Abre o Pomodoro.' },
      { keys: ['Estante'], text: 'Abre as Notas.' },
      { keys: ['Cama'], text: 'Dorme: troca entre dia e noite.' }
    ]
  },
  {
    title: 'Horta',
    items: [
      { keys: ['W', 'A', 'S', 'D'], text: 'Anda pela horta (vista de cima).' },
      { keys: ['Num 1'], text: 'Colhe o que está pronto / sai pela porteira.' },
      { keys: ['Num 3'], text: 'Com a semente na mão: planta. Com o regador: rega (no poço: enche).' },
      { keys: ['Clique'], text: 'Num quadradinho perto: usa o item da mão ali.' },
      { keys: ['Q'], text: 'Troca a semente.' },
      { keys: ['Esc'], text: 'Sai da horta.' }
    ]
  },
  {
    title: 'Mina e madeireira',
    items: [
      { keys: ['Num 3'], text: 'Mina: com a picareta na mão, de frente para um minério, até quebrar (pedra, carvão, ferro, cobre, ouro e a rara ametista). Os minérios voltam todo dia.' },
      { keys: ['Num 3'], text: 'Madeireira: com o machado na mão, de frente para uma árvore adulta, até derrubar (dá madeira e muda).' },
      { keys: ['Num 3'], text: 'Segure (ou segure o clique) para continuar batendo com a picareta ou o machado.' },
      { keys: ['Num 3'], text: 'Num toco: a muda substitui o toco. Na madeireira o espaço da semente vira a muda. Vira árvore em 3 dias: muda, broto, árvore jovem e adulta.' },
      { keys: ['José'], text: 'Ferraria na vila: compra minérios (+10%) e melhora a picareta e o machado (cobre, ferro e ouro).' },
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
      { keys: ['O'], text: 'Organizar habilidades (mesma janela do L).' },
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
                      {item.action && (
                        <button
                          type="button"
                          className="cm-action"
                          onClick={() => {
                            if (playSound) playSound('click');
                            window.dispatchEvent(new Event(`orbe-open-${item.action}`));
                          }}
                        >
                          {tx(item.button || 'Abrir')}
                        </button>
                      )}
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
