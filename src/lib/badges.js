import { genreName } from './genres';
import { episodesWatched } from './stats';

const done = (entries, type) => entries.filter((e) => e.status === 'completed' && (!type || e.mediaType === type));
const year = (e) => parseInt(e.releaseDate, 10) || 0;
const distinct = (values) => new Set(values.filter(Boolean)).size;

/** Rozetler arşivden hesaplanır; saklanmaz, dağıtılmaz, satın alınmaz. */
const BADGES = [
  { id: 'films', name: 'Perde tozu', unit: 'film izle', levels: [10, 50, 100, 250, 500], count: (e) => done(e, 'movie').length },
  { id: 'series', name: 'Dizi kurdu', unit: 'dizi bitir', levels: [3, 10, 25, 60, 120], count: (e) => done(e, 'tv').length },
  { id: 'episodes', name: 'Maratoncu', unit: 'bölüm izle', levels: [100, 500, 1000, 3000, 8000], count: (e) => e.reduce((n, x) => n + episodesWatched(x), 0) },
  { id: 'critic', name: 'Eleştirmen', unit: 'yapıma puan ver', levels: [10, 40, 100, 250, 500], count: (e) => e.filter((x) => x.userRating > 0).length },
  { id: 'classics', name: 'Klasikçi', unit: '1980 öncesi yapım izle', levels: [2, 8, 20, 50, 100], count: (e) => done(e).filter((x) => year(x) && year(x) < 1980).length },
  { id: 'decades', name: 'Zaman yolcusu', unit: 'farklı on yıldan izle', levels: [3, 5, 7, 8, 9], count: (e) => distinct(done(e).map((x) => Math.floor(year(x) / 10))) },
  { id: 'genres', name: 'Kâşif', unit: 'farklı türden izle', levels: [6, 10, 14, 17, 20], count: (e) => distinct(done(e).flatMap((x) => (x.genres ?? []).map(genreName))) },
];

export const RANKS = ['Bronz', 'Gümüş', 'Altın', 'Platin', 'Elmas'];

/** level: 0 kazanılmadı, 1-5 kademesi. next: sıradaki eşik ya da null. */
export const computeBadges = (entries) => BADGES.map(({ count, levels, ...badge }) => {
  const value = count(entries);
  const level = levels.filter((n) => value >= n).length;
  return { ...badge, value, level, next: levels[level] ?? null, previous: levels[level - 1] ?? 0 };
});

/** En çok izlenen türden gelen unvan: "Dram ağırlıklı" */
export const favouriteGenre = (entries) => {
  const counts = new Map();
  for (const e of done(entries)) for (const id of e.genres ?? []) {
    const name = genreName(id);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const [top] = [...counts].sort((a, b) => b[1] - a[1]);
  return top && top[1] >= 5 ? top[0] : null;
};
