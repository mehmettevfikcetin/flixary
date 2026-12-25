/**
 * OMDb ile konuşan ortak parça. Alt çizgiyle başladığı için Vercel bunu
 * dışarıya açık bir işlev yapmaz. Anahtar yalnızca sunucuda durur.
 */
export const IMDB_ID = /^tt\d{7,10}$/;

export const number = (text) => {
  const value = Number(String(text ?? '').replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? value : null;
};

/** Bazı kayıtlarda imdbRating boş, puan yalnızca Ratings içinde ("8.6/10") oluyor. */
export const ratingOf = (data) => number(data?.imdbRating)
  ?? number(data?.Ratings?.find((r) => r.Source === 'Internet Movie Database')?.Value?.split('/')[0]);

/** Kayıt yoksa null döner; bağlantı, anahtar ve sınır sorunlarında hata verir. */
export const omdb = async (params) => {
  const query = new URLSearchParams({ ...params, apikey: process.env.OMDB_API_KEY });
  const answer = await fetch(`https://www.omdbapi.com/?${query}`, { signal: AbortSignal.timeout(6000) });
  if (!answer.ok) throw new Error(`OMDb ${answer.status}`);
  const data = await answer.json();
  if (data.Response !== 'False') return data;
  if (/not found|incorrect imdb id/i.test(data.Error ?? '')) return null;
  throw new Error(data.Error ?? 'OMDb yanıtı okunamadı');
};

/** Bir hafta ara bellekte kalır: ücretsiz anahtar günde 1000 istekle sınırlı. */
export const WEEK = 'public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000';
export const SHORT = 'public, s-maxage=600';
export const BRIEF = 'public, s-maxage=60';
