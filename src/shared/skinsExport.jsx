// =========================================================
// EXPORTAR OS ORIGINAIS PARA public/skins/_originais
// Só existe no "npm run dev". No console do app:  __orbeExportSkins()
// Gera os desenhos atuais do código (PNG/SVG) para servir de base:
// personagens, moradores, cenários, plantas, animais, itens e ícones.
// =========================================================
import { renderToStaticMarkup } from 'react-dom/server';
import { GRID, pixelsFromHero } from '../atualizacao2_0/Hero2D.js';
import { DEFAULT_HERO, RACES, getLook, isOther, normalizeHero } from '../atualizacao2_0/HeroModels.js';
import { fishSprite } from '../modes/arvore/components/lake.js';
import { FISH_KINDS } from '../modes/arvore/components/fishKinds.js';
import { frogSprite } from '../modes/arvore/components/waterSprites.js';
import { BICHO_IDS, groupOf } from '../modes/arvore/lib/bichos.js';
import { groveSprite, FLOOR1, drawMoon, drawPendulum, drawRoomWindow, drawTallWindow, drawSun, buildFar, buildMid, buildWorld, drawLily, SCENE_IDS } from '../modes/arvore/components/pixelWorld.js';
import { buildPreview, previewFile } from '../modes/arvore/components/scenePreview.js';
import { VENDOR, buildShop, buildShopFront } from '../modes/arvore/components/villageWorld.js';
import { PLANET_R, buildCanopy, craterPlanet, ringPlanet } from '../modes/arvore/components/canopyWorld.js';
import { canopyTile } from '../modes/arvore/components/clearing.js';
import { bigCropSprite, buildFarm, drawCrop, drawSignBoard, drawWet } from '../modes/arvore/components/farmWorld.js';
import { POT_SIZE, drawPotArt } from '../modes/arvore/components/pots.js';
import { WORM_H, WORM_W, drawWorm } from '../modes/arvore/components/worms.js';
import { POLE_LEN, drawBerry, drawBloom, drawBasketIcon, drawStickIcon } from '../modes/arvore/components/appleTree.js';
import { CROPS, WOODS, FRUIT_IDS, FRUIT_OF, CROP_IDS, WEED_IDS, FISH_IDS, CRAFT_IDS } from '../modes/arvore/lib/garden.js';
import { BOMB_ID, POTION_IDS, POTION_ITEMS, potionPlain } from '../modes/arvore/lib/potions.js';
import { SCENE_H, SCENE_W, drawRaceScene, raceSceneFile } from '../atualizacao2_0/heroScenes.js';
import { POST_FOOT, lampPost } from '../modes/arvore/components/lamps.js';
import { CLOUD_KINDS, cloudArt, cloudFile, cloudSize } from '../modes/arvore/components/clouds.js';
import { JABU_FAR } from '../modes/arvore/components/jabuFly.js';
import { PICKED, ALL_TREES, PALMS, palmFile, palmSprite, treeFile, treeSpriteFor } from '../modes/arvore/components/trees.js';
import { SEED_PX, drawSeedPacket } from '../modes/arvore/components/seedIcons.js';
import { drawHandTool, handToolSize } from '../modes/arvore/components/heldItems.jsx';
import { buildInterior } from '../modes/arvore/components/houseInterior.js';
import { drawItem, iconGrid } from '../modes/arvore/components/pixelIcons.jsx';
import { WINDOW_PIECES, drawWindowPiece, windowSkin } from '../modes/arvore/components/windowArt.js';
import { sanctuarySkins } from './skinsList.js';
import { APP_ICON_NAMES, appIconBody } from './AppIcon.jsx';
import { sceneTile } from '../modes/arvore/components/clearingScenes.js';
import { landScene, ANIMAL_SKINS, CLASS_ITEM_FILE, CLASS_SKIN, OTHER_SKIN, EXTRA_SCENES, HAND_SKIN, ICON_SKIN, LAYER_SKIN, MONEY_SKIN, SEASON_IDS, SPRITES, STAGE_FILE, bigSkinPath, cropSkinPath, seasonPath, itemSkinPath, levelScene, npcSkinPath, setSkinBypass } from './skins.js';

// o Windows às vezes segura o arquivo por um instante: tenta de novo
const write = async (path, payload, tries = 4) => {
  const r = await fetch('/__orbe-skins/write', { method: 'POST', body: JSON.stringify({ path, ...payload }) });
  if (r.ok) return;
  if (tries <= 1) throw new Error(`${path}: ${await r.text()}`);
  await new Promise((ok) => setTimeout(ok, 300));
  await write(path, payload, tries - 1);
};
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g };
};

// a folhagem da mata pode vir pronta do segundo plano, numa tela sem toDataURL: copia antes
const png = (scene) => {
  if (scene.toDataURL) return scene.toDataURL('image/png');
  const { c, g } = canvas(scene.width, scene.height);
  g.drawImage(scene, 0, 0);
  return c.toDataURL('image/png');
};

const ICON_STYLE =
  '.app-ic-wash{fill:#38bdf8;opacity:.32;stroke:#38bdf8;stroke-width:.5;stroke-opacity:.55}.app-ic-ink{fill:#e5e7eb}.app-ic-back{opacity:.55}.app-ic-sand{fill:#38bdf8}.app-ic-ray{fill:none;stroke:#e5e7eb;stroke-width:1.8;stroke-linecap:round}';

// personagem 50 × 57, fundo transparente
function heroPng(hero, cls) {
  const px = pixelsFromHero(cls, getLook(normalizeHero(hero), cls));
  const { c, g } = canvas(GRID.c1 - GRID.c0 + 1, GRID.r1 - GRID.r0 + 1);
  Object.entries(px).forEach(([k, col]) => {
    const [x, y] = k.split(',').map(Number);
    g.fillStyle = col;
    g.fillRect(x - GRID.c0, y - GRID.r0, 1, 1);
  });
  return png(c);
}
// ícone do item como ele é hoje, com cada quadradinho valendo 2 pixels
function itemPng(id) {
  const { c, g } = canvas(iconGrid(id).size * 2, iconGrid(id).size * 2);
  drawItem(g, id, 2);
  return png(c);
}
/** Coloca as skins das sementes e da muda na pasta de skins (valendo no jogo). */
export async function writeSeedSkins() {
  const done = [];
  for (const id of CROP_IDS) {
    const sp = canvas(SEED_PX, SEED_PX);
    drawSeedPacket(sp.g, id);
    await write(itemSkinPath(`seed:${id}`), { data: png(sp.c) });
    done.push(itemSkinPath(`seed:${id}`));
  }
  return done;
}

export async function exportOriginalSkins() {
  const done = [];
  const put = async (path, payload) => {
    await write(`_originais/${path}`, payload);
    done.push(path);
  };
  const draw = (path, w, h, fn) => {
    const { c, g } = canvas(w, h);
    fn(g);
    return put(path, { data: png(c) });
  };
  // o verão é a imagem padrão; as outras estações só quando o desenho muda
  const putSeasons = async (path, build) => {
    const base = png(build('verao'));
    await put(path, { data: base });
    for (const s of SEASON_IDS) {
      if (s === 'verao') continue;
      const data = png(build(s));
      if (data !== base) await put(seasonPath(path, s), { data });
    }
  };
  setSkinBypass(true);
  try {
    // ----- personagens principais -----
    const hero = normalizeHero(DEFAULT_HERO);
    for (const [cls, name] of Object.entries(CLASS_SKIN)) await put(`personagens/${name}.png`, { data: heroPng(hero, cls) });
    for (const [cls, name] of Object.entries(OTHER_SKIN)) await put(`personagens/${name}.png`, { data: heroPng({ cls, g: isOther(cls, 'f') ? 'f' : 'm' }, cls) });
    // ----- vendedor -----
    await put(npcSkinPath(VENDOR.id), { data: heroPng(VENDOR.hero, VENDOR.hero.cls) });

    // ----- miniaturas da janela Cenário (vão direto para o jogo) -----
    for (const kind of SCENE_IDS) for (const s of SEASON_IDS) await write(previewFile(kind, s), { data: png(buildPreview(kind, s)) });

    // ----- cenários (nas 4 estações) -----
    for (const kind of SCENE_IDS) {
      const layers = { world: (s) => buildWorld(kind, s).c, mid: (s) => buildMid(kind, s), far: (s) => buildFar(kind, s) };
      for (const [layer, build] of Object.entries(layers)) if (build('verao')) await putSeasons(`cenario/${kind}-${LAYER_SKIN[layer]}.png`, build);
    }
    await putSeasons('cenario/casa.png', (s) => buildInterior(s).c);
    await putSeasons(EXTRA_SCENES.loja, (s) => buildShop(s).c);
    await put(EXTRA_SCENES.balcao, { data: png(buildShopFront()) });
    await putSeasons(EXTRA_SCENES.copa, (s) => buildCanopy(s).c);
    for (const lv of [1, 2, 3]) {
      await putSeasons(levelScene(EXTRA_SCENES.horta, lv), (s) => buildFarm(s, lv));
      for (const k of ['praia', 'ilha']) await putSeasons(levelScene(landScene('horta', k), lv), (s) => buildFarm(s, lv, k));
    }
    await putSeasons('cenario/mata.png', canopyTile);
    for (const k of ['praia', 'ilha']) await put(`cenario/mata-${k}.png`, { data: png(sceneTile(k)) });
    await draw(SPRITES.levelSign, 32, 32, (g) => drawSignBoard(g, 0, 0));

    // ----- janelas (inventário, baú, lojas e placas) -----
    for (const id of WINDOW_PIECES) for (const night of [false, true]) await put(windowSkin(id, night), { data: png(drawWindowPiece(id, night)) });

    // ----- céu, efeitos e peças que se mexem -----
    await draw(SPRITES.sun, 35, 35, (g) => drawSun(g, 17, 17));
    await draw(SPRITES.moon, 27, 27, (g) => {
      drawMoon(g, 13, 13);
      // o recorte da lua fica transparente
      const d = g.getImageData(0, 0, 27, 27);
      for (let i = 0; i < d.data.length; i += 4) if (d.data[i] < 128) d.data[i + 3] = 0;
      g.putImageData(d, 0, 0);
    });
    for (const r of RACES) await draw(raceSceneFile(r.id), SCENE_W, SCENE_H, (g) => drawRaceScene(g, r.id));
    await draw(SPRITES.lampPost, 32, 58, (g) => lampPost(g, ...POST_FOOT, []));
    for (let k = 0; k < CLOUD_KINDS; k++) for (const night of [false, true]) await draw(cloudFile(k, night), ...cloudSize(k), (g) => g.drawImage(cloudArt(k, night), 0, 0));

    await draw(SPRITES.ringPlanet, 97, 53, (g) => ringPlanet(g, 48, 26, PLANET_R, false));
    await draw(SPRITES.craterPlanet, 49, 49, (g) => craterPlanet(g, 24, 24, PLANET_R, false));
    await draw(SPRITES.bobber, 3, 3, (g) => [['#ef4444', 0, 2], ['#ffffff', 2, 1]].forEach(([col, y, h]) => ((g.fillStyle = col), g.fillRect(0, y, 3, h))));
    await draw(SPRITES.poleStick, 2, POLE_LEN, drawStickIcon);
    await draw(SPRITES.wetSoil, 32, 32, (g) => drawWet(g, 0, 0));
    await draw(SPRITES.pot, ...POT_SIZE.pote, (g) => drawPotArt(g, 'pote'));
    await draw(SPRITES.planter, ...POT_SIZE.jardineira, (g) => drawPotArt(g, 'jardineira'));
    await draw(SPRITES.treeBloom, 7, 7, (g) => drawBloom(g, 3, 3));
    await draw(SPRITES.trunkBerry, 6, 6, (g) => drawBerry(g, 0, 0));
    await draw(SPRITES.worm, WORM_W, WORM_H, (g) => drawWorm(g, 0));
    await draw(SPRITES.wormCurl, WORM_W, WORM_H, (g) => drawWorm(g, 1));
    await draw(SPRITES.pendulum, 7, 30, (g) => {
      g.translate(-351, -(FLOOR1 - 44));
      drawPendulum(g, 0, 0);
    });
    for (const night of [false, true]) await draw(night ? SPRITES.windowNight : SPRITES.windowDay, 29, 29, (g) => drawRoomWindow(g, { x: 14, y: 14, r: 14 }, 0, night, 0));

    for (const night of [false, true]) await draw(night ? SPRITES.tallWindowNight : SPRITES.tallWindowDay, 13, 29, (g) => drawTallWindow(g, 6, 14, night, 0));

    // ----- plantas: cada uma nas 4 fases (32 × 32) -----
    const fracs = [0, 0.3, 0.7, 1];
    for (const id of [...CROP_IDS, ...WEED_IDS]) {
      for (let st = 0; st < STAGE_FILE.length; st++) {
        const { c, g } = canvas(32, 32);
        drawCrop(g, 0, 0, { crop: id, grown: fracs[st] * CROPS[id].grow, wetUntil: 0, last: 0 }, 0);
        await put(cropSkinPath(id, st), { data: png(c) });
        await put(bigSkinPath(id, st), { data: png(bigCropSprite(id, st)) });
      }
    }

    // ----- lago: peixes, sapos, rãs e vitórias-régias -----
    for (let i = 0; i < FISH_KINDS; i++) {
      const c = fishSprite(i + 1, false, 0);
      await put(`animais/peixe-${i + 1}.png`, { data: png(c) });
    }
    {
      for (const id of groupOf('sapo')) for (const pose of ['sit', 'jump', 'croak']) await put(ANIMAL_SKINS.frog(id, pose), { data: png(frogSprite(id, pose)) });
      const l = canvas(25, 7);
      drawLily(l.g, 12, 4, 12, false);
      await put('animais/vitoria-regia.png', { data: png(l.c) });
      const f = canvas(25, 11);
      drawLily(f.g, 12, 8, 12, true);
      await put('animais/vitoria-regia-flor.png', { data: png(f.c) });
    }

    // ----- itens (inventário, loja e barra) -----
    for (const id of [...CROP_IDS, ...WEED_IDS]) {
      await put(itemSkinPath(`crop:${id}`), { data: itemPng(`crop:${id}`) });
      await put(itemSkinPath(`big:${id}`), { data: itemPng(`big:${id}`) });
      if (!CROPS[id].weed) {
      const sp = canvas(SEED_PX, SEED_PX);
      drawSeedPacket(sp.g, id);
      await put(itemSkinPath(`seed:${id}`), { data: png(sp.c) });
    }
    }
    for (const cls of Object.keys(CLASS_ITEM_FILE)) await put(itemSkinPath('weapon', cls), { data: itemPng(`weapon:${cls}`) });
    for (const id of FISH_IDS) await put(itemSkinPath(`fish:${id}`), { data: itemPng(`fish:${id}`) });
    for (const id of BICHO_IDS) await put(itemSkinPath(`bicho:${id}`), { data: itemPng(`bicho:${id}`) });
    for (const id of ['soil:humus', 'soil:esterco', 'soil:cesto', 'soil:cesto-cheio', 'star', 'decor:pote', 'decor:jardineira']) await put(itemSkinPath(id), { data: itemPng(id) });
    await put(itemSkinPath('rod'), { data: itemPng('rod') });
    await put(itemSkinPath('ring'), { data: itemPng('ring') });
    await put(itemSkinPath('scythe'), { data: itemPng('scythe') });
    for (const id of [...POTION_ITEMS, ...POTION_IDS.map(potionPlain), BOMB_ID, ...CRAFT_IDS.map((id) => `craft:${id}`)]) await put(itemSkinPath(id), { data: itemPng(id) });
    for (const id of [...Object.keys(WOODS).map((w) => `wood:${w}`), ...FRUIT_IDS]) await put(itemSkinPath(id), { data: itemPng(id) });
    for (const type of ALL_TREES) {
      for (const st of [-1, 0, 1, 2, 3, ...(FRUIT_OF[type] ? [PICKED] : [])]) await putSeasons(treeFile(type, st), (s) => treeSpriteFor(type, st, s));
      if (FRUIT_OF[type]) await put(`plantas/frutas-${type}.png`, { data: png(groveSprite({ type })) });
    }
    for (let k = 0; k < PALMS; k++) {
      await putSeasons(palmFile(k, 'bare'), (s) => palmSprite(k, 'bare', s));
      await put(palmFile(k, 'fruit'), { data: png(palmSprite(k, 'fruit')) });
    }
    await put('plantas/frutas-ipe-roxo-grande.png', { data: png(groveSprite({ type: 'ipe-roxo', big: true })) });
    {
      // a cestinha da vara de colher (9 x 12)
      const b = canvas(9, 12);
      drawBasketIcon(b.g);
      await put('itens/vara-de-macas.png', { data: png(b.c) });
    }
    for (const id of Object.keys(HAND_SKIN)) await draw(HAND_SKIN[id], ...handToolSize(id), (g) => drawHandTool(g, id));
    for (const id of ['coin', 'ticket', 'diamond', 'coinBag']) await put(MONEY_SKIN[id], { data: itemPng(id) });
    for (const id of ['can']) await put(itemSkinPath(id), { data: itemPng(id) });

    // ----- ícones dos botões (SVG) -----
    for (const name of APP_ICON_NAMES) {
      const body = appIconBody(name);
      const markup = renderToStaticMarkup(
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96">
          <style>{ICON_STYLE}</style>
          {body}
        </svg>
      );
      await put(`icones/${ICON_SKIN[name] || name}.svg`, { text: markup });
    }
  } finally {
    setSkinBypass(false);
  }
  // o Jabu de longe já vem pronto na pasta (não é desenhado pelo código)
  const missing = sanctuarySkins().filter((p) => !done.includes(p) && p !== JABU_FAR);
  if (missing.length) throw new Error(`Faltou exportar: ${missing.join(', ')}`);
  return done;
}
