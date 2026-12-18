// =========================================================
// 🔊 SOM RÁPIDO — botão embaixo do 🎨 Customizar Tema
// Abre um painel pequeno com o som atual: volume geral, música
// (liga/desliga, qual tocar, volume) e efeitos. Clicar fora fecha.
// =========================================================
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSoundSettings, setSoundSettings, sfx, keySound } from '../modes/arvore/lib/sound.js';
import { TRACKS } from '../modes/arvore/lib/music.js';
import { tx } from '../i18n/index.jsx';
import RtIcon from '../rotinas/RtIcon.jsx';
import AppIcon from './AppIcon.jsx';
import { useIsMobile } from './useFloatingWindow.js';
import './soundQuick.css';

export default function SoundQuick({ label = null } = {}) {
  const sound = useSoundSettings();
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const panelRef = useRef(null);
  const isMobile = useIsMobile();
  const muted = !sound.volume || (!sound.ambient && !sound.enabled);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !boxRef.current?.contains(e.target) && !panelRef.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && (e.stopPropagation(), setOpen(false));
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);

  // PC: o painel sai do menu e vai para o fim da página, por cima de qualquer janela,
  // preso ao lado esquerdo do botão e sempre inteiro na tela
  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!open || isMobile || !el || !boxRef.current) return undefined;
    const place = () => {
      const b = boxRef.current?.getBoundingClientRect();
      if (!b) return;
      el.style.left = `${Math.max(8, b.left - 10 - el.offsetWidth)}px`;
      el.style.top = `${Math.max(8, Math.min(b.top, window.innerHeight - 8 - el.offsetHeight))}px`;
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open, isMobile]);

  const slider = (label, key, disabled = false) => (
    <label className={`sq-row ${disabled ? 'off' : ''}`}>
      <span>
        {label} <b>{Math.round((sound[key] ?? 0) * 100)}%</b>
      </span>
      <input type="range" min="0" max="1" step="0.05" value={sound[key] ?? 0} disabled={disabled} onChange={(e) => setSoundSettings({ [key]: Number(e.target.value) })} />
    </label>
  );
  const toggle = (label, key, onOn) => (
    <button
      type="button"
      className={`sq-toggle ${sound[key] ? 'on' : ''}`}
      aria-pressed={!!sound[key]}
      onClick={() => {
        setSoundSettings({ [key]: !sound[key] });
        if (!sound[key] && onOn) onOn();
      }}
    >
      <span>{label}</span>
      <i />
    </button>
  );

  const panel = open && (
    <div className={`sq-panel ${isMobile ? '' : 'sq-top'}`} ref={panelRef} role="dialog" aria-label={tx('Som')}>
      <div className="sq-title">🔊 {tx('Som')}</div>
      {slider(tx('Volume geral'), 'volume')}
      {toggle(tx('Música'), 'ambient')}
      <div className="sq-tracks">
        {TRACKS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`sq-track ${sound.ambient && sound.music === t.id ? 'on' : ''}`}
            title={tx(t.desc)}
            onClick={() => setSoundSettings({ music: t.id, ambient: true })}
          >
            <RtIcon name={t.icon} size={13} />
            {tx(t.name)}
          </button>
        ))}
      </div>
      {slider(tx('Volume da música'), 'musicVolume', !sound.ambient)}
      {toggle(tx('Efeitos sonoros'), 'enabled', () => setTimeout(() => sfx.play('success'), 30))}
      {slider(tx('Volume dos efeitos'), 'sfxVolume', !sound.enabled)}
      {toggle(tx('⌨️ Som de teclado'), 'typing', () => setTimeout(() => {
        keySound('key');
        setTimeout(() => keySound('key', true), 70);
      }, 30))}
      {slider(tx('Volume do teclado'), 'typingVolume', sound.typing === false)}
    </div>
  );

  return (
    <div className="sq-wrap" ref={boxRef}>
      <button
        type="button"
        className={`top-icon-button ${label ? 'tl-rect' : ''} ${open ? 'active' : ''}`}
        title={tx('Som')}
        aria-expanded={open}
        onClick={() => {
          sfx.play('ui');
          setOpen((v) => !v);
        }}
      >
        <AppIcon name={muted ? 'soundOff' : 'sound'} />
        {label && <span className="tl-rect-label">{label}</span>}
      </button>
      {isMobile ? panel : panel && createPortal(panel, document.body)}
    </div>
  );
}
