import { BRIEF, IMDB_ID, number, omdb, SHORT, WEEK } from './_omdb.js';

const MAX_SEASONS = 60;
/** Aynı anda giden istek sayısı. */
const AT_ONCE = 8;

const shape = (data) => ({
  number: Number(data.Season),
  episodes: (data.Episodes ?? []).map((e) => ({
    id: e.imdbID,
    number: Number(e.Episode),
    title: e.Title,
    date: /^\d{4}-\d{2}-\d{2}$/.test(e.Released) ? e.Released : null,
    rating: number(e.imdbRating),
  })),
});

/** Bir dizinin bütün bölümlerinin IMDb puanları, sezon sezon. */
export default async function handler(request, response) {
  const id = String(request.query?.id ?? '');
  if (!IMDB_ID.test(id)) {
    response.status(400).json({ error: 'Geçersiz IMDb kimliği' });
    return;
  }
  if (!process.env.OMDB_API_KEY) {
    response.setHeader('Cache-Control', SHORT);
    response.status(200).json({ seasons: [] });
    return;
  }
  try {
    const first = await omdb({ i: id, Season: 1 });
    const total = Math.min(number(first?.totalSeasons) ?? 0, MAX_SEASONS);
    const found = first?.Episodes ? [first] : [];
    for (let next = 2; next <= total; next += AT_ONCE) {
      const group = Array.from({ length: Math.min(AT_ONCE, total - next + 1) }, (_, i) => next + i);
      found.push(...await Promise.all(group.map((season) => omdb({ i: id, Season: season }))));
    }
    response.setHeader('Cache-Control', WEEK);
    response.status(200).json({ seasons: found.filter((s) => s?.Episodes).map(shape) });
  } catch (error) {
    console.error('IMDb bölüm puanları alınamadı:', error.message);
    response.setHeader('Cache-Control', BRIEF);
    response.status(502).json({ error: 'IMDb bölüm puanları alınamadı' });
  }
}
