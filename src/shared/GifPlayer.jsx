// =========================================================
// 🎞️ GIF COM VELOCIDADE
// Velocidade 1×: o <img> comum (o navegador anima sozinho).
// Outra velocidade: lê o GIF quadro a quadro (ImageDecoder do navegador)
// e desenha num <canvas> no ritmo escolhido. 0 = parado no 1º quadro.
// Sem ImageDecoder (navegador antigo): fica o <img> normal.
// =========================================================
import React, { useEffect, useRef, useState } from 'react';

export const isAnimatedSrc = (src) => /^data:image\/(gif|webp)/i.test(String(src || ''));
export const canChangeSpeed = () => typeof window !== 'undefined' && 'ImageDecoder' in window;

async function openDecoder(src) {
  const type = (String(src).match(/^data:([^;,]+)/) || [])[1] || 'image/gif';
  const data = await (await fetch(src)).arrayBuffer();
  // eslint-disable-next-line no-undef
  const dec = new ImageDecoder({ data, type });
  await dec.tracks.ready;
  await dec.completed.catch(() => {});
  return dec;
}

export default function GifPlayer({ src, speed = 1, className, alt = '' }) {
  const canvasRef = useRef(null);
  const [fallback, setFallback] = useState(false);
  const custom = speed !== 1 && canChangeSpeed() && !fallback && isAnimatedSrc(src);

  useEffect(() => {
    if (!custom) return undefined;
    let alive = true;
    let timer = null;
    let dec = null;
    let i = 0;
    const draw = async () => {
      if (!alive || !dec) return;
      const track = dec.tracks.selectedTrack;
      const count = (track && track.frameCount) || 1;
      try {
        const { image } = await dec.decode({ frameIndex: i % count });
        const c = canvasRef.current;
        if (!alive || !c) return image.close();
        if (c.width !== image.displayWidth || c.height !== image.displayHeight) {
          c.width = image.displayWidth;
          c.height = image.displayHeight;
        }
        const g = c.getContext('2d');
        g.clearRect(0, 0, c.width, c.height);
        g.drawImage(image, 0, 0);
        const ms = Math.max(20, (image.duration || 100000) / 1000); // duração do quadro (µs → ms)
        image.close();
        if (speed <= 0 || count < 2) return; // parado
        i += 1;
        timer = setTimeout(draw, Math.max(16, ms / speed));
      } catch {
        if (alive) setFallback(true);
      }
    };
    openDecoder(src)
      .then((d) => {
        dec = d;
        if (alive) draw();
        else d.close();
      })
      .catch(() => alive && setFallback(true));
    return () => {
      alive = false;
      clearTimeout(timer);
      try {
        if (dec) dec.close();
      } catch {
        /* já fechado */
      }
    };
  }, [src, speed, custom]);

  if (!custom) return <img className={className} src={src} alt={alt} draggable={false} />;
  return <canvas ref={canvasRef} className={className} aria-label={alt} />;
}
