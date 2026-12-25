/**
 * OMDb ile konuşan ortak parça. Alt çizgiyle başladığı için Vercel bunu
 * dışarıya açık bir işlev yapmaz. Anahtar yalnızca sunucuda durur.
 */
export const IMDB_ID = /^tt\d{7,10}$/;

export const number = (text) => {
  const value = Number(String(text ?? '').replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? value : null;
};

/** OMDb arada bir takılıyor; takılan isteği beklemek yerine yenisi gönderilir. */
const TRIES = [3000, 4000, 7000];

const ask = async (url) => {
  for (const [i, patience] of TRIES.entries()) {
    try {
      const answer = await fetch(url, { signal: AbortSignal.timeout(patience) });
      // 401: anahtar geçersiz ya da günlük sınır dolmuş; yeniden denemek kotayı boşa harcar.
      if (answer.ok || answer.status < 500 || i === TRIES.length - 1) return answer;
    } catch (error) {
      if (i === TRIES.length - 1) throw error;
    }
  }
  return null;
};

/** Kayıt yoksa null döner; bağlantı, anahtar ve sınır sorunlarında hata verir. */
export const omdb = async (params) => {
  const query = new URLSearchParams({ ...params, apikey: process.env.OMDB_API_KEY });
  const answer = await ask(`https://www.omdbapi.com/?${query}`);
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
