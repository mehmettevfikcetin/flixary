import { formatNumber, formatRating } from './format';
import { episodesWatched, minutesWatched } from './stats';
import { imageUrl } from './tmdb';

const WIDTH = 1080;
const HEIGHT = 1920;
const M = 80;
const DISPLAY = '"Sofia Sans Extra Condensed Variable", sans-serif';
const TEXT = '"Sofia Sans Variable", sans-serif';

/** Bir yılın özeti. Yalnızca o yıl bitirilen yapımlar sayılır. */
export const yearSummary = (entries, year) => {
  const finished = entries.filter((e) => e.status === 'completed' && e.endDate?.startsWith(String(year)));
  const best = [...finished].sort((a, b) =>
    (b.userRating ?? 0) - (a.userRating ?? 0) || Number(!!b.favorite) - Number(!!a.favorite) || (b.rating ?? 0) - (a.rating ?? 0));
  return {
    year,
    count: finished.length,
    movies: finished.filter((e) => e.mediaType === 'movie').length,
    series: finished.filter((e) => e.mediaType === 'tv').length,
    episodes: finished.reduce((n, e) => n + episodesWatched(e), 0),
    hours: Math.round(finished.reduce((n, e) => n + minutesWatched(e), 0) / 60),
    best: best.filter((e) => e.poster).slice(0, 5),
  };
};

const loadImage = (src) => new Promise((resolve) => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = src;
});

const fitText = (ctx, text, width) => {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
};

/** Paylaşılabilir 1080×1920 görsel üretir. */
export const drawYearCard = async (summary, { name, color }) => {
  await Promise.all([document.fonts.load(`800 100px ${DISPLAY}`), document.fonts.load(`500 40px ${TEXT}`)]);
  const posters = await Promise.all(summary.best.map((e) => loadImage(`${imageUrl(e.poster, 'w500')}?cors`)));

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = `oklch(.36 ${color.c} ${color.h})`;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Üstte ve altta film şeridi delikleri
  ctx.fillStyle = `oklch(.24 ${color.c * 0.8} ${color.h})`;
  for (const y of [36, HEIGHT - 76]) {
    for (let x = -20; x < WIDTH; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 14, y);
      ctx.lineTo(x + 50, y);
      ctx.lineTo(x + 36, y + 40);
      ctx.lineTo(x, y + 40);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `500 44px ${TEXT}`;
  ctx.fillText(fitText(ctx, `${name}, ${summary.year}`, WIDTH - 2 * M), M, 190);
  ctx.font = `800 470px ${DISPLAY}`;
  ctx.fillText(formatNumber(summary.count), M - 14, 560);
  ctx.font = `800 96px ${DISPLAY}`;
  ctx.fillText('yapım bitirdi', M, 665);
  ctx.font = `500 44px ${TEXT}`;
  const parts = [
    summary.movies && `${summary.movies} film`,
    summary.series && `${summary.series} dizi`,
    summary.hours && `yaklaşık ${formatNumber(summary.hours)} saat`,
  ].filter(Boolean);
  ctx.fillText(parts.join(', '), M, 735);

  // En beğenilen büyük; yanındaki iki sıra onunla aynı yükseklikte biter.
  const top = 830;
  const gap = 20;
  const smallW = (WIDTH - 2 * M - (8 / 3) * gap) / 4;
  const bigW = 2 * smallW + (2 / 3) * gap;
  const place = (image, x, y, w) => {
    const h = w * 1.5;
    if (image) ctx.drawImage(image, x, y, w, h);
    else { ctx.fillStyle = 'rgb(0 0 0 / .3)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#fff'; }
  };
  if (posters.length) place(posters[0], M, top, bigW);
  posters.slice(1).forEach((image, i) => {
    place(image, M + bigW + gap + (i % 2) * (smallW + gap), top + Math.floor(i / 2) * (smallW * 1.5 + gap), smallW);
  });

  const [first] = summary.best;
  if (first) {
    ctx.font = `800 84px ${DISPLAY}`;
    ctx.fillText(fitText(ctx, first.title, WIDTH - 2 * M), M, top + bigW * 1.5 + 120);
    ctx.font = `500 38px ${TEXT}`;
    ctx.fillText(first.userRating ? `Yılın favorisi, ${formatRating(first.userRating)} puan` : 'Yılın öne çıkanı', M, top + bigW * 1.5 + 180);
  }
  ctx.font = `800 60px ${DISPLAY}`;
  ctx.textAlign = 'right';
  ctx.fillText('Flixary', WIDTH - M, HEIGHT - 110);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Görsel üretilemedi'))), 'image/png');
  });
};
