// =========================================================
// Gera src/shared/nanquim.generated.css a partir do CSS das Habilidades.
// Cada regra com cor é repetida com o prefixo do tema Nanquim e as cores
// traduzidas (claro e noturno). O CSS original fica intacto (Gameficado).
//   npm run nanquim
// =========================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { mapValue, roleOf } from '../src/shared/nanquimColors.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [
  'src/index.css',
  'src/App.css',
  'src/SetMobileGrande.css',
  'src/SetMobilePequeno.css',
  'src/Responsive.css',
  ...fs
    .readdirSync(path.join(ROOT, 'src/atualizacao2_0'))
    .filter((f) => f.endsWith('.css'))
    .map((f) => `src/atualizacao2_0/${f}`)
];

// As cores saem como variáveis (--nq-*): uma só versão serve para todos os
// temas do Nanquim, no claro e no noturno
const PREFIX = "html[data-ui-theme='nanquim']";

// Variáveis CSS: o nome diz o papel da cor
const roleOfCustom = (prop) => {
  const p = prop.toLowerCase();
  if (/accent|glow|neon|highlight/.test(p)) return null; // cor do tema: fica
  if (/text|muted|ink|label|title/.test(p)) return 'text';
  if (/border|line|stroke/.test(p)) return 'line';
  if (/bg|background|modal|surface|panel|card|box|paper|wash/.test(p)) return 'bg';
  return null;
};

const prefixSelector = (sel, prefix) =>
  sel
    .split(',')
    .map((part) => {
      const s = part.trim();
      if (!s) return s;
      if (/^:root\b/.test(s)) return s.replace(/^:root/, prefix);
      if (/^html\b/.test(s)) return s.replace(/^html/, prefix);
      return `${prefix} ${s}`;
    })
    .join(', ');

const insideKeyframes = (node) => {
  let p = node.parent;
  while (p) {
    if (p.type === 'atrule' && /keyframes$/i.test(p.name)) return true;
    p = p.parent;
  }
  return false;
};

function convert(css, prefix) {
  const root = postcss.parse(css);
  const out = postcss.root();
  root.walkRules((rule) => {
    if (insideKeyframes(rule)) return;
    const decls = [];
    // fundo na cor de destaque: a letra branca vira a "letra sobre o destaque"
    // (no Padrão claro o destaque é preto — letra escura sumiria)
    // (só fundo CHEIO de destaque; um tom leve com color-mix continua com letra normal)
    const accentBg = rule.nodes.some((d) => d.type === 'decl' && /^background/i.test(d.prop) && /^\s*var\(--([\w-]*-)?accent\b[^()]*(\([^()]*\))?[^()]*\)\s*$/.test(d.value));
    const WHITE = /^\s*(#fff|#ffffff|white|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\))\s*$/i;
    const ACCENT_VAR = /var\(--([\w-]*-)?accent\b/;
    rule.each((node) => {
      if (node.type !== 'decl') return;
      // fundo/borda de destaque: repete na regra traduzida (senão a tradução
      // do fundo da regra "base", que tem mais força, apaga o destaque)
      if (/^(background|border)/i.test(node.prop) && ACCENT_VAR.test(node.value) && !/#|rgba?\(|hsla?\(|\b(white|black)\b/i.test(node.value)) {
        decls.push(postcss.decl({ prop: node.prop, value: node.value, important: node.important }));
        return;
      }
      const role = node.prop.startsWith('--') ? roleOfCustom(node.prop) : roleOf(node.prop);
      if (!role) return;
      if (accentBg && node.prop.toLowerCase() === 'color' && (WHITE.test(node.value) || /on-accent/.test(node.value))) {
        decls.push(postcss.decl({ prop: node.prop, value: 'var(--theme-on-accent, var(--g-on-accent, #fff))', important: node.important }));
        return;
      }
      const value = mapValue(node.value, role);
      if (value !== node.value) decls.push(postcss.decl({ prop: node.prop, value, important: node.important }));
    });
    if (decls.length === 0) return;
    const clone = postcss.rule({ selector: prefixSelector(rule.selector, prefix) });
    decls.forEach((d) => clone.append(d));
    // Mantém os @media em volta
    let target = clone;
    let parent = rule.parent;
    while (parent && parent.type === 'atrule') {
      const wrap = postcss.atRule({ name: parent.name, params: parent.params });
      wrap.append(target);
      target = wrap;
      parent = parent.parent;
    }
    out.append(target);
  });
  return out.toString();
}

let result = '/* GERADO por scripts/build-nanquim.mjs — não editar à mão (npm run nanquim) */\n';
for (const file of FILES) {
  const css = fs.readFileSync(path.join(ROOT, file), 'utf8');
  result += `\n/* ===== ${file} ===== */\n${convert(css, PREFIX)}\n`;
}
const target = path.join(ROOT, 'src/shared/nanquim.generated.css');
fs.writeFileSync(target, result);

// ---------------------------------------------------------
// MODO CLARO dos temas e ESTILO PADRÃO: as mesmas traduções de cor,
// sem a cara do Nanquim (fonte, papel, aquarela). As variáveis
// --nq-* recebem tons claros tirados do tema escolhido (App.jsx).
// ---------------------------------------------------------
// Vale no modo claro (qualquer estilo) e no estilo Padrão (claro e noturno):
// as cores do app viram variáveis --nq-* (papel, tinta, linha…)
const LIGHT_PREFIX = ":is(html[data-ui-light='true'], html[data-ui-style='padrao'])";
const LIGHT_FILES = [
  ...FILES,
  'src/mobile.css',
  'src/modes/ModeSwitcher.css',
  'src/shared/modeThemes.css',
  'src/shared/lobbyPolish.css',
  'src/shared/Dialog.css',
  'src/shared/Onboarding.css',
  'src/shared/SkillLink.css',
  'src/shared/UpdatePopup.css',
  'src/shared/spell/DictionaryWindow.css',
  'src/modes/neuronios/neuronios.css',
  'src/modes/neuronios/notesPanel.css',
  'src/modes/neuronios/BalloonLayer.css'
].filter((f) => fs.existsSync(path.join(ROOT, f)) && !f.endsWith('PixelEditor.css'));
let light = '/* GERADO por scripts/build-nanquim.mjs — modo claro dos temas (npm run nanquim) */\n';
for (const file of LIGHT_FILES) {
  const css = fs.readFileSync(path.join(ROOT, file), 'utf8');
  light += `\n/* ===== ${file} ===== */\n${convert(css, LIGHT_PREFIX)}\n`;
}
const lightTarget = path.join(ROOT, 'src/shared/light.generated.css');
fs.writeFileSync(lightTarget, light);

// ---------------------------------------------------------
// ESTILO PADRÃO: sem os brilhos coloridos do visual de jogo.
// Cada sombra/brilho com cor de destaque ("0 0 18px var(--theme-accent)")
// sai; as sombras normais (que dão profundidade) ficam.
// ---------------------------------------------------------
const PADRAO_PREFIX = "html[data-ui-style='padrao']";
const PADRAO_FILES = [
  ...LIGHT_FILES,
  'src/modes/arvore/App.css',
  'src/modes/neuronios/kanban.css'
].filter((f, i, arr) => fs.existsSync(path.join(ROOT, f)) && arr.indexOf(f) === i);

// separa as camadas de uma sombra pelas vírgulas de fora dos parênteses
const splitTop = (v) => {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of v) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
};
const COLORED = /var\(--(theme-accent|g-accent|skill-accent|hm-accent|accent|nr-c|plus-color|category-line-color)|color-mix|#(?!0{3,6}\b)[0-9a-f]{3,8}\b|rgba?\(\s*(?!0\s*,\s*0\s*,\s*0)/i;
// brilho = deslocamento 0 0 + desfoque, com cor (não preta)
// tira os drop-shadow(0 0 Npx cor) de um filter (lê os parênteses aninhados)
const stripGlowDropShadows = (value) => {
  let out = '';
  let i = 0;
  while (i < value.length) {
    const at = value.indexOf('drop-shadow(', i);
    if (at < 0) {
      out += value.slice(i);
      break;
    }
    out += value.slice(i, at);
    let depth = 0;
    let j = at + 'drop-shadow'.length;
    for (; j < value.length; j += 1) {
      if (value[j] === '(') depth += 1;
      if (value[j] === ')') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const fn = value.slice(at, j + 1);
    if (!(/^drop-shadow\(\s*0(px)?\s+0(px)?\s+[1-9]/.test(fn) && COLORED.test(fn))) out += fn;
    i = j + 1;
  }
  return out.replace(/\s{2,}/g, ' ').trim();
};
const isGlow = (layer) => /^(inset\s+)?0(px)?\s+0(px)?\s+[1-9][\d.]*px/.test(layer) && COLORED.test(layer);

function convertGlow(css, prefix) {
  const root = postcss.parse(css);
  const out = postcss.root();
  root.walkRules((rule) => {
    if (insideKeyframes(rule)) return;
    const decls = [];
    rule.each((node) => {
      if (node.type !== 'decl') return;
      const prop = node.prop.toLowerCase();
      if (prop === 'text-shadow' || prop === 'box-shadow') {
        const layers = splitTop(node.value);
        const kept = layers.filter((l) => !isGlow(l));
        if (kept.length !== layers.length) decls.push(postcss.decl({ prop: node.prop, value: kept.length ? kept.join(', ') : 'none', important: node.important }));
      } else if (prop === 'filter' || prop === '-webkit-filter') {
        if (/drop-shadow\(\s*0(px)?\s+0(px)?\s+[1-9]/.test(node.value) && COLORED.test(node.value)) {
          const next = stripGlowDropShadows(node.value);
          decls.push(postcss.decl({ prop: node.prop, value: next || 'none', important: node.important }));
        }
      }
    });
    if (!decls.length) return;
    const clone = postcss.rule({ selector: prefixSelector(rule.selector, prefix) });
    decls.forEach((d) => clone.append(d));
    let target = clone;
    let parent = rule.parent;
    while (parent && parent.type === 'atrule') {
      const wrap = postcss.atRule({ name: parent.name, params: parent.params });
      wrap.append(target);
      target = wrap;
      parent = parent.parent;
    }
    out.append(target);
  });
  return out.toString();
}
let padrao = '/* GERADO por scripts/build-nanquim.mjs — estilo Padrão sem brilhos coloridos (npm run nanquim) */\n';
for (const file of PADRAO_FILES) {
  const css = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const conv = convertGlow(css, PADRAO_PREFIX);
  if (conv.trim()) padrao += `\n/* ===== ${file} ===== */\n${conv}\n`;
}
const padraoTarget = path.join(ROOT, 'src/shared/padrao.generated.css');
fs.writeFileSync(padraoTarget, padrao);
console.log(`ok: ${path.relative(ROOT, padraoTarget)} (${Math.round(padrao.length / 1024)} KB)`);
console.log(`ok: ${path.relative(ROOT, lightTarget)} (${Math.round(light.length / 1024)} KB)`);
console.log(`ok: ${path.relative(ROOT, target)} (${Math.round(result.length / 1024)} KB)`);
