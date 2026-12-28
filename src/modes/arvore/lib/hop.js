/* =========================================================
   PULO NA MATA: o mesmo pulo da horta e da madeireira.
   Sobe e desce no lugar (z = altura do chão), andando ou parado.
   Fada: segura Espaço para decolar e cada toque bate as asas.
   Poção de flutuação: segurando Espaço, quase não desce.
========================================================= */
const JUMP = 175;
const GRAVITY = 720;
const BUFFER = 0.12;
const HOLD = 0.5; // segurar para a fada decolar
export const newHop = () => ({ z: 0, vz: 0, buffer: 0, held: false, charge: 0, wait: false, wings: 0 });
export const pressHop = (h) => {
  h.buffer = BUFFER;
  h.held = true;
};
/** Um instante; devolve o som que toca agora (ou nada). `perks` = as skills · `fairy` = é fada? */
export function stepHop(h, dt, perks, fairy = false) {
  let sound = null;
  const ground = h.z <= 0;
  if (fairy) {
    if (ground) h.wings = 0;
    if (!h.held) h.wait = false;
    h.charge = ground && h.held && !h.wait ? h.charge + dt / HOLD : 0;
    if (h.charge >= 1) {
      Object.assign(h, { wings: perks.wings + 1, charge: 0, wait: true, buffer: BUFFER });
      sound = "spell";
    }
    if (h.wings && h.buffer > 0) {
      h.wings--;
      h.vz = Math.min(130, Math.max(0, h.vz) + 110) * perks.leap;
      h.z = Math.max(h.z, 0.01);
      sound = sound || "leaves";
      h.buffer = 0;
    }
  }
  h.buffer -= dt;
  if (!fairy && h.buffer > 0 && ground) {
    h.buffer = 0;
    h.vz = JUMP * perks.jump;
    h.z = 0.01;
    sound = "jump";
  }
  if (h.z <= 0) return sound;
  h.vz = fairy ? Math.max(-58, h.vz - 270 * dt) : h.vz - GRAVITY * dt;
  if (perks.float && h.held) h.vz = Math.max(-13, h.vz);
  h.z = Math.min(90, h.z + h.vz * dt);
  if (h.z <= 0) h.z = h.vz = 0;
  return sound;
}
