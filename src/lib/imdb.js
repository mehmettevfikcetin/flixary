const known = new Map();

export const imdbUrl = (id) => `https://www.imdb.com/title/${id}/`;

/** { rating, votes } ya da null. Sunucu işlevi yoksa sessizce null döner. */
export const fetchImdb = async (id, signal) => {
  if (known.has(id)) return known.get(id);
  try {
    const response = await fetch(`/api/imdb?id=${id}`, { signal });
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) return null;
    const data = await response.json();
    const result = data.rating ? data : null;
    known.set(id, result);
    return result;
  } catch (error) {
    if (signal?.aborted) throw error;
    return null;
  }
};
