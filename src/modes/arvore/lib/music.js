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
  { id: 'forest', icon: 'tree', name: 'Floresta', desc: 'Vento, pássaros e uma caixinha de música bem leve', root: 62, scale: [0, 2, 4, 7, 9] }, // Ré maior pentatônica
  { id: 'lofi', icon: 'cup', name: 'Lo-fi relaxante', desc: 'Piano macio e lento, com eco e chiado de vinil, sem batida', root: 63, scale: [0, 2, 4, 5, 7, 9, 11] }, // Mi bemol maior
  { id: 'lofihiphop', icon: 'headphones', name: 'Lo-fi hip hop', desc: 'Acordes de jazz, baixo e batida arrastada', root: 55, scale: [0, 2, 4, 5, 7, 9, 11] }, // Sol maior
  { id: 'cabin', icon: 'cabin', name: 'Chuva na cabana', desc: 'Chuva leve à noite, grilos ao longe e lareira baixinha', root: 60, scale: [0, 2, 4, 7, 9] },
  { id: 'adventure', icon: 'sword', name: 'Aventura', desc: 'Clima de RPG: arpejos, cordas e tambor', root: 57, scale: [0, 2, 3, 5, 7, 8, 10] }, // Lá menor
  { id: 'night', icon: 'moon', name: 'Noite', desc: 'Pads longos e sininhos, bem calmo', root: 50, scale: [0, 2, 3, 5, 7, 9, 10] } // Ré dórico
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

/** piano macio: ataque lento, quase só a fundamental */
const soft = (c, out, t, midi, gain, dur = 1.6, pan = 0) => {
  voice(c, out, { t, midi, type: 'triangle', gain, cutoff: 900, a: 0.025, d: dur, pan });
  voice(c, out, { t, midi: midi + 12, type: 'sine', gain: gain * 0.14, a: 0.015, d: dur * 0.45, pan });
};

/** chiado comprido em estéreo (6 s), para o ouvido não perceber a repetição */
const longNoise = new WeakMap();
function getLongNoise(c) {
  if (!longNoise.has(c)) {
    const buf = c.createBuffer(2, c.sampleRate * 6, c.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    longNoise.set(c, buf);
  }
  return longNoise.get(c);
}
/** fundo contínuo (chuva, fogo, vinil). Devolve o que precisa parar no fim. */
function noiseBed(c, out, layers) {
  const running = [];
  layers.forEach(({ type, freq, q = 0.5, gain, lfo = 0, depth = 0 }, k) => {
    const s = c.createBufferSource();
    s.buffer = getLongNoise(c);
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = gain;
    s.connect(f).connect(g).connect(out);
    s.start(c.currentTime, k * 1.7);
    running.push(s);
    if (lfo) {
      const o = c.createOscillator();
      const og = c.createGain();
      o.frequency.value = lfo;
      og.gain.value = depth;
      o.connect(og).connect(g.gain);
      o.start();
      running.push(o);
    }
  });
  return running;
}
/** "fita": corta o agudo, balança um pouquinho a afinação e faz eco */
function tape(c, out, { cutoff, echo, echoTime, wobble }) {
  const input = c.createGain();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  lp.Q.value = 0.4;
  const wow = c.createDelay(0.1);
  wow.delayTime.value = 0.02;
  const o = c.createOscillator();
  const og = c.createGain();
  o.frequency.value = 0.4;
  og.gain.value = wobble;
  o.connect(og).connect(wow.delayTime);
  o.start();
  input.connect(lp).connect(wow).connect(out);
  const d = c.createDelay(2);
  d.delayTime.value = echoTime;
  const fb = c.createGain();
  fb.gain.value = 0.35;
  const wet = c.createGain();
  wet.gain.value = echo;
  wow.connect(d);
  d.connect(fb).connect(d);
  d.connect(wet).connect(out);
  return { input, running: [o] };
}
/** estalinhos de vinil */
const vinyl = ({ c, out, t, nb, barSec }, chance) => {
  if (Math.random() < chance) noiseHit(c, out, nb, t + (Math.random() * barSec) / 8, { type: 'bandpass', freq: 1800 + Math.random() * 1500, q: 2, gain: 0.003 + Math.random() * 0.008, d: 0.006 });
};
function thunder(c, out, t) {
  const s = c.createBufferSource();
  s.buffer = getLongNoise(c);
  s.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(170, t);
  f.frequency.exponentialRampToValueAtTime(60, t + 6);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  [[0.9, 0.05], [1.6, 0.025], [2.4, 0.04], [3.6, 0.016], [7, 0.0001]].forEach(([at, v]) => g.gain.exponentialRampToValueAtTime(v, t + at));
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 4);
  s.stop(t + 7.1);
}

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
  // Lo-fi relaxante: sem batida. Acordes macios dedilhados devagar, uma melodia
  // que anda de vizinho em vizinho, eco de fita e chiado de vinil.
  // Nas duas lo-fi, o 1º número do acorde é o baixo e os outros são as notas.
  lofi: {
    bpm: 58,
    chords: [[0, 0, 2, 4, 6], [-2, -2, 0, 2, 4], [-4, 0, 2, 3, 5], [1, 0, 1, 3, 5]], // I7M · vi7 · IV7M · ii7
    barsPerChord: 1,
    chain: (c, out) => tape(c, out, { cutoff: 2100, echo: 0.28, echoTime: 0.78, wobble: 0.0011 }),
    bed: (c, out) => noiseBed(c, out, [{ type: 'bandpass', freq: 2600, q: 0.4, gain: 0.0022 }]),
    step(api, i, chord) {
      const { c, out, t, tr, mem } = api;
      const b = i % 8;
      const notes = chord.slice(1);
      if (b === 0) {
        notes.forEach((d, k) => soft(c, out, t + k * 0.07 + Math.random() * 0.015, scaleNote(tr, d, -1), 0.05, api.barSec * 1.15, (k - 1.5) * 0.2));
        bass(c, out, t, scaleNote(tr, chord[0], -2), 0.055, api.barSec * 0.8);
      }
      if (b === 4 && Math.random() < 0.55) notes.slice(2).forEach((d, k) => soft(c, out, t + k * 0.09, scaleNote(tr, d, -1), 0.026, api.barSec * 0.6, 0.2 - k * 0.4));
      // melodia: frases de 2 compassos, com 2 de silêncio
      if (i % 32 < 16 && [1, 3, 4, 6].includes(b) && Math.random() < 0.5) {
        const penta = [0, 1, 2, 4, 5, 7, 8, 9];
        mem.m = Math.max(0, Math.min(penta.length - 1, (mem.m ?? 3) + pick([-1, -1, 1, 1, 2, -2])));
        soft(c, out, t, scaleNote(tr, penta[mem.m], 0), 0.032, 2.2, Math.random() * 0.5 - 0.25);
      }
      vinyl(api, 0.35);
    }
  },
  // Lo-fi hip hop: acordes de jazz com nona, batida arrastada (swing) e baixo redondo
  lofihiphop: {
    bpm: 76,
    chords: [[1, 3, 5, 7, 9], [4, 3, 5, 6, 8], [0, 2, 4, 6, 8], [5, 0, 2, 4, 6]], // ii9 · V9 · I9 · vi9
    barsPerChord: 1,
    swing: 0.24,
    chain: (c, out) => tape(c, out, { cutoff: 3200, echo: 0.12, echoTime: 0.4, wobble: 0.0016 }),
    bed: (c, out) => noiseBed(c, out, [{ type: 'bandpass', freq: 3200, q: 0.4, gain: 0.0022 }]),
    step(api, i, chord) {
      const { c, out, t, tr, nb, mem } = api;
      const b = i % 8;
      const bar = Math.floor(i / 8) % 8;
      const late = 0.014; // a caixa e os acordes caem um tiquinho atrasados
      const notes = chord.slice(1);
      const keys = (gain, dur, at = t) => notes.forEach((d, k) => epiano(c, out, at + late + k * 0.012, scaleNote(tr, d, 0), gain, dur, (k - 1.5) * 0.18));
      if (b === 0) keys(0.034, api.barSec * 0.75);
      if (b === 5 && Math.random() < 0.7) keys(0.02, 0.45);
      const low = chord[0] > 3 ? -2 : -1;
      if (b === 0) bass(c, out, t, scaleNote(tr, chord[0], low), 0.1, api.barSec * 0.35);
      if (b === 3) bass(c, out, t, scaleNote(tr, chord[0], low), 0.07, api.barSec * 0.12);
      if (b === 5) bass(c, out, t, scaleNote(tr, chord[0] + 4, low), 0.075, api.barSec * 0.22);
      // bateria; no último compasso de 8 ela respira
      if (bar !== 7) {
        if (b === 0 || b === 5) kick(c, out, t, 0.12);
        if (b === 3 && bar % 2) kick(c, out, t, 0.07);
        if (b === 2 || b === 6) {
          noiseHit(c, out, nb, t + late, { type: 'bandpass', freq: 1500, q: 0.7, gain: 0.06, d: 0.14 });
          voice(c, out, { t: t + late, midi: 55, type: 'triangle', gain: 0.03, a: 0.002, d: 0.08 });
        }
        noiseHit(c, out, nb, t, { freq: 6500, gain: (b % 2 ? 0.01 : 0.018) * (0.7 + Math.random() * 0.5), d: b === 7 ? 0.11 : 0.035 });
      }
      if (bar % 4 >= 2 && b !== 0 && Math.random() < 0.38) {
        const line = [4, 5, 7, 8, 9, 11, 12];
        mem.m = Math.max(0, Math.min(line.length - 1, (mem.m ?? 3) + pick([-1, 1, -2, 1])));
        soft(c, out, t + late, scaleNote(tr, line[mem.m], 0), 0.034, 0.9, 0.3);
      }
      vinyl(api, 0.45);
    }
  },
  // Chuva na cabana: noite de chuva leve vista de dentro, com grilos e lareira. Sem notas.
  cabin: {
    bpm: 120,
    level: 1.7, // de propósito bem abaixo das outras: chuva leve, de fundo
    chords: [[0]],
    barsPerChord: 1,
    bed: (c, out) =>
      noiseBed(c, out, [
        { type: 'bandpass', freq: 1300, q: 0.4, gain: 0.0075, lfo: 0.07, depth: 0.002 }, // chuva lá fora
        { type: 'lowpass', freq: 380, q: 0.5, gain: 0.014, lfo: 0.045, depth: 0.004 }, // telhado
        { type: 'lowpass', freq: 110, q: 0.6, gain: 0.035, lfo: 0.23, depth: 0.01 } // fogo
      ]),
    step(api) {
      const { c, out, t, barSec, nb, mem } = api;
      const stepSec = barSec / 8;
      // pingos na madeira do telhado
      for (let k = 0; k < 3; k += 1) {
        if (Math.random() < 0.6) noiseHit(c, out, nb, t + Math.random() * stepSec, { type: 'bandpass', freq: 700 + Math.random() * 2200, q: 5, gain: 0.003 + Math.random() * 0.009, d: 0.02 + Math.random() * 0.03 });
      }
      // goteira, de vez em quando
      if (Math.random() < 0.06) voice(c, out, { t, midi: 76 + Math.random() * 10, gain: 0.007, a: 0.002, d: 0.09, pan: Math.random() * 1.4 - 0.7 });
      // lenha estalando: às vezes um estalo, às vezes vários juntos
      if (Math.random() < 0.1) {
        const n = Math.random() < 0.3 ? 5 : 1;
        for (let k = 0; k < n; k += 1) noiseHit(c, out, nb, t + k * 0.05 * (0.4 + Math.random()), { type: 'bandpass', freq: 900 + Math.random() * 1800, q: 1.2, gain: 0.008 + Math.random() * 0.02, d: 0.008 + Math.random() * 0.02 });
      }
      // noite: dois grilos que cantam e descansam, um de cada lado, bem baixinho
      [[4100, -0.6], [4650, 0.65]].forEach(([hz, pan], k) => {
        const at = `grilo${k}`;
        if (mem[at] === undefined) mem[at] = t + k * 2.3;
        if (t < mem[at]) return;
        mem[at] = t + (Math.random() < 0.22 ? 5 + Math.random() * 7 : 0.9 + Math.random() * 0.5);
        const midi = 69 + 12 * Math.log2(hz / 440);
        for (let n = 0; n < 3; n += 1) voice(c, out, { t: t + n * 0.055, midi, gain: 0.0032, a: 0.012, d: 0.03, pan });
      });
      // coruja longe, a cada 35 a 80 segundos
      if (!mem.owl) mem.owl = t + 12 + Math.random() * 15;
      if (t >= mem.owl) {
        mem.owl = t + 35 + Math.random() * 45;
        [[0, 0.22], [0.5, 0.16], [0.75, 0.5]].forEach(([at, d]) => voice(c, out, { t: t + at, midi: 62, gain: 0.006, a: 0.06, d, pan: 0.5 }));
      }
      // trovão bem longe, a cada 40 a 100 segundos
      if (!mem.thunder) mem.thunder = t + 15 + Math.random() * 25;
      if (t >= mem.thunder) {
        mem.thunder = t + 40 + Math.random() * 60;
        thunder(c, out, t);
      }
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
  const fx = song.chain ? song.chain(c, bus) : { input: bus, running: [] };
  const running = [...fx.running, ...(song.bed ? song.bed(c, fx.input) : [])];
  const mem = {}; // o que a música lembra entre um passo e outro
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
        song.step({ c, out: fx.input, mem, t: next + swing, tr, nb: noiseBuffer, barSec }, i, chord);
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
      running.forEach((n) => n.stop(t + fade + 0.2));
      setTimeout(() => bus.disconnect(), (fade + 0.3) * 1000);
    }
  };
}
