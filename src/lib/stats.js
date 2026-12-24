import { genreName } from './genres';

const EPISODE_MINUTES = 45;
const MOVIE_MINUTES = 110;

export const episodesWatched = (e) =>
  e.mediaType !== 'tv' ? 0 : e.progress || (e.status === 'completed' ? e.episodeCount || 0 : 0);

export const minutesWatched = (e) => {
  if (e.mediaType === 'tv') return episodesWatched(e) * (e.episodeRuntime || EPISODE_MINUTES);
  return e.status === 'completed' ? e.runtime || MOVIE_MINUTES : 0;
};

const count = (entries, test) => entries.reduce((n, e) => n + (test(e) ? 1 : 0), 0);

export const computeStats = (entries, now = new Date()) => {
  const rated = entries.filter((e) => e.userRating > 0);

  const status = {};
  for (const e of entries) status[e.status] = (status[e.status] ?? 0) + 1;

  const genreCounts = new Map();
  for (const e of entries) {
    for (const id of e.genres ?? []) {
      const name = genreName(id);
      if (name) genreCounts.set(name, (genreCounts.get(name) ?? 0) + 1);
    }
  }

  // 1-10 arası; 8,5 gibi yarım puanlar alttaki dilime yazılır.
  const ratings = Array.from({ length: 10 }, (_, i) => ({ score: i + 1, count: 0 }));
  for (const e of rated) ratings[Math.max(1, Math.floor(e.userRating)) - 1].count += 1;

  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { key, movie: 0, tv: 0 };
  });
  const monthIndex = new Map(months.map((m) => [m.key, m]));
  const finished = entries.filter((e) => e.status === 'completed');
  for (const e of finished) {
    const month = monthIndex.get((e.endDate ?? '').slice(0, 7));
    if (month) month[e.mediaType === 'tv' ? 'tv' : 'movie'] += 1;
  }

  const decades = new Map();
  for (const e of entries) {
    const year = parseInt(e.releaseDate, 10);
    if (year) {
      const decade = Math.floor(year / 10) * 10;
      decades.set(decade, (decades.get(decade) ?? 0) + 1);
    }
  }

  return {
    total: entries.length,
    movies: count(entries, (e) => e.mediaType === 'movie'),
    series: count(entries, (e) => e.mediaType === 'tv'),
    episodes: entries.reduce((sum, e) => sum + episodesWatched(e), 0),
    minutes: entries.reduce((sum, e) => sum + minutesWatched(e), 0),
    averageRating: rated.length
      ? rated.reduce((sum, e) => sum + e.userRating, 0) / rated.length
      : null,
    ratedCount: rated.length,
    status,
    genres: [...genreCounts].map(([name, n]) => ({ name, count: n })).sort((a, b) => b.count - a.count),
    ratings,
    months,
    undated: count(finished, (e) => !e.endDate),
    decades: [...decades].map(([decade, n]) => ({ decade, count: n })).sort((a, b) => a.decade - b.decade),
  };
};

/** İki kullanıcının listesindeki ortak yapımlar ve puan yakınlığı. */
export const compareTaste = (mine, theirs) => {
  const index = new Map(mine.map((e) => [`${e.mediaType}:${e.tmdbId}`, e]));
  const shared = theirs
    .map((e) => ({ theirs: e, mine: index.get(`${e.mediaType}:${e.tmdbId}`) }))
    .filter((pair) => pair.mine);
  const both = shared.filter((p) => p.mine.userRating && p.theirs.userRating);
  const gap = both.reduce((sum, p) => sum + Math.abs(p.mine.userRating - p.theirs.userRating), 0);
  return {
    shared: shared.length,
    ratedByBoth: both.length,
    match: both.length >= 3 ? Math.round(100 - (gap / both.length) * 10) : null,
  };
};
