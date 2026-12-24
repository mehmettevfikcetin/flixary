import { toDate } from './format';
import { statusLabel } from './statuses';

const cell = (value) => {
  let text = String(value ?? '');
  // Tablo programlarının metni formül olarak çalıştırmasını önler.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (entries, noteFor) => {
  const head = ['Ad', 'Tür', 'Durum', 'Puan', 'İzlenen bölüm', 'Toplam bölüm', 'Başlangıç', 'Bitiş', 'Favori', 'Not', 'TMDB no'];
  const rows = entries.map((e) => [
    e.title, e.mediaType === 'tv' ? 'Dizi' : 'Film', statusLabel(e.status), e.userRating || '',
    e.mediaType === 'tv' ? e.progress ?? 0 : '', e.episodeCount ?? '', e.startDate ?? '', e.endDate ?? '',
    e.favorite ? 'Evet' : '', noteFor(e), e.tmdbId,
  ]);
  return [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
};

const plain = (value) => {
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') {
    const date = typeof value.toDate === 'function' || value instanceof Date ? toDate(value) : null;
    if (date) return date.toISOString();
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  }
  return value;
};

export const toJson = (entries, lists, noteFor) => JSON.stringify({
  watchlist: entries.map((e) => ({ ...plain(e), notes: noteFor(e) })),
  customLists: lists.map(plain),
}, null, 2);

export const download = (name, text, type) => {
  const url = URL.createObjectURL(new Blob([type.startsWith('text/csv') ? '\ufeff' : '', text], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
