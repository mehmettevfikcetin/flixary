import { useEffect } from 'react';

export const usePageTitle = (title) => {
  useEffect(() => {
    document.title = title ? `${title} | Flixary` : 'Flixary, film ve dizi günlüğün';
  }, [title]);
};

/** Sayfanın üst alanını ve menüyü filmin rengine boyar. */
export const useFlood = (color) => {
  const h = color?.h;
  const c = color?.c;
  useEffect(() => {
    if (h === undefined) return undefined;
    const root = document.documentElement;
    root.style.setProperty('--fh', h);
    root.style.setProperty('--fc', c);
    root.dataset.flood = 'on';
    return () => { delete root.dataset.flood; };
  }, [h, c]);
};

export const share = async ({ title, url }, onCopied) => {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title, url }); } catch { /* paylaşım penceresi kapatıldı */ }
    return;
  }
  await navigator.clipboard.writeText(url);
  onCopied();
};
