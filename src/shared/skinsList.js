// Todas as imagens do Santuário que dá para trocar em public/skins.
// O exportador confere esta lista e o teste garante que "_originais" tem todas.
import { NPCS, SMITH, VENDOR } from '../modes/arvore/components/villageWorld.js';
import { TREE_TYPES } from '../modes/arvore/components/zonesWorld.js';
import { FISH_COLORS, SCENE_IDS } from '../modes/arvore/components/pixelWorld.js';
import { WINDOW_PIECES, windowSkin } from '../modes/arvore/components/windowArt.js';
import { CROP_IDS, FISH_IDS, ORB_IDS, ORE_IDS } from '../modes/arvore/lib/garden.js';
import { ANIMAL_SKINS, CLASS_ITEM_FILE, CLASS_SKIN, EXTRA_SCENES, HAND_SKIN, LAYER_SKIN, MONEY_SKIN, SPRITES, STAGE_FILE, bigSkinPath, cropSkinPath, itemSkinPath, levelScene, npcSkinPath, oreSkinPath, sceneSkinPath } from './skins.js';

const scenes = SCENE_IDS.flatMap((k) => Object.keys(LAYER_SKIN).map((l) => sceneSkinPath(k, l)));

export function sanctuarySkins() {
  const stages = STAGE_FILE.map((_, i) => i);
  return [
    ...Object.values(CLASS_SKIN).map((n) => `personagens/${n}.png`),
    ...[...NPCS, VENDOR, SMITH].map((n) => npcSkinPath(n.id)),
    // a praia não tem o fundo de perto
    ...scenes.filter((p) => p !== 'cenario/praia-fundo-perto.png'),
    'cenario/casa.png',
    ...Object.values(EXTRA_SCENES),
    ...[EXTRA_SCENES.horta, EXTRA_SCENES.mina, EXTRA_SCENES.madeireira].flatMap((p) => [levelScene(p, 2), levelScene(p, 3)]),
    'cenario/mata.png',
    ...Object.values(SPRITES),
    ...CROP_IDS.flatMap((id) => stages.flatMap((s) => [cropSkinPath(id, s), bigSkinPath(id, s)])),
    ...TREE_TYPES.flatMap((t) => ['toco', 0, 1, 2, 3].map((s) => `plantas/arvore-${t}-${s}.png`)),
    ...FISH_COLORS.map((_, i) => ANIMAL_SKINS.fish(i + 1)),
    ...Object.values(ANIMAL_SKINS).filter((v) => typeof v === 'string'),
    ...ORE_IDS.flatMap((id) => [0, 1, 2, 3].map((v) => oreSkinPath(id, v))),
    ...CROP_IDS.flatMap((id) => [itemSkinPath(`crop:${id}`), itemSkinPath(`big:${id}`), itemSkinPath(`seed:${id}`)]),
    ...FISH_IDS.map((id) => itemSkinPath(`fish:${id}`)),
    ...ORE_IDS.map((id) => itemSkinPath(`ore:${id}`)),
    ...ORB_IDS.map((id) => itemSkinPath(`orb:${id}`)),
    ...Object.keys(CLASS_ITEM_FILE).map((c) => itemSkinPath('weapon', c)),
    ...['can', 'rod', 'ring', 'pick', 'axe', 'wood:madeira', 'wood:muda', 'food:maca'].map((id) => itemSkinPath(id)),
    'itens/vara-de-macas.png',
    ...Object.values(HAND_SKIN),
    ...Object.values(MONEY_SKIN),
    ...WINDOW_PIECES.flatMap((id) => [windowSkin(id, false), windowSkin(id, true)])
  ];
}
