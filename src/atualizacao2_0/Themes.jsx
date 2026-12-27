import React, { useState, useEffect, useMemo } from 'react';
import './Themes.css';
import { tx, useLanguage } from '../i18n/index.jsx';
import { THEME_CATEGORIES, makeTheme, getThemeById } from './Themes.js';
import { useUiTheme, setStyle, setPadraoAccent, setDark, PADRAO_ACCENTS } from '../shared/uiTheme.js';

// =========================================================
// 🎨 TEMAS — uma janela só, sem "Padrão x Gameficado" e sem pastas:
//   • Todos: todos os tons juntos, arrumados pela cor (os neutros no começo)
//   • ⭐ Favoritos (botão direito num tema)
//   • 🎨 Meus temas (o lápis cria e edita)
// Os tons "Preto e …" são o antigo Padrão (fundo neutro + uma cor de
// destaque); os outros, os antigos temas de jogo. Para quem usa, é tudo
// a mesma lista. Os ids continuam os mesmos (perfis salvos não mudam).
// =========================================================

// Degradê de prévia (cor de destaque → borda → fundo)
const themeGradient = (t) =>
  `linear-gradient(145deg, ${t.color} 0%, ${t.border || t.color} 45%, ${t.boxBg || t.modalBg || '#0b0f1a'} 75%, ${t.modalBg || '#0b0f1a'} 100%)`;

const EMPTY_DRAFT = { id: null, name: '', color: '#f472b6', base: '#2a0a1f' };

// os tons do antigo Padrão viram itens da lista (id "padrao:<cor>")
const PADRAO_PREFIX = 'padrao:';
const padraoItem = (a, dark) => ({
  id: `${PADRAO_PREFIX}${a.id}`,
  name: a.id === 'neutro' ? 'Preto e branco' : `Preto e ${a.name.toLowerCase()}`,
  padraoId: a.id,
  color: dark ? a.dark : a.light,
  swatch: `linear-gradient(145deg, ${dark ? a.dark : a.light} 0 22%, #26262a 22% 30%, #0a0a0b 30% 100%)`
});

// cor → matiz (0–360) e saturação, para arrumar a lista como um arco-íris
const hueOf = (hex) => {
  const h = String(hex || '').replace('#', '');
  if (h.length < 6) return { hue: 0, sat: 0 };
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (!d) return { hue: 0, sat: 0 };
  let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue = (hue * 60 + 360) % 360;
  const l = (max + min) / 2;
  return { hue, sat: d / (1 - Math.abs(2 * l - 1)) };
};
// todos os tons das antigas pastas, numa lista só (os acinzentados vão para o fim)
const ALL_TONES = THEME_CATEGORIES.flatMap((c) => c.themes)
  .map((t) => ({ t, ...hueOf(t.color) }))
  .sort((a, b) => (a.sat < 0.18) - (b.sat < 0.18) || a.hue - b.hue)
  .map((x) => x.t);

function ThemeTile({ item, active, editing, favorite, onClick, onContextMenu, label }) {
  return (
    <button
      type="button"
      className={`thx-tile ${active ? 'active' : ''} ${editing ? 'editing' : ''}`}
      onClick={onClick}
      onContextMenu={onContextMenu}
      title={label}
      style={{ '--thx': item.color }}
    >
      <span className="thx-swatch" style={{ background: item.swatch || themeGradient(item) }}>
        {active && <span className="thx-check">✓</span>}
        {editing && <span className="thx-badge">✏️</span>}
        {favorite && !editing && <span className="thx-star">★</span>}
      </span>
      <span className="thx-name">{label}</span>
    </button>
  );
}

export function ThemeModal({
  isOpen,
  onClose,
  playSound,
  nickname,
  currentTheme,
  setCurrentTheme,
  customThemes,
  setCustomThemes,
  favoriteThemes = [],
  setFavoriteThemes
}) {
  useLanguage();
  const ui = useUiTheme();
  const [tab, setTab] = useState('all'); // all | favorites | custom
  const [query, setQuery] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [menu, setMenu] = useState(null); // menu do botão direito { x, y, item }

  // Fecha o menu ao clicar fora
  useEffect(() => {
    if (!menu) return undefined;
    const closeMenu = () => setMenu(null);
    window.addEventListener('click', closeMenu);
    window.addEventListener('resize', closeMenu);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('resize', closeMenu);
    };
  }, [menu]);

  // Ao abrir: volta para "Todos", sem busca
  useEffect(() => {
    if (!isOpen) return;
    setTab('all');
    setQuery('');
  }, [isOpen]);

  const padraoItems = useMemo(() => PADRAO_ACCENTS.map((a) => padraoItem(a, ui.dark)), [ui.dark]);

  if (!isOpen) return null;

  const click = (type = 'click') => playSound && playSound(type);
  const close = () => {
    click();
    setIsEditMode(false);
    setDraft(EMPTY_DRAFT);
    onClose();
  };

  const itemById = (id) => {
    if (String(id).startsWith(PADRAO_PREFIX)) return padraoItems.find((p) => p.id === id) || null;
    const t = getThemeById(id, customThemes);
    return t && t.id === id ? t : null;
  };
  const isActive = (item) => (item.padraoId ? ui.style === 'padrao' && ui.accent === item.padraoId : ui.style === 'gamificado' && currentTheme === item.id);
  const apply = (item) => {
    click('train');
    if (item.padraoId) setPadraoAccent(item.padraoId);
    else {
      setCurrentTheme(item.id);
      setStyle('gamificado');
    }
  };
  const labelOf = (item) => (item.custom ? item.name : tx(item.name));

  const favoriteList = favoriteThemes.map(itemById).filter(Boolean);
  const base = tab === 'favorites' ? favoriteList : tab === 'custom' ? customThemes : [...padraoItems, ...ALL_TONES];
  const q = query.trim().toLowerCase();
  const items = q ? base.filter((it) => labelOf(it).toLowerCase().includes(q) || String(it.name).toLowerCase().includes(q)) : base;

  const isFavorite = (id) => favoriteThemes.includes(id);
  const toggleFavorite = (id) => {
    if (!setFavoriteThemes) return;
    click(isFavorite(id) ? 'delete' : 'train');
    setFavoriteThemes((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };
  const openMenu = (e, item) => {
    e.preventDefault();
    e.stopPropagation();
    click();
    const x = Math.min(e.clientX, window.innerWidth - 230);
    const y = Math.min(e.clientY, window.innerHeight - 120);
    setMenu({ x, y, item });
  };

  const previewTheme = makeTheme('preview', draft.name, draft.color, draft.base);

  const startEdit = (theme) => {
    click();
    setDraft({ id: theme.id, name: theme.name, color: theme.color, base: theme.base });
  };

  const saveDraft = () => {
    const name = draft.name.trim() || tx('Meu tema');
    if (draft.id) {
      setCustomThemes((list) => list.map((t) => (t.id === draft.id ? { ...t, name, color: draft.color, base: draft.base } : t)));
      setCurrentTheme(draft.id);
    } else {
      const id = `custom_${Date.now().toString(36)}`;
      setCustomThemes((list) => [...list, { id, name, color: draft.color, base: draft.base }]);
      setCurrentTheme(id);
    }
    setStyle('gamificado');
    click('train');
    setDraft(EMPTY_DRAFT);
  };

  const deleteDraft = () => {
    if (!draft.id) return;
    click('delete');
    setCustomThemes((list) => list.filter((t) => t.id !== draft.id));
    if (currentTheme === draft.id) setCurrentTheme('retro_vhs');
    setDraft(EMPTY_DRAFT);
  };

  const toggleEditMode = () => {
    click();
    const next = !isEditMode;
    setIsEditMode(next);
    setDraft(EMPTY_DRAFT);
    if (next) setTab('custom');
  };

  const TABS = [
    ['all', '🎨', 'Todos', padraoItems.length + ALL_TONES.length],
    ['favorites', '⭐', 'Favoritos', favoriteList.length],
    ['custom', '🖌️', 'Meus temas', customThemes.length]
  ];

  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="modal-window th-window thx-window" onClick={(e) => e.stopPropagation()}>
        {/* Cabeçalho */}
        <div className="th-header">
          <div>
            <h3>🎨 {tx('Temas')}</h3>
            <p>
              {tx('Perfil')}: {nickname}
            </p>
          </div>
          <div className="th-header-actions">
            <button
              type="button"
              className={`th-icon-btn ${isEditMode ? 'is-on' : ''}`}
              onClick={toggleEditMode}
              title={isEditMode ? tx('Concluir edição') : tx('Criar e editar seus temas')}
            >
              ✏️
            </button>
            <button type="button" className="th-icon-btn close" onClick={close} title={tx('Fechar (Esc)')}>
              ✕
            </button>
          </div>
        </div>

        {/* Barra: abas · busca · noturno/claro */}
        <div className="thx-bar">
          <div className="thx-tabs" role="tablist">
            {TABS.map(([id, icon, name, n]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`thx-tab ${tab === id ? 'active' : ''}`}
                onClick={() => {
                  click();
                  setTab(id);
                  setDraft(EMPTY_DRAFT);
                }}
              >
                <span aria-hidden="true">{icon}</span> {tx(name)}
                {n > 0 && <em>{tx(n)}</em>}
              </button>
            ))}
          </div>
          <input className="thx-search" type="search" placeholder={tx('Buscar tom…')} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={tx('Buscar tom')} />
          <div className="th-seg thx-mode">
            <button
              type="button"
              className={ui.dark ? 'active' : ''}
              onClick={() => {
                click();
                setDark(true);
              }}
            >
              🌙 {tx('Noturno')}
            </button>
            <button
              type="button"
              className={!ui.dark ? 'active' : ''}
              onClick={() => {
                click();
                setDark(false);
              }}
            >
              ☀️ {tx('Claro')}
            </button>
          </div>
        </div>

        {/* Editor dos temas criados (lápis) */}
        {isEditMode && (
          <div className="th-editor">
            <div className="th-editor-preview thx-editor-preview">
              <ThemeTile item={previewTheme} label={draft.name || tx('Meu tema')} />
            </div>
            <div className="th-editor-fields">
              <span className="th-editor-title">{draft.id ? tx('Editar tema') : tx('Novo tema')}</span>
              <input
                className="th-input"
                type="text"
                placeholder={tx('Nome do tema (ex: Meia-Noite Rubi)')}
                value={draft.name}
                maxLength={40}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && saveDraft()}
              />
              <div className="th-colors">
                <label className="th-color">
                  <input type="color" value={draft.color} onChange={(e) => setDraft((d) => ({ ...d, color: e.target.value }))} />
                  <span>
                    <strong>{tx('Cor de destaque')}</strong>
                    <small>{tx('Botões, brilhos e detalhes')}</small>
                  </span>
                </label>
                <label className="th-color">
                  <input type="color" value={draft.base} onChange={(e) => setDraft((d) => ({ ...d, base: e.target.value }))} />
                  <span>
                    <strong>{tx('Cor de fundo')}</strong>
                    <small>{tx('Use tons escuros para ler melhor')}</small>
                  </span>
                </label>
              </div>
              <div className="th-editor-actions">
                {draft.id && (
                  <button type="button" className="th-btn danger" onClick={deleteDraft}>
                    🗑 {tx('Excluir')}
                  </button>
                )}
                {draft.id && (
                  <button
                    type="button"
                    className="th-btn ghost"
                    onClick={() => {
                      click();
                      setDraft(EMPTY_DRAFT);
                    }}
                  >
                    {tx('Cancelar')}
                  </button>
                )}
                <button type="button" className="th-btn primary" onClick={saveDraft}>
                  {draft.id ? tx('Salvar e aplicar') : tx('Criar e aplicar')}
                </button>
              </div>
              {customThemes.length > 0 && !draft.id && <small className="th-hint">{tx('Clique num tema seu abaixo para editar o nome e as cores.')}</small>}
            </div>
          </div>
        )}

        {/* Os tons */}
        {items.length === 0 && tab === 'favorites' && !q ? (
          <div className="th-empty">
            <span>⭐</span>
            <p>{tx('Nenhum tema favorito ainda.')}</p>
            <small>{tx('Clique com o botão direito num tema para adicionar aos favoritos.')}</small>
          </div>
        ) : items.length === 0 && tab === 'custom' && !q ? (
          <div className="th-empty">
            <span>🖌️</span>
            <p>{tx('Você ainda não criou nenhum tema.')}</p>
            {!isEditMode && (
              <button type="button" className="th-btn primary" onClick={toggleEditMode}>
                ✏️ {tx('Criar meu primeiro tema')}
              </button>
            )}
          </div>
        ) : items.length === 0 ? (
          <div className="th-empty">
            <span>🔎</span>
            <p>{tx('Nenhum tom com esse nome.')}</p>
          </div>
        ) : (
          <div className="thx-grid">
            {items.map((item) => (
              <ThemeTile
                key={item.id}
                item={item}
                active={isActive(item)}
                editing={isEditMode && item.custom}
                favorite={isFavorite(item.id)}
                onContextMenu={(e) => openMenu(e, item)}
                label={labelOf(item)}
                onClick={() => {
                  if (isEditMode && item.custom) {
                    startEdit(item);
                    return;
                  }
                  apply(item);
                }}
              />
            ))}
          </div>
        )}

        <p className="thx-foot">{tx('Botão direito num tom: favoritar · o lápis cria seus próprios temas')}</p>

        {/* Menu do botão direito: favoritar / aplicar */}
        {menu && (
          <div className="th-menu" style={{ left: menu.x, top: menu.y }} onClick={(e) => e.stopPropagation()}>
            <span className="th-menu-title">{labelOf(menu.item)}</span>
            <button
              type="button"
              onClick={() => {
                toggleFavorite(menu.item.id);
                setMenu(null);
              }}
            >
              {isFavorite(menu.item.id) ? `☆ ${tx('Remover dos favoritos')}` : `⭐ ${tx('Adicionar aos favoritos')}`}
            </button>
            {!isActive(menu.item) && (
              <button
                type="button"
                onClick={() => {
                  apply(menu.item);
                  setMenu(null);
                }}
              >
                🎨 {tx('Aplicar tema')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
