/* =========================================================
   🎵 MÚSICAS DO ORBE-G — geradas ao vivo (Web Audio), sem arquivos
   Cada música tem um TOM (tônica + escala). Os efeitos sonoros melódicos
   usam o tom da música que está tocando, então tudo soa junto e afinado.
   Um "agendador" olha 0,25 s à frente e marca as notas no relógio do áudio
   (não atrasa mesmo com o programa ocupado). Nunca repete igual: as
   melodias são sorteadas dentro da escala, sobre uma sequência de acordes.
   ========================================================= */

const A4 = 440;
export const midiHz = (m) => A4 * Math.pow(2, (m - 69) / 12);

export const TRACKS = [
  { id: 'forest', icon: '🌲', name: 'Floresta', desc: 'Vento, pássaros e uma caixinha de música bem leve', root: 62, scale: [0, 2, 4, 7, 9] }, // Ré maior pentatônica
  { id: 'lofi', icon: '📚', name: 'Lo-fi foco', desc: 'Piano elétrico, baixo e batida suave para estudar', root: 60, scale: [0, 2, 4, 5, 7, 9, 11] }, // Dó maior
  { id: 'adventure', icon: '⚔️', name: 'Aventura', desc: 'Clima de RPG: arpejos, cordas e tambor', root: 57, scale: [0, 2, 3, 5, 7, 8, 10] }, // Lá menor
  { id: 'night', icon: '🌙', name: 'Noite', desc: 'Pads longos e sininhos, bem calmo', root: 50, scale: [0, 2, 3, 5, 7, 9, 10] } // Ré dórico
];
export const trackById = (id) => TRACKS.find((t) => t.id === id) || TRACKS[0];

/** Nota da escala (grau pode passar de 7: sobe de oitava) */
export function scaleNote(track, degree, octave = 0) {
  const s = track.scale;
  const o = Math.floor(degree / s.length);
  const d = ((degree % s.length) + s.length) % s.length;
  return track.root + s[d] + 12 * (o + octave);
}

// ---------- instrumentos ----------
function env(c, g, t, { a = 0.01, peak = 0.1, d = 0.5, sustain = 0, r = 0.3, hold = 0 }) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  if (sustain > 0) {
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * sustain), t + a + d);
    g.gain.setValueAtTime(Math.max(0.0002, peak * sustain), t + a + d + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d + hold + r);
    return t + a + d + hold + r;
  }
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  return t + a + d;
}
function voice(c, out, { t, midi, type = 'sine', detune = 0, gain = 0.1, cutoff = 0, pan = 0, ...e }) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(midiHz(midi), t);
  if (detune) o.detune.setValueAtTime(detune, t);
  const g = c.createGain();
  let node = o;
  if (cutoff) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff, t);
    f.Q.value = 0.5;
    node.connect(f);
    node = f;
  }
  node.connect(g);
  let last = g;
  if (pan && c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    last = p;
  }
  last.connect(out);
  const end = env(c, g, t, { peak: gain, ...e });
  o.start(t);
  o.stop(end + 0.05);
}
/** piano elétrico: seno + triângulo uma oitava acima, ataque macio */
const epiano = (c, out, t, midi, gain, dur = 1.2, pan = 0) => {
  voice(c, out, { t, midi, type: 'sine', gain, a: 0.008, d: dur, pan });
  voice(c, out, { t, midi: midi + 12, type: 'triangle', gain: gain * 0.18, a: 0.004, d: dur * 0.4, pan });
};
/** caixinha de música / sino */
const bell = (c, out, t, midi, gain, dur = 1.6, pan = 0) => {
  voice(c, out, { t, midi, type: 'sine', gain, a: 0.003, d: dur, pan });
  voice(c, out, { t, midi: midi + 19, type: 'sine', gain: gain * 0.12, a: 0.002, d: dur * 0.3, pan });
};
/** pad: duas serras desafinadas, filtradas, entrada lenta */
const pad = (c, out, t, midis, gain, dur, cutoff = 900) => {
  midis.forEach((m, i) => {
    [-7, 7].forEach((det) => voice(c, out, { t, midi: m, type: 'sawtooth', detune: det, gain: gain / midis.length, cutoff, a: Math.min(1.2, dur * 0.3), d: 0.4, sustain: 0.8, hold: Math.max(0, dur - 1.6), r: 1.2, pan: (i - (midis.length - 1) / 2) * 0.25 }));
  });
};
const bass = (c, out, t, midi, gain, dur = 0.8) => voice(c, out, { t, midi, type: 'sine', gain, a: 0.01, d: 0.1, sustain: 0.7, hold: Math.max(0, dur - 0.3), r: 0.2 });
const pluck = (c, out, t, midi, gain, pan = 0) => voice(c, out, { t, midi, type: 'triangle', gain, a: 0.004, d: 0.28, cutoff: 2400, pan });

function noiseHit(c, out, nb, t, { type = 'highpass', freq = 7000, gain = 0.02, d = 0.05, q = 0.7 }) {
  const s = c.createBufferSource();
  s.buffer = nb;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  s.connect(f).connect(g).connect(out);
  const end = env(c, g, t, { a: 0.002, peak: gain, d });
  s.start(t, Math.random() * 1.5);
  s.stop(end + 0.05);
}
const kick = (c, out, t, gain) => {
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  o.connect(g).connect(out);
  const end = env(c, g, t, { a: 0.002, peak: gain, d: 0.22 });
  o.start(t);
  o.stop(end + 0.05);
};

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------- as músicas ----------
// cada uma: bpm, compasso em colcheias (8), progressão de acordes (graus) e o que
// tocar em cada colcheia. "deg" = grau da escala da música.
const SONGS = {
  // 🌲 Floresta: sem batida; caixinha de música esparsa sobre um pad bem baixo
  forest: {
    bpm: 66,
    level: 4.2, // é esparsa: sobe para ficar no mesmo volume das outras
    chords: [[0, 2, 4], [3, 5, 7], [1, 3, 5], [4, 6, 8]],
    barsPerChord: 2,
    step(api, i, chord) {
      const { c, out, t, tr } = api;
      if (i % 16 === 0) pad(c, out, t, chord.map((d) => scaleNote(tr, d, -1)), 0.028, api.barSec * 2, 700);
      if (i % 2 === 0 && Math.random() < 0.32) bell(c, out, t, scaleNote(tr, pick(chord) + pick([5, 5, 7, 10]), 0), 0.05, 1.8, Math.random() * 1.2 - 0.6);
    }
  },
  // 📚 Lo-fi foco: piano elétrico em acordes de sétima, baixo, batida bem suave
  lofi: {
    bpm: 72,
    chords: [[3, 5, 7, 9], [2, 4, 6, 8], [1, 3, 5, 7], [0, 2, 4, 6]], // Fmaj7 · Em7 · Dm7 · Cmaj7
    barsPerChord: 1,
    swing: 0.12,
    step(api, i, chord) {
      const { c, out, t, tr, nb } = api;
      const b = i % 8;
      if (b === 0) chord.forEach((d, k) => epiano(c, out, t + k * 0.012, scaleNote(tr, d, 0), 0.038, api.barSec * 0.9, (k - 1.5) * 0.15));
      if (b === 5 && Math.random() < 0.6) chord.slice(1).forEach((d, k) => epiano(c, out, t + k * 0.01, scaleNote(tr, d, 0), 0.022, 0.5));
      if (b === 0) bass(c, out, t, scaleNote(tr, chord[0], -2), 0.12, api.barSec * 0.45);
      if (b === 4) bass(c, out, t, scaleNote(tr, chord[0] + 4, -2), 0.09, api.barSec * 0.3);
      if (b === 0 || b === 5) kick(c, out, t, 0.085);
      if (b === 2 || b === 6) noiseHit(c, out, nb, t, { type: 'bandpass', freq: 1800, q: 0.8, gain: 0.035, d: 0.12 }); // caixa abafada
      noiseHit(c, out, nb, t, { freq: 8000, gain: b % 2 ? 0.008 : 0.014, d: 0.04 }); // chimbal
      if (b % 2 === 1 && Math.random() < 0.25) epiano(c, out, t, scaleNote(tr, pick(chord) + 7, 0), 0.026, 0.6, 0.3);
    }
  },
  // ⚔️ Aventura: arpejo em colcheias, cordas e tambor no começo do compasso
  adventure: {
    bpm: 96,
    chords: [[0, 2, 4], [5, 7, 9], [2, 4, 6], [6, 8, 10]], // Am · F · C · G
    barsPerChord: 1,
    step(api, i, chord) {
      const { c, out, t, tr, nb } = api;
      const b = i % 8;
      const arp = [0, 1, 2, 1, 0, 1, 2, 3];
      const deg = chord[arp[b] % chord.length] + (arp[b] === 3 ? 7 : 0);
      pluck(c, out, t, scaleNote(tr, deg, 0), 0.05, b % 2 ? 0.25 : -0.25);
      if (b === 0) {
        pad(c, out, t, chord.map((d) => scaleNote(tr, d, -1)), 0.04, api.barSec, 1300);
        bass(c, out, t, scaleNote(tr, chord[0], -2), 0.11, api.barSec * 0.8);
        noiseHit(c, out, nb, t, { type: 'lowpass', freq: 220, q: 1, gain: 0.12, d: 0.35 }); // tambor
        kick(c, out, t, 0.07);
      }
      if (b === 4) noiseHit(c, out, nb, t, { type: 'lowpass', freq: 260, q: 1, gain: 0.07, d: 0.25 });
      if (i % 32 >= 24 && b % 2 === 0 && Math.random() < 0.5) bell(c, out, t, scaleNote(tr, pick(chord) + 7, 0), 0.035, 0.9);
    }
  },
  // 🌙 Noite: pads longos e sininhos raros
  night: {
    bpm: 52,
    level: 1.25,
    chords: [[0, 2, 4, 6], [5, 7, 9, 11], [2, 4, 6, 8], [6, 8, 10, 12]], // Dm9 · Bb · F · C
    barsPerChord: 2,
    step(api, i, chord) {
      const { c, out, t, tr } = api;
      if (i % 16 === 0) {
        pad(c, out, t, chord.map((d) => scaleNote(tr, d, -1)), 0.045, api.barSec * 2.2, 600);
        bass(c, out, t, scaleNote(tr, chord[0], -2), 0.07, api.barSec * 2);
      }
      if (i % 4 === 2 && Math.random() < 0.3) bell(c, out, t, scaleNote(tr, pick(chord) + pick([7, 9, 11]), 0), 0.03, 2.4, Math.random() - 0.5);
    }
  }
};

/**
 * Começa a música `id` saindo em `out` (o canal de música do mixer).
 * Devolve { stop(), track }.
 */
export function startMusic(c, out, id, noiseBuffer) {
  const tr = trackById(id);
  const song = SONGS[tr.id];
  const stepSec = 60 / song.bpm / 2; // colcheia
  const barSec = stepSec * 8;
  // entrada suave da música inteira
  const bus = c.createGain();
  bus.gain.setValueAtTime(0.0001, c.currentTime);
  bus.gain.exponentialRampToValueAtTime(song.level || 1, c.currentTime + 2.5);
  bus.connect(out);
  let i = 0;
  let next = c.currentTime + 0.15;
  const tick = () => {
    // aba escondida no PC: o navegador atrasa os timers, então agenda mais à frente
    const ahead = typeof document !== 'undefined' && document.hidden ? 3 : 0.25;
    while (next < c.currentTime + ahead) {
      const bar = Math.floor(i / 8);
      const chord = song.chords[Math.floor(bar / song.barsPerChord) % song.chords.length];
      const swing = song.swing && i % 2 === 1 ? stepSec * song.swing : 0;
      try {
        song.step({ c, out: bus, t: next + swing, tr, nb: noiseBuffer, barSec }, i, chord);
      } catch {
        /* nota que falhou não para a música */
      }
      i += 1;
      next += stepSec;
    }
  };
  tick();
  const timer = setInterval(tick, 60);
  const onVis = () => tick();
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis);
  return {
    track: tr,
    stop(fade = 1) {
      clearInterval(timer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis);
      const t = c.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), t);
      bus.gain.exponentialRampToValueAtTime(0.0001, t + fade);
      setTimeout(() => bus.disconnect(), (fade + 0.3) * 1000);
    }
  };
}
