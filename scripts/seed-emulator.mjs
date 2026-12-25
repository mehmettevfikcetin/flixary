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

/* Topluluk */
const crew = [
  { sub: 'mert', name: 'Mert Kaya', username: 'mertkaya', style: { hue: 235, scene: 'posters', effect: 'rain', frame: 'neon', position: 30 } },
  { sub: 'selin', name: 'Selin Arı', username: 'selin', style: { hue: 350, scene: 'plain', effect: 'stars', frame: 'gold', position: 30 } },
  { sub: 'baris', name: 'Barış Demir', username: 'barisd', style: { hue: 155, scene: 'plain', effect: 'projector', frame: 'reel', position: 30 } },
  { sub: 'zeynep', name: 'Zeynep Su', username: 'zeynepsu', style: { hue: 48, scene: 'plain', effect: 'embers', frame: 'bulbs', position: 30 } },
];
const ids = await Promise.all(crew.map((c) => signUp({ sub: c.sub, email: `${c.sub}@example.com`, name: c.name })));
crew.forEach((c, i) => writes.push(
  put(`users/${ids[i]}`, {
    displayName: c.name, searchName: c.name.toLocaleLowerCase('tr-TR'), username: c.username, bio: '', photoURL: '', style: c.style, updatedAt: new Date(Date.now() - i * 3600000),
  }),
  ...pool.slice(i * 6, i * 6 + 14).map((r, n) => put(`watchlist/${c.sub}-${n}`, entryOf(ids[i], r, n, i))),
));
writes.push(...ids.slice(0, 2).map((id) => put(`follows/${id}_${me}`, { followerId: id, followingId: me, createdAt: new Date() })));
writes.push(put(`follows/${me}_${ids[0]}`, { followerId: me, followingId: ids[0], createdAt: new Date() }));

const slim = (r) => ({ id: r.id, type: r.type, title: r.title ?? r.name, poster: r.poster_path });
let serial = 0;
const post = (uid, minutes, data) => {
  const at = Date.now() - minutes * 60000;
  serial += 1;
  const id = `${String(9999999999999 - at).padStart(13, '0')}_deneme${String(serial).padStart(4, 'A')}`;
  const title = data.title ? slim(data.title) : null;
  writes.push(put(`posts/${id}`, {
    uid, kind: 'post', text: '', spoiler: false, action: '', rating: null, progress: null, topic: '',
    likedBy: [], replyCount: 0, lastReplyId: '', createdAt: new Date(at), ...data, title, titleKey: title ? `${title.type}_${title.id}` : '',
  }));
  return id;
};
const activity = (uid, minutes, action, title, more = {}) => post(uid, minutes, { kind: 'activity', action, title, ...more });
const week = `soru-${Math.floor((Date.now() / 86400000 + 3) / 7)}`;
const [mert, selin, baris, zeynep] = ids;

const talk = post(selin, 14, { text: 'Üçüncü kez izledim, hâlâ aynı sahnede ağlıyorum. Müziği bir an önce plağa basılmalı.', title: m1[2], rating: 9.5, likedBy: [me, mert, baris], replyCount: 2, lastReplyId: 'r2' });
writes.push(
  put(`posts/${talk}/replies/r1`, { uid: mert, text: 'O sahneyi atlıyorum artık, dayanamıyorum.', createdAt: new Date(Date.now() - 12 * 60000) }),
  put(`posts/${talk}/replies/r2`, { uid: me, text: 'Plak çıkarsa haber ver.', createdAt: new Date(Date.now() - 6 * 60000) }),
);
activity(mert, 40, 'progress', t1[0], { progress: [3, 7] });
post(baris, 95, { text: 'Son bölümde babasının aslında kardeşi olduğunu öğreniyoruz ve bütün ilk sezon anlam değiştiriyor.', title: t1[1], spoiler: true, likedBy: [selin] });
activity(zeynep, 130, 'completed', m1[5], { rating: 8 });
[0, 1, 2, 3, 4].forEach((n) => activity(mert, 300 + n * 2, 'planned', m2[n]));
post(zeynep, 420, { text: 'Bu akşam film gecesi, tek kural telefonlar mutfakta.', likedBy: [me, selin, mert, baris] });
activity(selin, 900, 'rated', m1[8], { rating: 10 });
activity(friend, 1500, 'watching', airing[0]);
const mine = post(me, 2000, { text: 'Yeni sezonu olan dizilere başlamadan önce eskisini tekrar izleyen bir tek ben miyim?', title: airing[1], likedBy: [selin, zeynep] });
post(mert, 180, { text: 'Trende geçen o ilk karşılaşma. Diyalog yok, yalnızca bakış.', title: m1[1], topic: week, likedBy: [zeynep] });
post(selin, 700, { text: 'Kapı kapanınca kalan sessizlik.', title: m1[3], topic: week });
post(baris, 1300, { text: 'Merdivenlerden iniş. Kaç kere izlersem izleyeyim.', title: m1[6], topic: week });
post(zeynep, 2600, { text: 'Final sahnesindeki dans.', title: m1[9], topic: week });

const note = (uid, id, title, text, more = {}) => put(`watchlistNotes/${id}`, { uid, text, isPublic: true, spoiler: false, title: slim(title), titleKey: `${title.type}_${title.id}`, rating: 8.5, updatedAt: new Date(Date.now() - 86400000), ...more });
writes.push(
  note(mert, 'mert-2', m1[2], 'Işık kullanımı için bile izlenir. İkinci yarısı biraz uzun geldi.'),
  note(friend, 'arkadas-1', m1[1], 'Kitabından farklı bitmesi iyi olmuş.', { spoiler: true }),
  put(`inbox/${me}/items/follow_${selin}`, { from: selin, type: 'follow', postId: null, replyId: null, title: null, text: '', read: false, createdAt: new Date(Date.now() - 3600000) }),
  put(`inbox/${me}/items/like_${mine}_${zeynep}`, { from: zeynep, type: 'like', postId: mine, replyId: null, title: slim(airing[1]), text: 'Yeni sezonu olan dizilere başlamadan önce', read: false, createdAt: new Date(Date.now() - 7200000) }),
  put(`inbox/${me}/items/recommend_${mert}_${m1[4].type}_${m1[4].id}`, { from: mert, type: 'recommend', postId: null, replyId: null, title: slim(m1[4]), text: 'Bunu izlemeden yılı bitirme.', read: true, createdAt: new Date(Date.now() - 90000000) }),
);
await Promise.all(writes);
console.log(`Hazır: ${pool.length} kayıt, ${2 + crew.length} kullanıcı, 3 liste, ${serial} gönderi.`);
