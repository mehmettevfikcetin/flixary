import { useEffect, useState } from 'react';
import { dominantColor } from './palette';
import { imageUrl } from './tmdb';

const known = new Map();
const NEUTRAL = { h: 0, c: 0 };

const read = (poster) => new Promise((resolve, reject) => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 36;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, 24, 36);
    resolve(dominantColor(context.getImageData(0, 0, 24, 36).data));
  };
  image.onerror = reject;
  // Aynı adres sayfada düz resim olarak önbelleğe girmişse rengi okunamaz.
  image.src = `${imageUrl(poster, 'w92')}?cors`;
});

/** Afiş rengini döndürür; hazır olana kadar null. */
export const useFilmColor = (poster) => {
  const [found, setFound] = useState({ poster: null, color: null });

  useEffect(() => {
    if (!poster || known.has(poster)) return undefined;
    let active = true;
    read(poster)
      .catch(() => NEUTRAL)
      .then((color) => {
        known.set(poster, color);
        if (active) setFound({ poster, color });
      });
    return () => { active = false; };
  }, [poster]);

  if (!poster) return NEUTRAL;
  return known.get(poster) ?? (found.poster === poster ? found.color : null);
};

export const filmStyle = (color) => (color ? { '--fh': color.h, '--fc': color.c } : undefined);
