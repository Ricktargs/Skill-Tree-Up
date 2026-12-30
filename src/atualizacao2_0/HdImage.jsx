// =========================================================
// PIXEL ART SEMPRE NÍTIDA (personagens e itens na mão)
// Com um número inteiro de pixels da tela para cada pixel do desenho (o Santuário acerta o
// tamanho para isso, veja crispScale.js), ele sai perfeito. Quando não dá, alguns pixels sumiriam
// ou engordariam: aí ele é ampliado um número inteiro de vezes e só um pouco reduzido, com suavidade.
// =========================================================
import React, { useContext, useEffect, useState } from 'react';
import { Unit } from './crispScale.js';

const loaded = new Map(); // desenho → imagem
const made = new Map(); // desenho|vezes → endereço ampliado
const load = (href) => {
  if (!loaded.has(href)) {
    const img = new Image();
    img.src = href;
    loaded.set(href, img.decode().then(() => img));
  }
  return loaded.get(href);
};
const enlarge = (href, k) => {
  const key = `${href}|${k}`;
  if (!made.has(key))
    made.set(key, load(href).then(async (img) => {
      const c = new OffscreenCanvas(img.naturalWidth * k, img.naturalHeight * k);
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, c.width, c.height);
      const url = URL.createObjectURL(await c.convertToBlob());
      await load(url); // já decodificada: troca sem piscar
      return url;
    }));
  return made.get(key);
};

/** Um <image> de SVG, com `width` na grade do personagem. */
export default function HdImage({ href, ...rest }) {
  const unit = useContext(Unit);
  const [big, setBig] = useState(null); // { href, unit, url }
  useEffect(() => {
    if (!href || !unit || typeof OffscreenCanvas === 'undefined') return undefined;
    let alive = true;
    load(href)
      .then((img) => {
        const times = (rest.width * unit) / img.naturalWidth;
        const even = Math.round(times) >= 1 && Math.abs(times - Math.round(times)) < 0.02;
        return even ? null : enlarge(href, Math.min(12, Math.ceil(times)));
      })
      .then((url) => alive && setBig(url && { href, url }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [href, unit, rest.width]);
  const url = big && big.href === href ? big.url : null;
  return <image href={url || href} {...rest} style={{ imageRendering: url ? 'auto' : 'pixelated' }} />;
}
