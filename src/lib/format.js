const LOCALE = 'tr-TR';

export const yearOf = (date) => (date ? String(date).slice(0, 4) : '');

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoDate(new Date());

/** 'YYYY-AA-GG' metnini yerel gün olarak okur (UTC kayması olmaz). */
export const parseDay = (iso) => {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};

/** Firestore Timestamp, Date, ISO metni veya boş değeri Date'e çevirir. */
export const toDate = (value) => {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDay = (iso, options = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  parseDay(iso)?.toLocaleDateString(LOCALE, options) ?? '';

export const formatNumber = (n) => Number(n).toLocaleString(LOCALE);

export const formatScore = (n) =>
  n ? Number(n).toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '';

/** Kullanıcının verdiği puan: 8 ya da 8,5 */
export const formatRating = (n) =>
  n ? Number(n).toLocaleString(LOCALE, { maximumFractionDigits: 1 }) : '';

export const formatRuntime = (minutes) => {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} sa`, m && `${m} dk`].filter(Boolean).join(' ');
};

export const formatWatchTime = (minutes) => {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) return hours ? `${days} gün ${hours} saat` : `${days} gün`;
  if (hours) return `${hours} saat`;
  return `${Math.round(minutes)} dakika`;
};

export const daysUntil = (iso, from = new Date()) => {
  const day = parseDay(iso);
  if (!day) return null;
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((day - start) / 86400000);
};

export const relativeDay = (iso, from) => {
  const diff = daysUntil(iso, from);
  if (diff === null) return '';
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Yarın';
  if (diff === -1) return 'Dün';
  if (diff > 1 && diff < 7) return `${diff} gün sonra`;
  const thisYear = yearOf(iso) === String((from ?? new Date()).getFullYear());
  return formatDay(iso, { day: 'numeric', month: 'long', ...(thisYear ? {} : { year: 'numeric' }) });
};

export const foldText = (text) => (text ?? '')
  .toLocaleLowerCase(LOCALE)
  .replace(/ı/g, 'i')
  .normalize('NFD')
  .replace(/\p{M}/gu, '');

/** Akıştaki zaman: "az önce", "12 dk", "3 sa", "dün", "4 gün", "8 Mart" */
export const formatAgo = (date, now = new Date()) => {
  if (!date) return '';
  const minutes = Math.floor((now - date) / 60000);
  if (minutes < 1) return 'az önce';
  if (minutes < 60) return `${minutes} dk`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} sa`;
  const days = Math.floor(minutes / 1440);
  if (days === 1) return 'dün';
  if (days < 7) return `${days} gün`;
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
};
