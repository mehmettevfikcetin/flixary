import { BRIEF, IMDB_ID, number, omdb, ratingOf, SHORT, WEEK } from './_omdb.js';

/**
 * Bir yapımın IMDb puanı. Vercel'de OMDB_API_KEY tanımlı değilse puan yerine
 * boş yanıt döner, sayfa IMDb bağlantısını gösterir.
 */
export default async function handler(request, response) {
  const id = String(request.query?.id ?? '');
  if (!IMDB_ID.test(id)) {
    response.status(400).json({ error: 'Geçersiz IMDb kimliği' });
    return;
  }
  if (!process.env.OMDB_API_KEY) {
    response.setHeader('Cache-Control', SHORT);
    response.status(200).json({ rating: null, votes: null });
    return;
  }
  try {
    const data = await omdb({ i: id });
    response.setHeader('Cache-Control', WEEK);
    response.status(200).json({ rating: ratingOf(data), votes: number(data?.imdbVotes) });
  } catch (error) {
    console.error('IMDb puanı alınamadı:', error.message);
    response.setHeader('Cache-Control', BRIEF);
    response.status(502).json({ error: 'IMDb puanı alınamadı' });
  }
}
