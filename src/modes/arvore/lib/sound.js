/* =========================================================
   SOM DO ORBE-G — um mixer só para o programa inteiro (Web Audio)
   Canais:  🎵 música · 🔊 efeitos · ⏰ alarmes
            música + efeitos → volume geral → limitador → caixas de som
   - O limitador no fim nunca deixa estourar (mesmo com tudo junto).
   - Quando um efeito toca, a música abaixa um pouquinho e volta (não brigam).
   - Os efeitos melódicos usam o TOM da música que está tocando: sempre afinados.
   - Músicas geradas ao vivo: ver music.js (Floresta, Lo-fi, Chuva na cabana, Aventura, Noite).
========================================================= */
import { useSyncExternalStore } from "react";
import { scaleNote, midiHz, startMusic, trackById } from "./music.js";
import { IS_TOUCH } from "../../../shared/touch.js";

const KEY = "eu-sou-arvore-sound";
// Todos os sons (efeitos e ambiente) vêm ligados de padrão
// ambient = música ligada · music = qual música · musicVolume/sfxVolume = canais
const DEFAULTS = { enabled: true, ambient: true, volume: 0.45, music: "forest", musicVolume: 0.5, sfxVolume: 0.8, typing: true, typingVolume: 0.6, typingStyle: "yellow" };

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
  // marreta na bigorna: batida seca e o sino do ferro
  anvil(c) {
    noise(c, { type: "highpass", freq: 2400, decay: 0.04, gain: 0.12 });
    tone(c, { freq: 190, to: 110, type: "triangle", decay: 0.12, gain: 0.16 });
    [[1180, 0.05, 0.55], [1790, 0.03, 0.4], [2660, 0.018, 0.28]].forEach(([freq, gain, decay]) => tone(c, { freq, type: "sine", decay, gain }));
  },
  boom(c) {
    noise(c, { type: "lowpass", freq: 1400, to: 90, decay: 0.55, gain: 0.34 });
    tone(c, { freq: 130, to: 34, type: "sine", decay: 0.5, gain: 0.34 });
    noise(c, { type: "highpass", freq: 2200, decay: 0.07, gain: 0.1 });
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
  // apito de nuvem: duas notas sopradas, com ar em volta
  whistle(c) {
    tone(c, { freq: 880, to: 1175, type: "sine", decay: 0.28, gain: 0.09 });
    tone(c, { freq: 1175, to: 1568, type: "sine", start: 0.24, decay: 0.6, gain: 0.09 });
    noise(c, { type: "bandpass", freq: 2400, q: 2, decay: 0.7, gain: 0.03 });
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
   Gerado na hora: cada tecla sai um pouco diferente. Volume próprio (typingVolume) e
   teclados mecânicos por cor de switch; em "+Sons", os que não são de teclado. Teclas grandes (Espaço, Enter,
   Backspace…) saem mais graves. Os tipos com nota usam o tom da música atual. */
export const KEY_STYLES = [
  { id: "blue", icon: "switch", color: "#3b82f6", name: "Switch azul", desc: "Clique alto e estalado ao descer e ao soltar" },
  { id: "brown", icon: "switch", color: "#b07a4a", name: "Switch marrom", desc: "Um degrauzinho macio antes da batida" },
  { id: "red", icon: "switch", color: "#ef4444", name: "Switch vermelho", desc: "Liso e rápido, batida seca e curta" },
  { id: "yellow", icon: "switch", color: "#facc15", name: "Switch amarelo", desc: "Liso e cremoso, batida mais cheia" },
  { id: "black", icon: "switch", color: "#64748b", name: "Switch preto", desc: "Pesado, o famoso \"thock\" grave" },
  { id: "pink", icon: "switch", color: "#f472b6", name: "Switch rosa silencioso", desc: "Abafado com borracha, quase sem barulho" },
];
// sons que não são de teclado (botão "+Sons")
export const KEY_EXTRAS = [
  { id: "cream", icon: "keycap", name: "Cremoso", desc: "Teclado macio e abafado, sem agudo" },
  { id: "wood", icon: "marimba", name: "Madeira", desc: "Toques de marimba, secos e quentes" },
  { id: "pebble", icon: "pebble", name: "Pedrinhas", desc: "Pedrinhas lisas batendo uma na outra" },
  { id: "drops", icon: "drop", name: "Gotinhas", desc: "Pingos d'água com um eco leve" },
  { id: "kalimba", icon: "kalimba", name: "Kalimba", desc: "Cada tecla é uma nota, no tom da música" },
  { id: "pencil", icon: "activity", name: "Lápis no papel", desc: "Riscos leves de grafite, bem discreto" },
];
const ALL_KEY_STYLES = [...KEY_STYLES, ...KEY_EXTRAS];
const OLD_KEY_STYLES = { silver: "yellow", clicky: "blue", thock: "black", typewriter: "brown" }; // tipos que saíram
export const keyStyleOf = (id) => (ALL_KEY_STYLES.some((k) => k.id === id) ? id : OLD_KEY_STYLES[id] || "yellow");
let keyBus = null;
const jitter = (v, amt) => v * (1 + (Math.random() * 2 - 1) * amt);
const KEY_GAIN = 2.5;
// melodia das teclas: anda de vizinho em vizinho na pentatônica do tom (nunca desafina)
let keyWalk = 4;
const keyNote = (octave = 0) => {
  const tr = trackById(settings.music);
  const penta = tr.scale.includes(4) ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10];
  const moves = [-2, -1, -1, 1, 1, 2];
  keyWalk += moves[Math.floor(Math.random() * moves.length)];
  if (keyWalk < 0) keyWalk = 1;
  if (keyWalk > 9) keyWalk = 8;
  // a tônica muda de música para música: traz para a oitava do Dó central
  return 60 + (tr.root % 12) + penta[keyWalk % 5] + 12 * (Math.floor(keyWalk / 5) + octave);
};
/* Switch mecânico: ruído curtinho batendo nas ressonâncias da carcaça (sem "bip" de
   oscilador). modes = [Hz, Q, volume, duração]; bump = ruído do meio do curso; click = jaqueta que estala. */
const SWITCHES = {
  blue: { modes: [[430, 2, 0.1, 0.026], [1250, 3, 0.07, 0.018], [3100, 3, 0.04, 0.01]], click: 0.16, up: 0.5 },
  brown: { modes: [[360, 2, 0.15, 0.032], [980, 3, 0.085, 0.02], [2300, 3, 0.03, 0.01]], bump: [1700, 0.035], up: 0.3 },
  red: { modes: [[520, 2, 0.12, 0.022], [1450, 3, 0.08, 0.014], [3400, 2.5, 0.035, 0.008]], up: 0.38 },
  yellow: { modes: [[290, 2.2, 0.2, 0.042], [720, 3, 0.11, 0.026], [1600, 2.5, 0.03, 0.012]], up: 0.28 },
  black: { modes: [[165, 2.4, 0.34, 0.06], [390, 3, 0.16, 0.036], [900, 2.5, 0.035, 0.014]], up: 0.22 },
  pink: { modes: [[230, 1.2, 0.11, 0.026], [560, 1.2, 0.035, 0.014]], up: 0.18 },
};
const switchVoice = (id) => (c, big, up, bus) => {
  const { modes, click = 0, bump, up: upLevel } = SWITCHES[id];
  const level = id === "black" ? 3.8 : 3.2; // medido: mesmo volume dos outros sons (o grave parece mais baixo)
  const body = jitter(big ? 0.72 : 1, 0.07); // tecla grande: carcaça mais grave
  const snap = (start, g) => {
    noise(c, { type: "bandpass", freq: jitter(4300, 0.05), q: 7, start, attack: 0.0004, decay: 0.009, gain: g * level, bus });
    noise(c, { type: "bandpass", freq: jitter(6900, 0.05), q: 5, start, attack: 0.0004, decay: 0.005, gain: g * 0.55 * level, bus });
  };
  if (up) {
    if (click) snap(0, click * 0.55);
    // a tecla volta e bate no topo: mais leve e mais aguda
    modes.forEach(([hz, q, g, d]) => noise(c, { type: "bandpass", freq: hz * body * 1.35, q, start: click ? 0.008 : 0, attack: 0.0008, decay: d * 0.6, gain: g * upLevel * level, bus }));
    return;
  }
  if (click) snap(0, click);
  if (bump) noise(c, { type: "bandpass", freq: jitter(bump[0], 0.08), q: 1.6, attack: 0.002, decay: 0.008, gain: bump[1] * level, bus });
  const hit = click || bump ? 0.013 : 0; // fundo do curso
  const force = jitter(1, 0.14);
  modes.forEach(([hz, q, g, d]) => noise(c, { type: "bandpass", freq: hz * body, q, start: hit, attack: 0.0008, decay: d * (big ? 1.35 : 1), gain: g * level * force * (big ? 1.15 : 1), bus }));
};
export const KEY_VOICES = {
  ...Object.fromEntries(Object.keys(SWITCHES).map((id) => [id, switchVoice(id)])),
  cream(c, big, up, bus, pan) {
    if (up) {
      noise(c, { type: "lowpass", freq: jitter(1500, 0.1), q: 0.6, attack: 0.002, decay: 0.014, gain: 0.02, bus });
      return;
    }
    const f = jitter(big ? 150 : 215, 0.06);
    tone(c, { freq: f * 1.25, to: f, attack: 0.003, decay: big ? 0.085 : 0.06, gain: big ? 0.13 : 0.11, pan, bus });
    tone(c, { freq: f * 2.4, attack: 0.002, decay: 0.028, gain: 0.03, pan, bus });
    noise(c, { type: "lowpass", freq: jitter(big ? 600 : 850, 0.1), q: 0.6, attack: 0.002, decay: 0.035, gain: 0.1, bus });
  },
  wood(c, big, up, bus, pan) {
    if (up) return;
    const f = midiHz(keyNote(big ? -1 : 0));
    tone(c, { freq: f, attack: 0.002, decay: big ? 0.26 : 0.17, gain: 0.1, pan, bus });
    tone(c, { freq: f * 3.93, attack: 0.001, decay: 0.035, gain: 0.02, pan, bus });
    noise(c, { type: "bandpass", freq: jitter(900, 0.1), q: 1.2, attack: 0.001, decay: 0.014, gain: 0.05, bus });
  },
  pebble(c, big, up, bus, pan) {
    const f = jitter(big ? 980 : 1500, 0.14);
    const hit = (start, g) => {
      tone(c, { freq: f, start, attack: 0.0008, decay: 0.03, gain: g, pan, bus });
      tone(c, { freq: f * 1.73, start, attack: 0.0006, decay: 0.016, gain: g * 0.4, pan, bus });
      noise(c, { type: "bandpass", freq: f * 1.2, q: 1.5, start, attack: 0.0008, decay: 0.01, gain: g * 0.7, bus });
    };
    if (up) {
      hit(0, 0.012);
      return;
    }
    hit(0, 0.065);
    if (big || Math.random() < 0.3) hit(0.03 + Math.random() * 0.015, 0.025); // quica
  },
  drops(c, big, up, bus, pan) {
    if (up) return;
    const f = jitter(big ? 430 : 720, 0.22);
    const drop = (start, g, p) => tone(c, { freq: f, to: f * 1.9, start, attack: 0.004, decay: big ? 0.11 : 0.075, gain: g, pan: p, bus });
    drop(0, 0.1, pan);
    drop(0.13, 0.022, -0.5);
    drop(0.26, 0.009, 0.5);
  },
  kalimba(c, big, up, bus, pan, kind) {
    if (up) return;
    const base = keyNote(big ? -1 : 0);
    const note = (midi, start, g) => {
      const f = midiHz(midi);
      tone(c, { freq: f, start, attack: 0.002, decay: 0.55, gain: g, pan, bus });
      tone(c, { freq: f * 2, start, attack: 0.002, decay: 0.22, gain: g * 0.22, pan, bus });
      tone(c, { freq: f * 5.4, start, attack: 0.001, decay: 0.04, gain: g * 0.12, pan, bus });
    };
    note(base, 0, 0.07);
    if (kind === "enter") note(base + 12, 0.07, 0.04);
    noise(c, { type: "lowpass", freq: 700, attack: 0.001, decay: 0.012, gain: 0.03, bus });
  },
  pencil(c, big, up, bus) {
    if (up) return;
    const f = jitter(big ? 1900 : 2700, 0.15);
    noise(c, { type: "bandpass", freq: f, to: f * (Math.random() < 0.5 ? 0.7 : 1.35), q: 0.9, attack: 0.012, decay: big ? 0.12 : 0.055, gain: 0.07, bus });
    noise(c, { type: "lowpass", freq: 480, q: 0.7, attack: 0.002, decay: 0.022, gain: 0.07, bus }); // a ponta encostando na mesa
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
    const voice = KEY_VOICES[keyStyleOf(style || settings.typingStyle)];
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
