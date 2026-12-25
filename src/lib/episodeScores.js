import { regularSeasons } from './library';
import { tmdb } from './tmdb';

/** TMDB tek istekte en çok 20 ek kaynak veriyor. */
const PER_REQUEST = 20;
/** Bundan az oy alan bölüm "en iyi" ya da "en zayıf" seçilmez. */
const MIN_VOTES = 5;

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

const average = (episodes) => {
  const rated = episodes.filter((e) => e.score);
  return rated.length ? rated.reduce((sum, e) => sum + e.score, 0) / rated.length : null;
};

export const shapeSeasons = (raw) => raw
  .map((season) => {
    const episodes = (season.episodes ?? []).map((e) => ({
      season: season.season_number,
      number: e.episode_number,
      name: e.name,
      date: e.air_date,
      runtime: e.runtime,
      overview: e.overview,
      still: e.still_path,
      votes: e.vote_count ?? 0,
      score: e.vote_count > 0 ? e.vote_average : null,
    }));
    return { number: season.season_number, episodes, average: average(episodes) };
  })
  .filter((season) => season.average !== null);

export const extremes = (seasons) => {
  const all = seasons.flatMap((s) => s.episodes).filter((e) => e.score);
  const solid = all.filter((e) => e.votes >= MIN_VOTES);
  const pool = (solid.length > 1 ? solid : all).sort((a, b) => b.score - a.score || b.votes - a.votes);
  return { best: pool[0] ?? null, worst: pool.length > 1 ? pool.at(-1) : null };
};

export const fetchEpisodeScores = async (show, signal) => {
  const numbers = regularSeasons(show.seasons).map((s) => s.season_number);
  const groups = [];
  for (let i = 0; i < numbers.length; i += PER_REQUEST) groups.push(numbers.slice(i, i + PER_REQUEST));
  const parts = await Promise.all(groups.map((group) =>
    tmdb(`/tv/${show.id}`, { append_to_response: group.map((n) => `season/${n}`).join(',') }, signal)));
  const all = Object.assign({}, ...parts);
  return shapeSeasons(numbers.map((n) => all[`season/${n}`]).filter(Boolean));
};
