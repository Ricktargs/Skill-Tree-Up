// =========================================================
// CENÁRIO DE CADA RAÇA na tela de personagens (pixel art, 100 x 84)
// Uma imagem em public/skins/cenario/escolha-<raça>.png fica no lugar.
// =========================================================
import { hasSkin, skinUrl } from '../shared/skins.js';

export const SCENE_W = 100;
export const SCENE_H = 84;
export const SCENE_GROUND = 66; // onde o personagem pisa
const FILE = { human: 'humano', elf: 'elfo', miner: 'mineiro', fairy: 'fada' };
export const raceSceneFile = (race) => `cenario/escolha-${FILE[race]}.png`;

const R = (g, c, x, y, w = 1, h = 1) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
/** Céu em faixas, com a emenda quadriculada. */
const bands = (g, colors, to) => {
  const h = Math.ceil(to / colors.length);
  colors.forEach((c, i) => {
    R(g, c, 0, i * h, SCENE_W, h);
    if (i) for (let x = i % 2; x < SCENE_W; x += 2) R(g, c, x, i * h - 1);
  });
};
/** Disco sem serrilhado estranho (linhas inteiras). */
const disc = (g, c, cx, cy, r) => {
  for (let y = -r; y <= r; y++) {
    const w = Math.round(Math.sqrt(r * r - y * y));
    R(g, c, cx - w, cy + y, w * 2 + 1, 1);
  }
};
const hill = (g, c, light, f) => {
  for (let x = 0; x < SCENE_W; x++) {
    const y = Math.round(f(x));
    R(g, c, x, y, 1, SCENE_H - y);
    R(g, light, x, y, 1, 1);
  }
};
/** Chão: borda clara, tufos e terra com pedrinhas. */
const ground = (g, [top, mid, dirt, spot]) => {
  R(g, dirt, 0, SCENE_GROUND, SCENE_W, SCENE_H - SCENE_GROUND);
  R(g, mid, 0, SCENE_GROUND, SCENE_W, 5);
  R(g, top, 0, SCENE_GROUND, SCENE_W, 2);
  for (let x = 0; x < SCENE_W; x += 5) R(g, mid, x + ((x * 7) % 3), SCENE_GROUND + 5, 3, 1 + ((x * 3) % 2));
  for (let x = 3; x < SCENE_W; x += 13) R(g, spot, x, SCENE_GROUND + 9 + ((x * 5) % 6), 3, 2);
};
const flower = (g, x, y, c, stem = '#2f7d3a') => {
  R(g, stem, x, y - 3, 1, 3);
  R(g, c, x - 1, y - 5, 3, 1);
  R(g, c, x, y - 6, 1, 3);
  R(g, '#fff3b0', x, y - 5);
};
const mushroom = (g, x, y, w, h, cap, light, stem) => {
  R(g, stem, x - 1, y - h, 3, h);
  for (let i = 0; i < Math.ceil(w / 2); i++) {
    const half = Math.min(w, Math.round(Math.sqrt(i / (w / 2)) * w) + 1);
    R(g, cap, x - half, y - h - Math.ceil(w / 2) + i, half * 2 + 1, 1);
    R(g, light, x - half + 1, y - h - Math.ceil(w / 2) + i, Math.max(1, half >> 1), 1);
  }
};
const crystal = (g, x, y, h, dark, mid, light) => {
  for (let i = 0; i < h; i++) {
    const half = Math.min(2, i);
    R(g, mid, x - half, y - h + i, half * 2 + 1, 1);
    R(g, light, x - half, y - h + i, 1, 1);
    R(g, dark, x + half, y - h + i, 1, 1);
  }
};
const cloud = (g, x, y, c, shade) => {
  R(g, c, x + 4, y, 9, 2);
  R(g, c, x + 1, y + 2, 17, 2);
  R(g, shade, x, y + 4, 20, 1);
};

const DRAW = {
  // campo aberto com o castelo ao longe
  human(g) {
    bands(g, ['#4f9fe0', '#6fb4ea', '#93caf0', '#bfe2f4', '#e6f2ee'], 60);
    disc(g, '#ffe9a0', 83, 13, 6);
    disc(g, '#fff7d6', 83, 13, 4);
    cloud(g, 6, 9, '#ffffff', '#d5e8f5');
    cloud(g, 52, 21, '#ffffff', '#d5e8f5');
    hill(g, '#8fb6c9', '#a9cbd9', (x) => 46 - 7 * Math.sin(x / 13) - 3 * Math.sin(x / 5));
    [[10, 27, 6], [27, 27, 6], [16, 21, 11]].forEach(([x, y, w]) => {
      R(g, '#8d92ad', x, y, w, 30);
      R(g, '#a9aec6', x, y, 2, 30);
      for (let i = 0; i < w; i += 3) R(g, '#8d92ad', x + i, y - 2, 2, 2);
      R(g, '#4c4f6b', x + (w >> 1), y + 5, 2, 4);
    });
    R(g, '#5d6079', 21, 12, 1, 8);
    R(g, '#e0526a', 22, 12, 6, 3);
    hill(g, '#5fa85a', '#7cc06c', (x) => 54 + 4 * Math.sin(x / 17 + 1));
    [[90, 58], [80, 61], [4, 60]].forEach(([x, y]) => {
      R(g, '#6b4a32', x, y - 3, 2, 8);
      disc(g, '#2f7a45', x + 1, y - 8, 6);
      disc(g, '#46985a', x - 1, y - 10, 3);
    });
    ground(g, ['#8fd36a', '#58a548', '#8a5a3a', '#a97650']);
    [[7, '#f4849d'], [16, '#ffffff'], [84, '#ffd257'], [94, '#f4849d']].forEach(([x, c]) => flower(g, x, SCENE_GROUND, c));
  },
  // floresta antiga, com raios de luz
  elf(g) {
    bands(g, ['#123f3b', '#1a5449', '#246b57', '#34866a', '#58a883'], 66);
    [[8, 5], [30, 4], [58, 5], [80, 4]].forEach(([x, w]) => {
      R(g, '#1d5a4c', x, 0, w, 66);
      R(g, '#2b7460', x, 0, 1, 66);
    });
    for (let k = 0; k < 3; k++) for (let y = 0; y < 62; y++) if (y % 2) R(g, '#8fd1a0', 30 + k * 22 - (y >> 1), y, 5, 1);
    [[-4, 13], [89, 14]].forEach(([x, w]) => {
      R(g, '#4a3428', x, 0, w, 68);
      R(g, '#6d4e39', x + 1, 0, 3, 68);
      for (let y = 6; y < 64; y += 9) R(g, '#352419', x + 6, y, 2, 5);
      R(g, '#5fae52', x + 1, 38, w - 2, 2);
    });
    for (let x = -4; x < 104; x += 9) {
      const y = 3 + ((x * x) % 7);
      disc(g, '#1c5f3c', x, y, 8);
      disc(g, '#2f8a4e', x - 2, y - 2, 5);
      R(g, '#5fbf62', x - 4, y - 3, 3, 1);
    }
    [[22, 14, 9], [74, 12, 14]].forEach(([x, y, h]) => {
      R(g, '#2f8a4e', x, y, 1, h);
      R(g, '#ffe08a', x - 1, y + h, 3, 3);
      R(g, '#fffbe0', x, y + h + 1);
    });
    ground(g, ['#6cc46a', '#2f8a4e', '#4a3428', '#6d4e39']);
    [12, 17, 82, 87].forEach((x, i) => {
      for (let k = -3; k <= 3; k++) R(g, i % 2 ? '#3fa05a' : '#57b968', x + k, SCENE_GROUND - 7 + Math.abs(k) * 2 - (i % 2), 1, 3);
      R(g, '#2f8a4e', x, SCENE_GROUND - 5, 1, 5);
    });
    mushroom(g, 24, SCENE_GROUND, 3, 3, '#e8604f', '#ff9a80', '#f3e4cf');
    [[36, 30], [66, 40], [46, 20], [20, 46], [79, 34]].forEach(([x, y]) => R(g, '#f4ffb0', x, y, 1, 1));
  },
  // galeria da mina, com cristais e lampião
  miner(g) {
    bands(g, ['#241f33', '#2d2740', '#372f4c'], 66);
    for (let i = 0; i < 26; i++) {
      const [x, y] = [(i * 37) % 98, (i * 23) % 62];
      R(g, i % 2 ? '#433a5b' : '#1d192a', x, y, 5 + (i % 4), 2);
    }
    disc(g, '#4a3a4e', 50, 40, 25);
    disc(g, '#604551', 50, 40, 18);
    disc(g, '#7a5652', 50, 40, 11);
    for (let x = 0; x < SCENE_W; x += 8) {
      const h = 5 + ((x * 5) % 11);
      for (let i = 0; i < h; i++) R(g, '#171321', x + Math.round((i / h) * 4), 0, Math.max(1, 8 - Math.round((i / h) * 8)), i + 1);
    }
    [[9, 6], [85, 6]].forEach(([x, w]) => {
      R(g, '#6b4529', x, 14, w, 54);
      R(g, '#96653c', x, 14, 2, 54);
      R(g, '#472d1b', x + w - 1, 14, 1, 54);
    });
    R(g, '#6b4529', 5, 10, 90, 6);
    R(g, '#96653c', 5, 10, 90, 2);
    R(g, '#472d1b', 5, 15, 90, 1);
    R(g, '#c8ccd8', 13, 12, 1, 1);
    R(g, '#c8ccd8', 87, 12, 1, 1);
    R(g, '#141019', 50, 16, 1, 5);
    R(g, '#3a3340', 47, 21, 7, 2);
    R(g, '#ffd873', 48, 23, 5, 6);
    R(g, '#fff6cf', 50, 24, 1, 4);
    R(g, '#3a3340', 47, 29, 7, 1);
    ground(g, ['#8d849d', '#655c78', '#3b344a', '#554c66']);
    crystal(g, 21, SCENE_GROUND, 13, '#1f7fa8', '#3fb8dd', '#b6f1ff');
    crystal(g, 26, SCENE_GROUND, 8, '#1f7fa8', '#3fb8dd', '#b6f1ff');
    crystal(g, 77, SCENE_GROUND, 11, '#7a3fa8', '#b368e0', '#eec6ff');
    crystal(g, 73, SCENE_GROUND, 6, '#7a3fa8', '#b368e0', '#eec6ff');
    [[16, 34], [83, 42], [31, 50], [70, 26]].forEach(([x, y]) => {
      R(g, '#e0a63c', x, y, 2, 2);
      R(g, '#ffe39a', x, y);
    });
    R(g, '#a9b0c4', 0, SCENE_GROUND + 9, SCENE_W, 1);
    R(g, '#6e7489', 0, SCENE_GROUND + 10, SCENE_W, 1);
    for (let x = 2; x < SCENE_W; x += 9) R(g, '#6b4529', x, SCENE_GROUND + 11, 5, 2);
  },
  // jardim de cogumelos ao anoitecer
  fairy(g) {
    bands(g, ['#4a3a86', '#6a4a9e', '#9360b4', '#c67cc0', '#f0a3bd', '#ffd0bf'], 66);
    disc(g, '#ffe9f2', 76, 18, 10);
    disc(g, '#fff9fb', 74, 16, 7);
    R(g, '#f3cfe0', 80, 20, 3, 2);
    [[9, 8], [24, 15], [41, 6], [55, 13], [91, 5], [33, 25], [94, 32]].forEach(([x, y], i) => {
      R(g, '#fff3c9', x, y);
      if (i % 2) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => R(g, '#e3b7e6', x + a, y + b));
    });
    hill(g, '#8a5aa8', '#a873bf', (x) => 50 + 5 * Math.sin(x / 11));
    hill(g, '#5f5a9a', '#7a76b8', (x) => 58 + 3 * Math.sin(x / 9 + 2));
    mushroom(g, 14, SCENE_GROUND, 12, 24, '#e0568a', '#ff8fb4', '#fbe6ee');
    [[8, 38], [17, 37], [13, 40]].forEach(([x, y]) => R(g, '#fff3f7', x, y, 2, 2));
    mushroom(g, 88, SCENE_GROUND, 9, 14, '#7f5be0', '#a98bff', '#efe6ff');
    [[84, 49], [91, 50]].forEach(([x, y]) => R(g, '#efe6ff', x, y, 2, 1));
    mushroom(g, 28, SCENE_GROUND, 4, 5, '#7f5be0', '#a98bff', '#efe6ff');
    ground(g, ['#8fe0b0', '#3f9f86', '#4d3f7a', '#6a5a9c']);
    [[5, '#ffd257'], [34, '#ff9ac2'], [72, '#ffffff'], [79, '#ffd257'], [96, '#ff9ac2']].forEach(([x, c]) => flower(g, x, SCENE_GROUND, c, '#3f9f86'));
  }
};

export const drawRaceScene = (g, race) => (DRAW[race] || DRAW.human)(g);

const made = new Map();
/** Endereço da imagem do cenário da raça (a da pasta, se houver). */
export function raceScene(race) {
  const file = raceSceneFile(race);
  if (hasSkin(file)) return skinUrl(file);
  if (!made.has(race)) {
    const c = document.createElement('canvas');
    c.width = SCENE_W;
    c.height = SCENE_H;
    drawRaceScene(c.getContext('2d'), race);
    made.set(race, c.toDataURL());
  }
  return made.get(race);
}
