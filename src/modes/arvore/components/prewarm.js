// Com o programa parado nas Habilidades ou nos Neurônios, adianta em segundo plano
// o que o Santuário precisa para abrir na hora (chamado no ModeRoot.jsx).
import { HERO_CLASSES } from "../../../atualizacao2_0/HeroModels.js";
import { IS_TOUCH } from "../../../shared/touch.js";
import { loadGarden, placeLevel } from "../lib/garden.js";
import { getSanctuaryPrefs, seasonOf } from "./Sanctuary.jsx";
import { hasPixelIcon } from "./pixelIcons.jsx";
import { warmIcons, warmOutside, warmPlaces, warmTrees } from "./sceneWarm.js";

const PLACE_KEY = "pw-last-place"; // o mesmo do PixelSanctuary.jsx
const HANDS = ["pick", "pick:1", "pick:2", "pick:3", "pick:4", "pick:5", "axe", "can", "can:1", "can:2", "can:3", "rod", "rodLine", "scythe", "ore:ametista"];

const savedPlace = () => {
  try {
    return JSON.parse(localStorage.getItem(PLACE_KEY)).where || "out";
  } catch {
    return "out";
  }
};

export async function prewarmSanctuary() {
  if (IS_TOUCH) return;
  const prefs = getSanctuaryPrefs();
  const kind = ["campo", "ilha", "praia"].includes(prefs.scene) ? prefs.scene : "campo";
  const season = seasonOf(prefs.season);
  await warmOutside(kind, season);
  await warmTrees(kind, season);
  // parou na horta, na vila…: é lá que ele abre
  const g = loadGarden();
  const where = savedPlace();
  if (where !== "out" && where !== "in")
    await warmPlaces({ kind, season, farm: placeLevel(g, "farm"), mine: placeLevel(g, "mine"), woods: placeLevel(g, "woods"), cauldron: g.cauldron, forge: g.forge }, () => true, where);
  await warmIcons([...HANDS, ...HERO_CLASSES.map((c) => `weapon:${c.id}`), ...g.inv.filter(Boolean).map((s) => s.id)].filter(hasPixelIcon));
}
