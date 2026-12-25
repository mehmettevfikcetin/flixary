const known = new Map();

export const imdbUrl = (id) => `https://www.imdb.com/title/${id}/`;

/** Sunucu işlevinin yanıtı; işlev yoksa ya da yanıt veremiyorsa sessizce null. */
const ask = async (path, signal, useful) => {
  if (known.has(path)) return known.get(path);
  try {
    const response = await fetch(path, { signal });
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) return null;
    const data = await response.json();
    const result = useful(data) ? data : null;
    known.set(path, result);
    return result;
  } catch (error) {
    if (signal?.aborted) throw error;
    return null;
  }
};

/** { rating, votes } ya da null. */
export const fetchImdb = (id, signal) => ask(`/api/imdb?id=${id}`, signal, (data) => data.rating);

/** Dizinin sezonları: [{ number, episodes: [{ id, number, title, date, rating }] }] ya da null. */
export const fetchImdbSeasons = async (id, signal) =>
  (await ask(`/api/imdb-episodes?id=${id}`, signal, (data) => data.seasons?.length))?.seasons ?? null;
