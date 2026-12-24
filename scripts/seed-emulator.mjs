/**
 * Yerel Firebase öykünücüsünü deneme verisiyle doldurur.
 * Kullanım: npm run emulators (ayrı pencerede), sonra npm run seed
 * Yalnızca 127.0.0.1 adresine yazar, canlı veritabanına dokunmaz.
 */
import { readFileSync } from 'node:fs';

const PROJECT = 'demo-flixary';
const AUTH = 'http://127.0.0.1:9099';
const STORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const TMDB_KEY = readFileSync('.env', 'utf8').match(/^VITE_TMDB_API_KEY=(.*)$/m)?.[1].trim().replace(/^["']|["']$/g, '');

const send = async (url, method, body) => {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${url}: ${response.status} ${await response.text()}`);
  return response.json();
};

const encode = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (typeof v === 'object') return { mapValue: { fields: encodeFields(v) } };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  return { stringValue: v };
};
const encodeFields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, encode(v)]));
const put = (path, data) => send(`${STORE}/${path}`, 'PATCH', { fields: encodeFields(data) });

const signUp = async (profile) => {
  const token = encodeURIComponent(JSON.stringify({ ...profile, email_verified: true }));
  const result = await send(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo`, 'POST', {
    postBody: `id_token=${token}&providerId=google.com`,
    requestUri: 'http://localhost',
    returnSecureToken: true,
  });
  return result.localId;
};

const fetchList = async (type, path, page) => {
  const response = await fetch(`https://api.themoviedb.org/3/${path}?api_key=${TMDB_KEY}&page=${page}`);
  return (await response.json()).results.map((r) => ({ ...r, type }));
};

await send(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, 'DELETE');
await send(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, 'DELETE');

const me = await signUp({ sub: 'test-kullanici', email: 'test@example.com', name: 'Deniz Test' });
const friend = await signUp({ sub: 'arkadas', email: 'arkadas@example.com', name: 'Ekin Örnek' });

const [m1, m2, t1, airing] = await Promise.all([
  fetchList('movie', 'movie/top_rated', 1), fetchList('movie', 'movie/popular', 1),
  fetchList('tv', 'tv/top_rated', 1), fetchList('tv', 'tv/on_the_air', 1),
]);
const pool = [...new Map([...m1, ...t1.slice(0, 12), ...airing.slice(0, 8), ...m2].map((r) => [`${r.type}${r.id}`, r])).values()];

const day = (ago) => new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
const entryOf = (uid, r, i, shift) => {
  const tv = r.type === 'tv';
  const status = ['completed', 'watching', 'completed', 'planned', 'completed', 'completed', 'onhold', 'planned', 'dropped'][(i + shift) % 9];
  return {
    uid,
    tmdbId: r.id,
    mediaType: r.type,
    title: r.title ?? r.name,
    poster: r.poster_path,
    backdrop: r.backdrop_path,
    rating: r.vote_average,
    releaseDate: r.release_date ?? r.first_air_date ?? '',
    genres: r.genre_ids,
    runtime: tv ? null : 90 + ((i * 7) % 70),
    episodeCount: tv && i % 3 ? 20 + i : null,
    seasonCount: null,
    status,
    userRating: ['completed', 'dropped'].includes(status) ? 5 + ((i * 3 + shift) % 11) / 2 : 0,
    progress: tv && status !== 'planned' ? 4 + (i % 9) : 0,
    startDate: status === 'planned' ? null : day(i * 8 + 5),
    endDate: status === 'completed' && i % 7 ? day(i * 8) : '',
    rewatchCount: 0,
    favorite: i % 11 === 0,
    createdAt: new Date(Date.now() - i * 5 * 86400000),
    updatedAt: new Date(Date.now() - i * 5 * 86400000),
  };
};

const writes = [];
pool.forEach((r, i) => {
  const entry = entryOf(me, r, i, 0);
  // Eski sürümün kayıtları: rastgele kimlik ve belgede duran not
  writes.push(put(`watchlist/eski-${i}`, i % 5 ? entry : { ...entry, notes: `Eski sürümden kalan not ${i}` }));
  if (i % 2) writes.push(put(`watchlist/arkadas-${i}`, entryOf(friend, r, i, 1)));
});
const item = (r) => ({
  tmdbId: r.id, mediaType: r.type, title: r.title ?? r.name, poster: r.poster_path, rating: r.vote_average,
  releaseDate: r.release_date ?? r.first_air_date ?? '', addedAt: new Date(),
});
const listOf = (uid, name, color, items) => ({ uid, name, emoji: '🎬', color, items, itemCount: items.length, createdAt: new Date() });
writes.push(
  put('customLists/liste-1', listOf(me, 'Yağmurlu pazar filmleri', '#2f7291', m1.slice(0, 7).map(item))),
  put('customLists/liste-2', listOf(me, 'Ailece', '#b0762b', [...m2.slice(0, 3), m2[0]].map(item))),
  put('customLists/liste-3', listOf(friend, 'Bir gecede biten diziler', '#944a72', t1.slice(0, 6).map(item))),
  put(`users/${me}`, { displayName: 'Deniz Test', username: 'deniz', bio: 'Önce kitabını okuyanlardan.', email: 'test@example.com', photoURL: '', updatedAt: new Date() }),
  put(`users/${friend}`, { displayName: 'Ekin Örnek', searchName: 'ekin örnek', username: 'ekin', bio: 'Dizi maratonu uzmanı.', photoURL: '', updatedAt: new Date() }),
  put(`follows/${friend}_${me}`, { followerId: friend, followingId: me, createdAt: new Date() }),
);
await Promise.all(writes);
console.log(`Hazır: ${pool.length} kayıt, 2 kullanıcı, 3 liste.`);
