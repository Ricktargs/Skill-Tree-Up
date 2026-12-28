// =========================================================
// EXPORTAR OS ORIGINAIS PARA public/skins/_originais
// Só existe no "npm run dev". No console do app:  __orbeExportSkins()
// Gera os desenhos atuais do código (PNG/SVG) para servir de base:
// personagens, moradores, cenários, plantas, animais, itens e ícones.
// =========================================================
import { renderToStaticMarkup } from 'react-dom/server';
import { GRID, pixelsFromHero } from '../atualizacao2_0/Hero2D.js';
import { DEFAULT_HERO, getLook, isOther, normalizeHero } from '../atualizacao2_0/HeroModels.js';
import { fishSprite } from '../modes/arvore/components/lake.js';
import { FISH_KINDS } from '../modes/arvore/components/fishKinds.js';
import { frogSprite } from '../modes/arvore/components/waterSprites.js';
import { BICHO_IDS, groupOf } from '../modes/arvore/lib/bichos.js';
import { BRIDGE_SIZE, drawBridgeArt } from '../modes/arvore/components/lakeBridge.js';
import { LAKES, drawStarShot, groveSprite, FLOOR1, drawCloud, drawMoon, drawPendulum, drawRoomWindow, drawTallWindow, drawSun, buildFar, buildMid, buildWorld, drawLily, SCENE_IDS } from '../modes/arvore/components/pixelWorld.js';
import { buildPreview, previewFile } from '../modes/arvore/components/scenePreview.js';
import { buildVillage } from '../modes/arvore/components/giantVillage.js';
import { buildAlchemy, buildAlchemyFront } from '../modes/arvore/components/alchemyHouse.js';
import { ALCHEMIST, MINER, NPCS, RUBI, LEATHER, VENDOR, buildTannery, buildTanneryFront, buildMage, buildShop, buildShopFront } from '../modes/arvore/components/villageWorld.js';
import { PLANET_R, buildCanopy, craterPlanet, ringPlanet } from '../modes/arvore/components/canopyWorld.js';
import { canopyTile } from '../modes/arvore/components/clearing.js';
import { bigCropSprite, buildFarm, drawCrop, drawSignBoard, drawWet } from '../modes/arvore/components/farmWorld.js';
import { POT_SIZE, drawPotArt } from '../modes/arvore/components/pots.js';
import { WORM_H, WORM_W, drawWorm } from '../modes/arvore/components/worms.js';
import { POLE_LEN, drawBloom, drawBasketIcon, drawStickIcon } from '../modes/arvore/components/appleTree.js';
import { buildMine, buildWoods } from '../modes/arvore/components/zonesWorld.js';
import { CROPS, WOODS, FRUIT_IDS, FRUIT_OF, CROP_IDS, WEED_IDS, FISH_IDS, ORB_IDS, ORE_IDS, ORE_ITEMS, ESSENCE_IDS, RAW_IDS, PACKS, PREP_IDS, DYE_IDS, CRAFT_IDS } from '../modes/arvore/lib/garden.js';
import { BOMB_ID, POTION_IDS, POTION_ITEMS, potionPlain } from '../modes/arvore/lib/potions.js';
import { PICKED, ALL_TREES, treeFile, drawFlame, ORE_VARIANTS, oreSprite, treeSpriteFor } from '../modes/arvore/components/zonesWorld.js';
import { SEED_PX, drawSeedPacket } from '../modes/arvore/components/seedIcons.js';
import { drawHandTool, handToolSize } from '../modes/arvore/components/heldItems.jsx';
import { buildInterior } from '../modes/arvore/components/houseInterior.js';
import { buildCellar, buildCellarDark } from '../modes/arvore/components/cellar.js';
import { drawItem, iconGrid } from '../modes/arvore/components/pixelIcons.jsx';
import { WINDOW_PIECES, drawWindowPiece, windowSkin } from '../modes/arvore/components/windowArt.js';
import { sanctuarySkins } from './skinsList.js';
import { MOB_KINDS, TOTEM_SKIN, mobSheet, mobSkin, totemArt } from '../modes/arvore/components/huntMobs.js';
import { jabuSheet } from '../modes/arvore/components/jabuArt.js';
import { JABU, jabuSkin } from '../modes/arvore/components/jabuFrames.js';
import { APP_ICON_NAMES, appIconBody } from './AppIcon.jsx';
import { sceneTile } from '../modes/arvore/components/clearingScenes.js';
import { landScene, ANIMAL_SKINS, CLASS_ITEM_FILE, CLASS_SKIN, OTHER_SKIN, EXTRA_SCENES, HAND_SKIN, ICON_SKIN, LAYER_SKIN, MONEY_SKIN, PICK_FILE, SEASON_IDS, SPRITES, STAGE_FILE, bigSkinPath, cropSkinPath, seasonPath, itemSkinPath, oreSkinPath, levelScene, npcSkinPath, setSkinBypass } from './skins.js';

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
    // ----- moradores da vila e vendedor -----
    for (const n of [...NPCS, VENDOR, LEATHER, MINER, RUBI, ALCHEMIST]) await put(npcSkinPath(n.id), { data: heroPng(n.hero, n.hero.cls) });

    // ----- caçada na mata -----
    for (const kind of MOB_KINDS) await put(mobSkin(kind), { data: png(mobSheet(kind)) });
    await put(TOTEM_SKIN, { data: png(totemArt().c) });
    // o Jabu: a jabuticabeira e a jardineira da sela são as do jogo
    {
      const { c: planter, g } = canvas(...POT_SIZE.jardineira);
      drawPotArt(g, 'jardineira');
      const art = { planter, tree: treeSpriteFor('jabuticabeira', 3, 'verao') };
      for (const id of Object.keys(JABU)) {
        const { c, info } = await jabuSheet(id, art);
        const { seat, ...size } = JABU[id];
        // mudou o desenho? o jabuFrames.js precisa das medidas novas
        if (Object.entries(size).some(([k, v]) => info[k] !== v) || String(seat) !== String(info.seat)) throw new Error(`jabuFrames.js: ${id} mudou para ${JSON.stringify(info)}`);
        await put(jabuSkin(id), { data: png(c) });
      }
    }

    // ----- miniaturas da janela Cenário (vão direto para o jogo) -----
    for (const kind of SCENE_IDS) for (const s of SEASON_IDS) await write(previewFile(kind, s), { data: png(buildPreview(kind, s)) });

    // ----- cenários (nas 4 estações) -----
    for (const kind of SCENE_IDS) {
      const layers = { world: (s) => buildWorld(kind, s).c, mid: (s) => buildMid(kind, s), far: (s) => buildFar(kind, s) };
      for (const [layer, build] of Object.entries(layers)) if (build('verao')) await putSeasons(`cenario/${kind}-${LAYER_SKIN[layer]}.png`, build);
    }
    await putSeasons('cenario/casa.png', (s) => buildInterior(s).c);
    await put(EXTRA_SCENES.porao, { data: png(buildCellar().c) });
    await put(EXTRA_SCENES.poraoEscuro, { data: png(buildCellarDark()) });
    await putSeasons(EXTRA_SCENES.vila, (s) => buildVillage(s).c);
    await putSeasons(EXTRA_SCENES.vilaIlha, (s) => buildVillage(s, true).c);
    await putSeasons(EXTRA_SCENES.loja, (s) => buildShop(s).c);
    await put(EXTRA_SCENES.balcao, { data: png(buildShopFront()) });
    await putSeasons(EXTRA_SCENES.torre, (s) => buildMage(s).c);
    await putSeasons(EXTRA_SCENES.alquimista, (s) => buildAlchemy(s).c);
    await put(EXTRA_SCENES.alquimistaBalcao, { data: png(buildAlchemyFront()) });
    await putSeasons(EXTRA_SCENES.couraria, (s) => buildTannery(s).c);
    await put(EXTRA_SCENES.courariaBalcao, { data: png(buildTanneryFront()) });
    await putSeasons(EXTRA_SCENES.copa, (s) => buildCanopy(s).c);
    for (const lv of [1, 2, 3]) {
      await putSeasons(levelScene(EXTRA_SCENES.horta, lv), (s) => buildFarm(s, lv));
      await put(levelScene(EXTRA_SCENES.mina, lv), { data: png(buildMine(lv).c) });
      await putSeasons(levelScene(EXTRA_SCENES.madeireira, lv), (s) => buildWoods(s, lv).c);
      for (const k of ['praia', 'ilha']) {
        await putSeasons(levelScene(landScene('horta', k), lv), (s) => buildFarm(s, lv, k));
        await putSeasons(levelScene(landScene('madeireira', k), lv), (s) => buildWoods(s, lv, k).c);
      }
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
    await draw(SPRITES.cloud, 53, 31, (g) => drawCloud(g, 12, 15, 1, false));
    await draw(SPRITES.cloudNight, 53, 31, (g) => drawCloud(g, 12, 15, 1, true));
    await draw(SPRITES.ringPlanet, 97, 53, (g) => ringPlanet(g, 48, 26, PLANET_R, false));
    await draw(SPRITES.craterPlanet, 49, 49, (g) => craterPlanet(g, 24, 24, PLANET_R, false));
    await draw(SPRITES.flame, 5, 9, (g) => drawFlame(g, 2, 10));
    await draw(SPRITES.arrow, 10, 3, (g) => {
      for (let k = 0; k < 10; k++) {
        g.fillStyle = k >= 8 ? '#e2e8f0' : k <= 1 ? '#ef4444' : '#8b5a2b';
        g.fillRect(k, 1, 1, 1);
      }
    });
    await draw(SPRITES.spell, 5, 5, (g) => [['rgba(168, 85, 247, 0.55)', 0, 5], ['#e9d5ff', 1, 3], ['#ffffff', 2, 1]].forEach(([col, p, s]) => ((g.fillStyle = col), g.fillRect(p, p, s, s))));
    await draw(SPRITES.starShot, 7, 7, (g) => drawStarShot(g, 3, 3));
    await draw(SPRITES.leafShot, 2, 1, (g) => ['#4ade80', '#16a34a'].forEach((col, x) => ((g.fillStyle = col), g.fillRect(x, 0, 1, 1))));
    await draw(SPRITES.bobber, 3, 3, (g) => [['#ef4444', 0, 2], ['#ffffff', 2, 1]].forEach(([col, y, h]) => ((g.fillStyle = col), g.fillRect(0, y, 3, h))));
    await draw(SPRITES.poleStick, 2, POLE_LEN, drawStickIcon);
    await draw(SPRITES.wetSoil, 32, 32, (g) => drawWet(g, 0, 0));
    for (const [k, L] of [['', LAKES.campo], ['Small', LAKES.ilha]]) {
      await draw(SPRITES[`bridge${k}`], ...BRIDGE_SIZE(L), (g) => drawBridgeArt(g, L, 'back'));
      await draw(SPRITES[`bridgeFront${k}`], ...BRIDGE_SIZE(L), (g) => drawBridgeArt(g, L, 'front'));
    }
    await draw(SPRITES.pot, ...POT_SIZE.pote, (g) => drawPotArt(g, 'pote'));
    await draw(SPRITES.planter, ...POT_SIZE.jardineira, (g) => drawPotArt(g, 'jardineira'));
    await draw(SPRITES.treeBloom, 7, 7, (g) => drawBloom(g, 3, 3));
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
    for (const id of ['soil:humus', 'soil:esterco', 'soil:cesto', 'soil:cesto-cheio', 'jabu:apito-de-nuvem', 'star', 'decor:pote', 'decor:jardineira']) await put(itemSkinPath(id), { data: itemPng(id) });
    await put(itemSkinPath('rod'), { data: itemPng('rod') });
    await put(itemSkinPath('ring'), { data: itemPng('ring') });
    for (const id of ['pick', ...Object.keys(PICK_FILE)]) await put(itemSkinPath(id), { data: itemPng(id) });
    await put(itemSkinPath('axe'), { data: itemPng('axe') });
    await put(itemSkinPath('scythe'), { data: itemPng('scythe') });
    for (const id of RAW_IDS) await put(itemSkinPath(`melt:${id}`), { data: itemPng(`melt:${id}`) });
    for (const id of ESSENCE_IDS) await put(itemSkinPath(`essence:${id}`), { data: itemPng(`essence:${id}`) });
    for (const id of [...POTION_ITEMS, ...POTION_IDS.map(potionPlain), 'cauldron', 'forge', 'hammer', 'bookPotions', BOMB_ID, ...PREP_IDS.map((id) => `prep:${id}`), ...DYE_IDS.map((id) => `dye:${id}`), ...CRAFT_IDS.map((id) => `craft:${id}`), ...PACKS.map((_, i) => `pack:${i}`)]) await put(itemSkinPath(id), { data: itemPng(id) });
    for (const id of ORE_ITEMS) await put(itemSkinPath(id), { data: itemPng(id) });
    for (const id of ORE_IDS) {
      for (let v = 0; v < ORE_VARIANTS; v++) await put(oreSkinPath(id, v), { data: png(oreSprite(id, v)) });
    }
    for (const id of [...Object.keys(WOODS).map((w) => `wood:${w}`), ...FRUIT_IDS]) await put(itemSkinPath(id), { data: itemPng(id) });
    for (const type of ALL_TREES) {
      for (const st of [-1, 0, 1, 2, 3, ...(FRUIT_OF[type] ? [PICKED] : [])]) await putSeasons(treeFile(type, st), (s) => treeSpriteFor(type, st, s));
      if (FRUIT_OF[type]) await put(`plantas/frutas-${type}.png`, { data: png(groveSprite({ type })) });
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
    for (const id of ORB_IDS) await put(itemSkinPath(`orb:${id}`), { data: itemPng(`orb:${id}`) });
    for (const id of ['can', 'can:1', 'can:2', 'can:3']) await put(itemSkinPath(id), { data: itemPng(id) });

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
  const missing = sanctuarySkins().filter((p) => !done.includes(p));
  if (missing.length) throw new Error(`Faltou exportar: ${missing.join(', ')}`);
  return done;
}
