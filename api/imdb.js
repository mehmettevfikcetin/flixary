/**
 * Bir yapımın IMDb puanını OMDb üzerinden getirir.
 *
 * Anahtar yalnızca sunucuda durur: Vercel'de OMDB_API_KEY ortam değişkeni.
 * Tanımlı değilse puan yerine boş yanıt döner, sayfa IMDb bağlantısını gösterir.
 * Yanıtlar bir hafta ara bellekte kalır; ücretsiz anahtarın günlük 1000 istek
 * sınırı böylece aynı yapıma her bakışta harcanmaz.
 */
const ID = /^tt\d{7,10}$/;

const number = (text) => {
  const value = Number(String(text ?? '').replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? value : null;
};

export default async function handler(request, response) {
  const id = String(request.query?.id ?? '');
  if (!ID.test(id)) {
    response.status(400).json({ error: 'Geçersiz IMDb kimliği' });
    return;
  }
  const key = process.env.OMDB_API_KEY;
  if (!key) {
    response.setHeader('Cache-Control', 'public, s-maxage=600');
    response.status(200).json({ rating: null, votes: null });
    return;
  }
  try {
    const answer = await fetch(`https://www.omdbapi.com/?i=${id}&apikey=${encodeURIComponent(key)}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!answer.ok) throw new Error(`OMDb ${answer.status}`);
    const data = await answer.json();
    response.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000');
    response.status(200).json({ rating: number(data.imdbRating), votes: number(data.imdbVotes) });
  } catch (error) {
    console.error('IMDb puanı alınamadı:', error.message);
    response.setHeader('Cache-Control', 'public, s-maxage=60');
    response.status(502).json({ error: 'IMDb puanı alınamadı' });
  }
}
