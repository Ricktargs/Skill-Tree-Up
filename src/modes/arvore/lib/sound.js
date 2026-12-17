/* =========================================================
   SOM DO ORBE-G — um mixer só para o programa inteiro (Web Audio)
   Canais:  🎵 música · 🔊 efeitos · ⏰ alarmes
            música + efeitos → volume geral → limitador → caixas de som
   - O limitador no fim nunca deixa estourar (mesmo com tudo junto).
   - Quando um efeito toca, a música abaixa um pouquinho e volta (não brigam).
   - Os efeitos melódicos usam o TOM da música que está tocando: sempre afinados.
   - Músicas geradas ao vivo: ver music.js (Floresta, Lo-fi, Aventura, Noite).
========================================================= */
import { useSyncExternalStore } from "react";
import { scaleNote, midiHz, startMusic, trackById } from "./music.js";
import { IS_TOUCH } from "../../../shared/touch.js";

const KEY = "eu-sou-arvore-sound";
// Todos os sons (efeitos e ambiente) vêm ligados de padrão
// ambient = música ligada · music = qual música · musicVolume/sfxVolume = canais
const DEFAULTS = { enabled: true, ambient: true, volume: 0.45, music: "forest", musicVolume: 0.5, sfxVolume: 0.8, typing: true, typingVolume: 0.6, typingStyle: "silver" };

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    // v2.0.8: som ligado, músicas (ambiente) ligadas e volume no máximo —
    // aplicado uma vez em todos os aparelhos; depois vale o que a pessoa escolher
    if (!saved.soundDefaultV3) {
      saved.enabled = true;
      saved.ambient = true;
      saved.volume = 1;
      saved.ambientDefaultV2 = true;
      saved.soundDefaultV3 = true;
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...DEFAULTS, ...saved }));
      } catch {
        /* sem armazenamento */
      }
    }
    // v2.0.15: o volume no máximo era alto demais — desce uma vez para 45%
    if (!saved.volumeDownV4) {
      if (typeof saved.volume !== 'number' || saved.volume > 0.45) saved.volume = 0.45;
      saved.volumeDownV4 = true;
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...DEFAULTS, ...saved }));
      } catch {
        /* sem armazenamento */
      }
    }
    return { ...DEFAULTS, ...saved };
  } catch {
    return { ...DEFAULTS };
  }
}

let settings = loadSettings();
const listeners = new Set();

let ctx = null;
let master = null; // volume geral
let sfxBus = null; // efeitos
let sfxOut = null; // nível do efeito que está tocando agora (ver sfx.play)
let musicBus = null; // música (volume da música)
let musicDuck = null; // abaixa a música quando um efeito toca
let alarmBus = null; // alarmes do Pomodoro (ignoram o "efeitos desligados")
let noiseBuffer = null;
let ambient = null;

const gainNode = (c, v) => {
  const g = c.createGain();
  g.gain.value = v;
  return g;
};
function getCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  // limitador final: segura os picos (nada estoura) sem achatar o som baixo
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 4;
  limiter.ratio.value = 16;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.18;
  const out = gainNode(ctx, 0.92);
  limiter.connect(out).connect(ctx.destination);
  master = gainNode(ctx, settings.volume);
  master.connect(limiter);
  sfxBus = gainNode(ctx, settings.sfxVolume);
  sfxBus.connect(master);
  // a música passa por uma "cola" (compressão leve) para ficar com volume constante
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -26;
  glue.knee.value = 10;
  glue.ratio.value = 3;
  glue.attack.value = 0.02;
  glue.release.value = 0.4;
  musicBus = gainNode(ctx, settings.musicVolume);
  musicDuck = gainNode(ctx, 1);
  musicBus.connect(musicDuck).connect(glue).connect(master);
  alarmBus = gainNode(ctx, 0.85);
  alarmBus.connect(limiter);

  const len = ctx.sampleRate * 2;
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return ctx;
}

function ready() {
  const c = getCtx();
  if (!c) return null;
  if (c.state === "suspended") c.resume();
  return c;
}

/* ---------------- blocos de síntese ---------------- */
function tone(c, { freq, to, type = "sine", start = 0, attack = 0.005, decay = 0.3, gain = 0.2, pan = 0, bus = null }) {
  const t = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + decay * 0.8);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  let out = g;
  if (pan && c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    out = p;
  }
  osc.connect(g);
  out.connect(bus || sfxOut || sfxBus);
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

function noise(c, { start = 0, attack = 0.01, decay = 0.2, gain = 0.15, type = "bandpass", freq = 2000, to, q = 1, bus = null }) {
  const t = c.currentTime + start;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  src.connect(f).connect(g).connect(bus || sfxOut || sfxBus);
  const offset = Math.random() * 1.5;
  src.start(t, offset);
  src.stop(t + attack + decay + 0.05);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
// nota do tom da música atual (grau da escala, oitava): os efeitos ficam afinados com ela
const key = (degree, octave = 0) => midiHz(scaleNote(trackById(settings.music), degree, octave));

const SOUNDS = {
  /* ---------- interface (o programa inteiro) ---------- */
  /* clique: "toc" curtinho e macio */
  ui(c) {
    tone(c, { freq: key(4, 1), type: "sine", attack: 0.002, decay: 0.045, gain: 0.07 });
    noise(c, { type: "bandpass", freq: 2600, q: 2.5, attack: 0.001, decay: 0.018, gain: 0.025 });
  },
  /* sucesso / subir nível / concluir: arpejo subindo no tom da música */
  success(c) {
    [0, 2, 4, 7].forEach((d, i) => {
      tone(c, { freq: key(d, 1), type: "triangle", start: i * 0.065, attack: 0.004, decay: 0.42, gain: 0.075, pan: (i - 1.5) * 0.2 });
      tone(c, { freq: key(d, 2), type: "sine", start: i * 0.065, attack: 0.003, decay: 0.2, gain: 0.018 });
    });
  },
  /* tirar / excluir: baque macio e grave */
  remove(c) {
    tone(c, { freq: key(0, -1), to: key(0, -2), type: "sine", attack: 0.003, decay: 0.22, gain: 0.16 });
    noise(c, { type: "lowpass", freq: 700, to: 180, attack: 0.003, decay: 0.12, gain: 0.07 });
  },
  /* erro: duas notas descendo, sem agredir */
  error(c) {
    tone(c, { freq: key(1, 0), type: "square", attack: 0.004, decay: 0.12, gain: 0.03 });
    tone(c, { freq: key(0, 0) * 0.94, type: "square", start: 0.11, attack: 0.004, decay: 0.2, gain: 0.03 });
    tone(c, { freq: key(0, -1), type: "sine", start: 0.11, attack: 0.004, decay: 0.22, gain: 0.06 });
  },

  /* toque de madeira ao clicar num galho */
  branch(c) {
    tone(c, { freq: 220, to: 140, type: "sine", decay: 0.16, gain: 0.35 });
    tone(c, { freq: 440, to: 300, type: "triangle", decay: 0.06, gain: 0.08 });
    noise(c, { freq: 1800, q: 3, decay: 0.04, gain: 0.12 });
  },
  /* folhas farfalhando (arrastar galho) */
  rustle(c) {
    for (let i = 0; i < 6; i++) {
      noise(c, { start: i * 0.035 + Math.random() * 0.02, freq: 3500 + Math.random() * 2500, q: 0.8, decay: 0.06, gain: 0.06 });
    }
  },
  /* papel deslizando (abrir janela) */
  open(c) {
    noise(c, { type: "highpass", freq: 800, to: 4000, attack: 0.06, decay: 0.16, gain: 0.07, q: 0.7 });
  },
  close(c) {
    noise(c, { type: "highpass", freq: 3500, to: 900, attack: 0.03, decay: 0.12, gain: 0.05, q: 0.7 });
  },
  /* sino suave (salvar) */
  save(c) {
    tone(c, { freq: key(2, 1), type: "triangle", decay: 0.9, gain: 0.1 });
    tone(c, { freq: key(4, 1), type: "sine", start: 0.08, decay: 1.1, gain: 0.08 });
    tone(c, { freq: key(4, 2), type: "sine", start: 0.08, decay: 0.5, gain: 0.018 });
  },
  /* crescimento: arpejo pentatônico (ganhar pontos) */
  grow(c) {
    const base = Math.floor(Math.random() * 2);
    [0, 2, 4].forEach((n, i) => {
      tone(c, { freq: key(base + n, 1), type: "triangle", start: i * 0.07, decay: 0.7, gain: 0.08, pan: (i - 1) * 0.3 });
    });
    noise(c, { start: 0.05, freq: 6000, q: 2, decay: 0.25, gain: 0.02 });
  },
  /* soltar nota num galho: folha caindo + pluck */
  drop(c) {
    tone(c, { freq: 784, to: 523, type: "triangle", decay: 0.25, gain: 0.1 });
    SOUNDS.rustle(c);
  },
  /* excluir: baque abafado */
  delete(c) {
    tone(c, { freq: 120, to: 55, type: "sine", decay: 0.3, gain: 0.3 });
    noise(c, { type: "lowpass", freq: 900, to: 200, decay: 0.25, gain: 0.15 });
  },
  /* modo de troca ativado */
  hold(c) {
    tone(c, { freq: 392, type: "sine", decay: 0.25, gain: 0.12 });
    tone(c, { freq: 587.33, type: "sine", start: 0.1, decay: 0.35, gain: 0.12 });
  },
  swap(c) {
    tone(c, { freq: 587.33, to: 392, type: "triangle", decay: 0.2, gain: 0.1, pan: -0.4 });
    tone(c, { freq: 392, to: 587.33, type: "triangle", decay: 0.2, gain: 0.1, pan: 0.4 });
    SOUNDS.rustle(c);
  },
  /* desfazer / refazer / pequenos cliques */
  tick(c) {
    tone(c, { freq: 1200, type: "triangle", decay: 0.04, gain: 0.05 });
  },
  folder(c) {
    noise(c, { type: "bandpass", freq: 1200, q: 1.2, attack: 0.01, decay: 0.08, gain: 0.1 });
    tone(c, { freq: 330, type: "sine", start: 0.02, decay: 0.12, gain: 0.1 });
  },

  /* ---------- Santuário ---------- */
  jump(c) {
    tone(c, { freq: 260, to: 520, type: "square", decay: 0.12, gain: 0.04 });
  },
  land(c) {
    noise(c, { type: "lowpass", freq: 500, decay: 0.07, gain: 0.08 });
  },
  splash(c) {
    noise(c, { type: "bandpass", freq: 900, to: 2600, q: 0.8, attack: 0.01, decay: 0.3, gain: 0.16 });
    noise(c, { type: "highpass", freq: 3000, start: 0.06, decay: 0.25, gain: 0.05 });
    tone(c, { freq: 420, to: 180, type: "sine", decay: 0.18, gain: 0.06 });
  },
  dig(c) {
    noise(c, { type: "lowpass", freq: 700, to: 250, decay: 0.14, gain: 0.18 });
    noise(c, { type: "bandpass", freq: 1500, start: 0.07, decay: 0.08, gain: 0.06 });
  },
  water(c) {
    for (let i = 0; i < 5; i++) noise(c, { start: i * 0.05, type: "bandpass", freq: 2400 + Math.random() * 1600, q: 2, decay: 0.09, gain: 0.05 });
    tone(c, { freq: 880, to: 660, type: "sine", start: 0.05, decay: 0.15, gain: 0.03 });
  },
  pop(c) {
    tone(c, { freq: 500, to: 900, type: "triangle", decay: 0.09, gain: 0.12 });
    noise(c, { type: "bandpass", freq: 2200, q: 2, decay: 0.05, gain: 0.05 });
  },
  coin(c) {
    tone(c, { freq: 987.77, type: "square", decay: 0.08, gain: 0.04 });
    tone(c, { freq: 1318.5, type: "square", start: 0.07, decay: 0.25, gain: 0.04 });
  },
  door(c) {
    tone(c, { freq: 180, to: 120, type: "sawtooth", decay: 0.2, gain: 0.03 });
    noise(c, { type: "lowpass", freq: 600, start: 0.15, decay: 0.12, gain: 0.14 });
  },
  cast(c) {
    noise(c, { type: "highpass", freq: 1500, to: 5000, attack: 0.04, decay: 0.25, gain: 0.06 });
    tone(c, { freq: 1400, to: 600, type: "sine", decay: 0.3, gain: 0.03 });
  },
  bite(c) {
    // alerta: "plim-plim-PLIM" subindo + estalo na água
    noise(c, { type: "bandpass", freq: 900, decay: 0.08, gain: 0.12 });
    tone(c, { freq: 1046.5, type: "square", decay: 0.07, gain: 0.07 });
    tone(c, { freq: 1318.5, type: "square", start: 0.08, decay: 0.07, gain: 0.07 });
    tone(c, { freq: 1568, type: "triangle", start: 0.16, decay: 0.28, gain: 0.2 });
    tone(c, { freq: 2093, type: "sine", start: 0.16, decay: 0.32, gain: 0.1 });
  },
  reel(c) {
    for (let i = 0; i < 4; i++) tone(c, { freq: 1800, type: "square", start: i * 0.03, decay: 0.015, gain: 0.015 });
  },
  catch(c) {
    [0, 2, 4, 5].forEach((n, i) => tone(c, { freq: PENTA[n], type: "triangle", start: i * 0.08, decay: 0.4, gain: 0.08 }));
  },
  fail(c) {
    tone(c, { freq: 330, to: 196, type: "triangle", decay: 0.35, gain: 0.08 });
  },
  eat(c) {
    for (let i = 0; i < 3; i++) noise(c, { start: i * 0.11, type: "bandpass", freq: 1300 + i * 200, q: 1.5, decay: 0.06, gain: 0.12 });
  },
  swing(c) {
    noise(c, { type: "bandpass", freq: 600, to: 3200, q: 1.2, attack: 0.03, decay: 0.12, gain: 0.12 });
  },
  clink(c) {
    tone(c, { freq: 1900, to: 1500, type: "square", decay: 0.06, gain: 0.04 });
    noise(c, { type: "highpass", freq: 3000, decay: 0.08, gain: 0.08 });
  },
  crack(c) {
    noise(c, { type: "lowpass", freq: 1800, to: 300, decay: 0.3, gain: 0.25 });
    tone(c, { freq: 160, to: 70, type: "triangle", decay: 0.25, gain: 0.12 });
  },
  chop(c) {
    tone(c, { freq: 240, to: 150, type: "triangle", decay: 0.1, gain: 0.16 });
    noise(c, { type: "bandpass", freq: 900, q: 1.5, decay: 0.08, gain: 0.14 });
  },
  fall(c) {
    noise(c, { type: "lowpass", freq: 1200, to: 200, attack: 0.15, decay: 0.5, gain: 0.2 });
    tone(c, { freq: 110, to: 50, type: "sine", start: 0.45, decay: 0.35, gain: 0.3 });
    SOUNDS.rustle(c);
  },
  bow(c) {
    tone(c, { freq: 180, to: 90, type: "triangle", decay: 0.18, gain: 0.12 });
    noise(c, { type: "highpass", freq: 2500, to: 6000, start: 0.02, decay: 0.15, gain: 0.05 });
  },
  spell(c) {
    tone(c, { freq: 880, to: 1760, type: "sine", decay: 0.3, gain: 0.06 });
    tone(c, { freq: 1320, to: 660, type: "triangle", start: 0.05, decay: 0.3, gain: 0.04 });
    noise(c, { type: "highpass", freq: 4000, decay: 0.3, gain: 0.03 });
  },
  leaves(c) {
    SOUNDS.rustle(c);
    tone(c, { freq: 660, to: 990, type: "sine", decay: 0.2, gain: 0.04 });
  },
  magic(c) {
    [0, 1, 2, 3, 4, 5].forEach((n, i) => tone(c, { freq: PENTA[n] * 1.5, type: "sine", start: i * 0.05, decay: 0.5, gain: 0.05, pan: (i % 2 ? 0.4 : -0.4) }));
    noise(c, { type: "highpass", freq: 5000, decay: 0.6, gain: 0.03 });
  },
  pick(c) {
    noise(c, { type: "bandpass", freq: 3000, q: 1, decay: 0.08, gain: 0.08 });
    tone(c, { freq: 660, to: 990, type: "triangle", start: 0.04, decay: 0.12, gain: 0.08 });
  },
};

function chirp(c) {
  const pan = Math.random() * 1.6 - 0.8;
  const base = 2400 + Math.random() * 1400;
  const n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    tone(c, { freq: base, to: base * (1.25 + Math.random() * 0.3), start: i * (0.09 + Math.random() * 0.05), attack: 0.01, decay: 0.07, gain: 0.022, pan, bus: musicBus });
  }
}

// 🌲 camada de natureza (vento + pássaros): toca junto com a música Floresta
function startNature(c) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 450;
  filter.Q.value = 0.6;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 3);

  // rajadas de vento: LFOs lentos no filtro e no volume
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 260;
  lfo.connect(lfoGain).connect(filter.frequency);
  const lfo2 = c.createOscillator();
  lfo2.frequency.value = 0.11;
  const lfo2Gain = c.createGain();
  lfo2Gain.gain.value = 0.025;
  lfo2.connect(lfo2Gain).connect(gain.gain);

  src.connect(filter).connect(gain).connect(musicBus);
  src.start();
  lfo.start();
  lfo2.start();

  let birdTimer = null;
  const scheduleBird = () => {
    birdTimer = setTimeout(() => {
      if (c.state === "running") chirp(c);
      scheduleBird();
    }, 5000 + Math.random() * 11000);
  };
  scheduleBird();

  return {
    stop() {
      clearTimeout(birdTimer);
      const t = c.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value || 0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1);
      [src, lfo, lfo2].forEach((n) => n.stop(t + 1.1));
    },
  };
}

function startAmbient() {
  if (away) return;
  const c = ready();
  if (!c || ambient) return;
  const music = startMusic(c, musicBus, settings.music, noiseBuffer);
  const nature = music.track.id === "forest" ? startNature(c) : null;
  ambient = {
    id: music.track.id,
    stop() {
      music.stop(1);
      if (nature) nature.stop();
    },
  };
}

function stopAmbient() {
  ambient?.stop();
  ambient = null;
}

/* O navegador só libera áudio depois de um gesto do usuário. */
let gestureBound = false;
function bindFirstGesture() {
  if (gestureBound || typeof window === "undefined") return;
  gestureBound = true;
  const onGesture = () => {
    window.removeEventListener("pointerdown", onGesture, true);
    window.removeEventListener("keydown", onGesture, true);
    if (settings.ambient) startAmbient();
  };
  window.addEventListener("pointerdown", onGesture, true);
  window.addEventListener("keydown", onGesture, true);
}
bindFirstGesture();

/* Celular e tablet: saiu do app (ou da aba) → o som de fundo para.
   No PC a música continua tocando mesmo com a janela minimizada, atrás de
   outra ou na bandeja. O alarme do Pomodoro é outro som e continua. */
let away = false;
function setAway(v) {
  away = v;
  if (away) stopAmbient();
  else if (settings.ambient && ctx) startAmbient();
}
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const native = Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  if (native || IS_TOUCH) document.addEventListener("visibilitychange", () => setAway(document.hidden));
}

// a música abaixa ~35% por um instante quando um efeito toca, e volta sozinha
function duck(c) {
  if (!musicDuck) return;
  const t = c.currentTime;
  musicDuck.gain.cancelScheduledValues(t);
  musicDuck.gain.setTargetAtTime(0.65, t, 0.015);
  musicDuck.gain.setTargetAtTime(1, t + 0.12, 0.18);
}

/* Níveis medidos (pico na saída): música fica em ~-31 dB RMS / -20 dB de pico;
   os efeitos ficam entre -22 e -16 dB de pico, os da interface mais discretos. */
const SFX_GAIN = 2.4;
const SFX_LEVEL = {
  ui: 1.05, tick: 1.1, close: 1.4, rustle: 1.5,
  branch: 0.4, delete: 0.5, fall: 0.5, crack: 0.76, chop: 0.83, remove: 0.73,
  door: 3, land: 3.7, reel: 4, swing: 2.4, dig: 2.2, coin: 2.6, jump: 2.1, water: 2.1, eat: 2,
};

/* ---------------- API pública ---------------- */
export const sfx = {
  play(name) {
    if (!settings.enabled) return;
    // o mesmo som duas vezes quase juntas (Esc + ✕): toca uma só
    const now = Date.now();
    const last = window.__orbeLastSound || {};
    const key = name === "tick" ? "click" : name;
    if (last.type === key && now - last.at < 120) return;
    window.__orbeLastSound = { type: key, at: now };
    const fn = SOUNDS[name];
    if (!fn) return;
    try {
      const c = ready();
      if (c) {
        // cada efeito sai num nível medido para ficar acima da música sem estourar
        const trim = gainNode(c, SFX_GAIN * (SFX_LEVEL[name] || 1));
        trim.connect(sfxBus);
        sfxOut = trim;
        try {
          fn(c);
        } finally {
          sfxOut = null;
        }
        setTimeout(() => trim.disconnect(), 6000);
        duck(c);
      }
    } catch {
      /* áudio indisponível: ignora */
    }
  },
};

/* ---------------- teclado (digitar em qualquer lugar) ----------------
   Som de tecla de teclado mecânico, gerado na hora (cada tecla sai um pouco diferente).
   Tem volume próprio (typingVolume) e 4 tipos (typingStyle). Teclas grandes
   (Espaço, Enter, Backspace…) saem mais graves; soltar a tecla faz um "tic" baixinho. */
export const KEY_STYLES = [
  { id: "silver", icon: "🩶", name: "Linear leve", desc: "Macio e cremoso, tipo Gateron Silver" },
  { id: "clicky", icon: "🔷", name: "Clicky", desc: "Clique agudo e nítido, tipo switch azul" },
  { id: "thock", icon: "🪨", name: "Thock", desc: "Grave e encorpado, teclado pesado" },
  { id: "typewriter", icon: "📠", name: "Máquina de escrever", desc: "Batida metálica e sino no Enter" },
];
let keyBus = null;
const jitter = (v, amt) => v * (1 + (Math.random() * 2 - 1) * amt);
const KEY_GAIN = 2.5;
const KEY_VOICES = {
  silver(c, big, up, bus, pan) {
    if (up) {
      noise(c, { type: "bandpass", freq: jitter(big ? 3200 : 4300, 0.08), q: 2.2, attack: 0.0008, decay: 0.009, gain: big ? 0.022 : 0.017, bus });
      tone(c, { freq: jitter(big ? 420 : 610, 0.05), type: "sine", attack: 0.001, decay: 0.014, gain: big ? 0.02 : 0.014, pan, bus });
      return;
    }
    tone(c, { freq: jitter(big ? 205 : 330, 0.05), to: big ? 150 : 250, type: "sine", attack: 0.0015, decay: big ? 0.05 : 0.034, gain: big ? 0.11 : 0.085, pan, bus });
    noise(c, { type: "lowpass", freq: jitter(big ? 700 : 1100, 0.1), q: 0.8, attack: 0.001, decay: big ? 0.03 : 0.022, gain: big ? 0.09 : 0.065, bus });
    noise(c, { type: "bandpass", freq: jitter(big ? 2600 : 3600, 0.12), q: 1.8, attack: 0.0006, decay: 0.011, gain: big ? 0.035 : 0.042, bus });
    if (big) tone(c, { freq: jitter(128, 0.04), type: "triangle", start: 0.004, attack: 0.002, decay: 0.06, gain: 0.04, bus });
  },
  clicky(c, big, up, bus, pan) {
    // o "clique" da jaqueta: dois estalos agudos bem juntinhos
    const click = (start, g) => {
      noise(c, { type: "bandpass", freq: jitter(5200, 0.06), q: 4, attack: 0.0004, decay: 0.006, gain: g, start, bus });
      tone(c, { freq: jitter(2900, 0.04), type: "triangle", attack: 0.0005, decay: 0.008, gain: g * 0.45, start, pan, bus });
    };
    if (up) {
      click(0, big ? 0.03 : 0.035);
      return;
    }
    click(0, 0.075);
    click(0.006, 0.04);
    tone(c, { freq: jitter(big ? 230 : 380, 0.05), to: big ? 170 : 300, type: "sine", start: 0.008, attack: 0.0015, decay: big ? 0.045 : 0.03, gain: big ? 0.09 : 0.06, pan, bus });
    noise(c, { type: "lowpass", freq: jitter(1300, 0.1), q: 0.8, start: 0.008, attack: 0.001, decay: 0.02, gain: big ? 0.07 : 0.05, bus });
  },
  thock(c, big, up, bus, pan) {
    if (up) {
      tone(c, { freq: jitter(big ? 260 : 340, 0.05), type: "sine", attack: 0.001, decay: 0.018, gain: 0.018, pan, bus });
      noise(c, { type: "bandpass", freq: jitter(2200, 0.1), q: 1.5, attack: 0.001, decay: 0.008, gain: 0.012, bus });
      return;
    }
    tone(c, { freq: jitter(big ? 118 : 165, 0.05), to: big ? 85 : 120, type: "sine", attack: 0.002, decay: big ? 0.085 : 0.06, gain: big ? 0.17 : 0.14, pan, bus });
    tone(c, { freq: jitter(big ? 240 : 310, 0.05), type: "triangle", attack: 0.0015, decay: 0.03, gain: 0.04, pan, bus });
    noise(c, { type: "lowpass", freq: jitter(big ? 420 : 560, 0.1), q: 1, attack: 0.001, decay: big ? 0.05 : 0.038, gain: big ? 0.15 : 0.12, bus });
    noise(c, { type: "bandpass", freq: jitter(1800, 0.12), q: 1.4, attack: 0.0008, decay: 0.01, gain: 0.018, bus });
  },
  typewriter(c, big, up, bus, pan, kind) {
    if (up) {
      noise(c, { type: "highpass", freq: jitter(3500, 0.1), q: 0.7, attack: 0.0008, decay: 0.012, gain: 0.014, bus });
      return;
    }
    // a haste de metal batendo no papel + o "tlec" da mecânica
    noise(c, { type: "highpass", freq: jitter(2400, 0.1), q: 0.9, attack: 0.0006, decay: big ? 0.035 : 0.025, gain: 0.08, bus });
    tone(c, { freq: jitter(1750, 0.06), type: "triangle", attack: 0.0006, decay: 0.022, gain: 0.03, pan, bus });
    tone(c, { freq: jitter(125, 0.05), to: 90, type: "sine", attack: 0.002, decay: 0.05, gain: 0.1, pan, bus });
    noise(c, { type: "bandpass", freq: jitter(900, 0.1), q: 1.2, start: 0.012, attack: 0.001, decay: 0.03, gain: 0.04, bus });
    if (kind === "enter") {
      // o sino do fim da linha + o carro voltando
      tone(c, { freq: 2093, type: "sine", start: 0.03, attack: 0.002, decay: 0.9, gain: 0.05, bus });
      tone(c, { freq: 4186, type: "sine", start: 0.03, attack: 0.002, decay: 0.4, gain: 0.012, bus });
      noise(c, { type: "bandpass", freq: 1400, to: 700, q: 0.9, start: 0.09, attack: 0.04, decay: 0.28, gain: 0.03, bus });
    }
  },
};
export function keySound(kind = "key", up = false, style = null) {
  if (settings.typing === false && !style) return;
  try {
    const c = ready();
    if (!c) return;
    if (!keyBus) {
      // canal próprio, direto no volume geral (não depende dos efeitos sonoros)
      keyBus = gainNode(c, KEY_GAIN * (settings.typingVolume ?? 0.6));
      keyBus.connect(master);
    }
    const voice = KEY_VOICES[style || settings.typingStyle] || KEY_VOICES.silver;
    voice(c, kind !== "key", up, keyBus, (Math.random() * 2 - 1) * 0.12, kind);
  } catch {
    /* áudio indisponível: ignora */
  }
}

/** Sons da interface do programa inteiro (antes cada um criava o próprio áudio, sem volume) */
const UI_MAP = { click: "ui", train: "success", delete: "remove", error: "error", drop: "drop", tick: "tick" };
export function uiSound(type) {
  sfx.play(UI_MAP[type] || type);
}

/** Para outras partes do programa usarem o mesmo áudio (alarmes, abertura) */
export function getAudio() {
  const c = ready();
  return c ? { ctx: c, alarmBus, sfxBus, master } : null;
}

export function getSoundSettings() {
  return settings;
}

export function setSoundSettings(patch) {
  settings = { ...settings, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
  if (master && ctx) {
    master.gain.setTargetAtTime(settings.volume, ctx.currentTime, 0.05);
    sfxBus.gain.setTargetAtTime(settings.sfxVolume, ctx.currentTime, 0.05);
    musicBus.gain.setTargetAtTime(settings.musicVolume, ctx.currentTime, 0.05);
    if (keyBus) keyBus.gain.setTargetAtTime(KEY_GAIN * (settings.typingVolume ?? 0.6), ctx.currentTime, 0.03);
  }
  // trocou de música: a atual sai devagar e a nova entra
  if (ambient && ambient.id !== settings.music) stopAmbient();
  if (settings.ambient && !away) startAmbient();
  else stopAmbient();
  listeners.forEach((l) => l());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSoundSettings() {
  return useSyncExternalStore(subscribe, getSoundSettings);
}
