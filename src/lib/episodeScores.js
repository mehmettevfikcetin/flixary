import { fetchImdbSeasons } from './imdb';
import { regularSeasons } from './library';
import { tmdb } from './tmdb';

/** TMDB tek istekte en çok 20 ek kaynak veriyor. */
const PER_REQUEST = 20;
/** Bundan az oy alan bölüm "en iyi" ya da "en zayıf" seçilmez. */
const MIN_VOTES = 5;
/** IMDb yanıtı bundan uzun sürerse harita TMDB ile açılır. */
const PATIENCE = 9000;
const DAY = 86400000;
/** Bir sezonun başka numarayla geçtiğine inanmak için tarihlerin bu kadarı tutmalı. */
const PROOF = 0.8;

export const TIERS = [
  { min: 9, key: 'awesome', name: 'Olağanüstü' },
  { min: 8, key: 'great', name: 'Çok iyi' },
  { min: 7, key: 'good', name: 'İyi' },
  { min: 6, key: 'regular', name: 'İdare eder' },
  { min: 5, key: 'bad', name: 'Zayıf' },
  { min: 0, key: 'awful', name: 'Kötü' },
];

// Ekranda 9,0 yazan bölüm 8,96 olsa da 9 diliminde görünür.
const shown = (score) => Math.round(score * 10) / 10;
export const tierOf = (score) => (score ? TIERS.find((t) => shown(score) >= t.min).key : 'none');

export const episodeKey = (e) => `${e.season}-${e.number}`;

export const shapeSeasons = (raw) => raw.map((season) => ({
  number: season.season_number,
  episodes: (season.episodes ?? []).map((e) => ({
    season: season.season_number,
    number: e.episode_number,
    name: e.name,
    date: e.air_date,
    runtime: e.runtime,
    overview: e.overview,
    still: e.still_path,
    votes: e.vote_count ?? 0,
    tmdb: e.vote_count > 0 ? e.vote_average : null,
    imdb: null,
    imdbId: null,
  })),
}));

const gap = (a, b) => Math.abs(Date.parse(a.date) - Date.parse(b.date)) / DAY;

/** İki bölüm dizisi aynı mı? Sayıları tutmalı, tarihlerin en az yarısı uyuşmalı. */
const sameRun = (ours, theirs) => {
  if (!ours.length || ours.length !== theirs.length) return false;
  const gaps = ours.map((e, i) => gap(e, theirs[i])).filter((days) => !Number.isNaN(days));
  return gaps.filter((days) => days <= 7).length * 2 >= gaps.length;
};

/** Bölümlerin ne kadarı diğer listede (bir gün farkla) aynı tarihte yayınlanmış? */
const overlap = (episodes, pool) =>
  episodes.filter((e) => pool.some((other) => gap(e, other) <= 1)).length / Math.max(1, episodes.length);

/**
 * IMDb puanlarını TMDB bölümlerine bağlar. İki kaynak bazı dizileri farklı
 * bölüyor (La Casa de Papel TMDB'de 3, IMDb'de 5 sezon), o yüzden yalnızca
 * numaraya bakmak yanlış puan gösterir. Yalnızca tarihe bakmak da öyle: IMDb bazı
 * sezonlara başka ülkenin yayın tarihini yazıyor. Emin olunamayan bölüm boş kalır.
 */
export const matchImdb = (seasons, imdbSeasons) => {
  const theirs = (imdbSeasons ?? [])
    .map((s) => ({ number: s.number, episodes: s.episodes.filter((e) => e.number > 0).map((e) => ({ ...e, season: s.number })) }))
    .sort((a, b) => a.number - b.number);
  const pairs = new Map();
  const taken = new Set();
  const pair = (ours, other) => { pairs.set(ours, other); taken.add(other); };

  const left = () => seasons.flatMap((s) => s.episodes).filter((e) => !pairs.has(e));
  const free = () => theirs.flatMap((s) => s.episodes).filter((e) => !taken.has(e));
  const twin = (season) => theirs.find((s) => s.number === season.number)?.episodes ?? [];
  const pairAll = (ours, others) => ours.forEach((e, i) => pair(e, others[i]));

  // 1. Numarası, uzunluğu ve tarihleri tutan sezonlar.
  for (const season of seasons) if (sameRun(season.episodes, twin(season))) pairAll(season.episodes, twin(season));

  // 2. Numarası ve uzunluğu tutup tarihi tutmayanlar: başka bir sezona ait
  // olduklarına dair kanıt yoksa tarih farkı ülke farkıdır.
  for (const season of seasons) {
    const same = twin(season);
    if (pairs.has(season.episodes[0]) || !same.length || same.length !== season.episodes.length) continue;
    const elsewhere = overlap(same, left().filter((e) => e.season !== season.number)) >= PROOF
      || overlap(season.episodes, free().filter((e) => e.season !== season.number)) >= PROOF;
    if (!elsewhere) pairAll(season.episodes, same);
  }

  // 3. Sezonlara farklı bölünmüş ama sırası aynı olan diziler.
  if (sameRun(left(), free())) pairAll(left(), free());

  // 4. Kalanlar tarihle: önce aynı gün, sonra saat farkından bir gün kayanlar.
  const moved = new Set(theirs.filter((s) => {
    const open = s.episodes.filter((e) => !taken.has(e));
    return open.length && overlap(open, left()) >= PROOF;
  }).map((s) => s.number));
  for (const days of [0, 1]) {
    const open = free();
    for (const episode of left()) {
      const near = open.filter((e) => !taken.has(e) && gap(episode, e) <= days && (e.season === episode.season || moved.has(e.season)));
      const match = near.find((e) => e.number === episode.number) ?? near[0];
      if (match) pair(episode, match);
    }
  }

  // 5. Aynı numaralı bölümün tarihi birkaç gün oynamış olabilir.
  for (const season of seasons) {
    for (const episode of season.episodes.filter((e) => !pairs.has(e))) {
      const match = twin(season).find((e) => e.number === episode.number && !taken.has(e) && gap(episode, e) <= 7);
      if (match) pair(episode, match);
    }
  }

  return seasons.map((season) => ({
    ...season,
    episodes: season.episodes.map((e) => {
      const match = pairs.get(e);
      return match ? { ...e, imdb: match.rating, imdbId: match.id } : e;
    }),
  }));
};

const other = { imdb: 'tmdb', tmdb: 'imdb' };

/**
 * Haritayı seçilen kaynağın puanlarıyla kurar. O kaynakta puanı olmayan bölüm
 * diğerinin puanını ödünç alır (borrowed); ödünç puan ortalamaya katılmaz.
 */
export const scoreBy = (seasons, source) => seasons
  .map((season) => {
    const episodes = season.episodes.map((e) => ({
      ...e, score: e[source] ?? e[other[source]], borrowed: !e[source] && !!e[other[source]],
    }));
    const own = episodes.filter((e) => e.score && !e.borrowed);
    return { ...season, episodes, average: own.length ? own.reduce((sum, e) => sum + e.score, 0) / own.length : null };
  })
  .filter((season) => season.episodes.some((e) => e.score));

/** Puanlı bölümlerin kaçı IMDb'de var? Yarısından azsa harita TMDB ile açılır. */
export const imdbCoverage = (seasons) => {
  const rated = seasons.flatMap((s) => s.episodes).filter((e) => e.imdb || e.tmdb);
  const found = rated.filter((e) => e.imdb).length;
  return { found, total: rated.length, enough: found > 0 && found * 2 >= rated.length };
};

export const extremes = (seasons, source = 'tmdb') => {
  const all = seasons.flatMap((s) => s.episodes).filter((e) => e.score && !e.borrowed);
  // IMDb sezon listesi oy sayısı vermiyor; elemeyi yalnızca TMDB'de yapabiliriz.
  const solid = source === 'tmdb' ? all.filter((e) => e.votes >= MIN_VOTES) : all;
  const pool = (solid.length > 1 ? solid : all).sort((a, b) => b.score - a.score || b.votes - a.votes);
  return { best: pool[0] ?? null, worst: pool.length > 1 ? pool.at(-1) : null };
};

const inTime = (promise) => Promise.race([
  promise, new Promise((resolve) => { setTimeout(resolve, PATIENCE, null); }),
]);

/** imdbFailed: IMDb puanları şu an alınamadı; hiç olmamasından farklıdır. */
export const fetchEpisodeScores = async (show, signal) => {
  const numbers = regularSeasons(show.seasons).map((s) => s.season_number);
  const groups = [];
  for (let i = 0; i < numbers.length; i += PER_REQUEST) groups.push(numbers.slice(i, i + PER_REQUEST));
  const [parts, imdb] = await Promise.all([
    Promise.all(groups.map((group) =>
      tmdb(`/tv/${show.id}`, { append_to_response: group.map((n) => `season/${n}`).join(',') }, signal))),
    show.imdbId ? inTime(fetchImdbSeasons(show.imdbId, signal)) : [],
  ]);
  const all = Object.assign({}, ...parts);
  const seasons = shapeSeasons(numbers.map((n) => all[`season/${n}`]).filter(Boolean));
  return { seasons: matchImdb(seasons, imdb), imdbFailed: imdb === null };
};
