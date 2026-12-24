/**
 * Afişin baskın rengini bulur. Sonuç OKLCH ton (h) ve doygunluk (c) değeridir;
 * açıklığı CSS belirler, böylece üzerindeki yazı her filmde okunur kalır.
 */

const linear = (v) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export const toOklch = (r8, g8, b8) => {
  const r = linear(r8);
  const g = linear(g8);
  const b = linear(b8);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const hue = (Math.atan2(B, A) * 180) / Math.PI;
  return { l: L, c: Math.hypot(A, B), h: hue < 0 ? hue + 360 : hue };
};

const BINS = 18;
const MAX_CHROMA = 0.115;

export const dominantColor = (pixels) => {
  const bins = Array.from({ length: BINS }, () => ({ weight: 0, c: 0, x: 0, y: 0 }));
  let total = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const { l, c, h } = toOklch(pixels[i], pixels[i + 1], pixels[i + 2]);
    total += 1;
    if (l < 0.18 || l > 0.95 || c < 0.035) continue;
    const bin = bins[Math.floor(h / (360 / BINS)) % BINS];
    const weight = c * (1 - Math.abs(l - 0.55));
    const angle = (h * Math.PI) / 180;
    bin.weight += weight;
    bin.c += c * weight;
    bin.x += Math.cos(angle) * weight;
    bin.y += Math.sin(angle) * weight;
  }
  const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
  // Siyah beyaz afişler gri kalır.
  if (!total || best.weight / total < 0.0015) return { h: 0, c: 0 };
  const hue = (Math.atan2(best.y, best.x) * 180) / Math.PI;
  return {
    h: Math.round(hue < 0 ? hue + 360 : hue),
    c: Number(Math.min(best.c / best.weight, MAX_CHROMA).toFixed(3)),
  };
};
