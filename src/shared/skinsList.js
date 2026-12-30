// Todas as imagens do Santuário que dá para trocar em public/skins.
// O exportador confere esta lista e o teste garante que "_originais" tem todas.
import { VENDOR } from '../modes/arvore/components/villageWorld.js';
import { PICKED, ALL_TREES, PALMS, palmFile, treeFile } from '../modes/arvore/components/trees.js';
import { SCENE_IDS } from '../modes/arvore/components/pixelWorld.js';
import { FISH_KINDS } from '../modes/arvore/components/fishKinds.js';
import { BICHO_IDS, groupOf } from '../modes/arvore/lib/bichos.js';
import { CLOUD_KINDS, cloudFile } from '../modes/arvore/components/clouds.js';
import { JABU_FAR } from '../modes/arvore/components/jabuFly.js';
import { WINDOW_PIECES, windowSkin } from '../modes/arvore/components/windowArt.js';
import { WOODS, FRUIT_IDS, FRUIT_OF, CROP_IDS, WEED_IDS, FISH_IDS, CRAFT_IDS } from '../modes/arvore/lib/garden.js';
import { BOMB_ID, POTION_IDS, POTION_ITEMS, potionPlain } from '../modes/arvore/lib/potions.js';
import { ANIMAL_SKINS, CLASS_ITEM_FILE, CLASS_SKIN, OTHER_SKIN, EXTRA_SCENES, HAND_SKIN, LAYER_SKIN, MONEY_SKIN, SPRITES, STAGE_FILE, bigSkinPath, cropSkinPath, itemSkinPath, levelScene, npcSkinPath, sceneSkinPath } from './skins.js';

const scenes = SCENE_IDS.flatMap((k) => Object.keys(LAYER_SKIN).map((l) => sceneSkinPath(k, l)));

const PLANT_IDS = [...CROP_IDS, ...WEED_IDS];
export function sanctuarySkins() {
  const stages = STAGE_FILE.map((_, i) => i);
  return [
    ...[...Object.values(CLASS_SKIN), ...Object.values(OTHER_SKIN)].map((n) => `personagens/${n}.png`),
    npcSkinPath(VENDOR.id),
    // a praia não tem o fundo de perto
    ...scenes.filter((p) => p !== 'cenario/praia-fundo-perto.png'),
    'cenario/casa.png',
    ...Object.values(EXTRA_SCENES),
    ...[EXTRA_SCENES.horta, EXTRA_SCENES.hortaPraia, EXTRA_SCENES.hortaIlha].flatMap((p) => [levelScene(p, 2), levelScene(p, 3)]),
    'cenario/mata.png',
    'cenario/mata-praia.png',
    'cenario/mata-ilha.png',
    ...Object.values(SPRITES),
    ...Array.from({ length: CLOUD_KINDS }, (_, k) => [cloudFile(k, false), cloudFile(k, true)]).flat(),
    ...PLANT_IDS.flatMap((id) => stages.flatMap((s) => [cropSkinPath(id, s), bigSkinPath(id, s)])),
    ...ALL_TREES.flatMap((t) => [-1, 0, 1, 2, 3, ...(FRUIT_OF[t] ? [PICKED] : [])].map((s) => treeFile(t, s))),
    ...Object.keys(FRUIT_OF).map((t) => `plantas/frutas-${t}.png`),
    ...Array.from({ length: PALMS }, (_, k) => [palmFile(k, 'bare'), palmFile(k, 'fruit')]).flat(),
    'plantas/frutas-ipe-roxo-grande.png',
    ...Array.from({ length: FISH_KINDS }, (_, i) => ANIMAL_SKINS.fish(i + 1)),
    ...groupOf('sapo').flatMap((id) => ['sit', 'jump', 'croak'].map((pose) => ANIMAL_SKINS.frog(id, pose))),
    ...Object.values(ANIMAL_SKINS).filter((v) => typeof v === 'string'),
    JABU_FAR,
    ...PLANT_IDS.flatMap((id) => [itemSkinPath(`crop:${id}`), itemSkinPath(`big:${id}`)]),
    ...CROP_IDS.map((id) => itemSkinPath(`seed:${id}`)),
    ...FISH_IDS.map((id) => itemSkinPath(`fish:${id}`)),
    ...BICHO_IDS.map((id) => itemSkinPath(`bicho:${id}`)),
    ...[...POTION_ITEMS, ...POTION_IDS.map(potionPlain)].map((id) => itemSkinPath(id)),
    ...[BOMB_ID, ...CRAFT_IDS.map((id) => `craft:${id}`)].map((id) => itemSkinPath(id)),
    ...Object.keys(CLASS_ITEM_FILE).map((c) => itemSkinPath('weapon', c)),
    ...['soil:humus', 'soil:esterco', 'soil:cesto', 'soil:cesto-cheio', 'star', 'decor:pote', 'decor:jardineira', 'can', 'rod', 'ring', 'scythe', ...Object.keys(WOODS).map((id) => `wood:${id}`), ...FRUIT_IDS].map((id) => itemSkinPath(id)),
    'itens/vara-de-macas.png',
    ...Object.values(HAND_SKIN),
    ...Object.values(MONEY_SKIN),
    ...WINDOW_PIECES.flatMap((id) => [windowSkin(id, false), windowSkin(id, true)])
  ];
}
