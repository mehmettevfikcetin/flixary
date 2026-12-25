import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails, assertSucceeds, initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  arrayRemove, arrayUnion, collection, deleteDoc, doc, documentId, getDoc, getDocs, increment, limit,
  orderBy, query, serverTimestamp, setDoc, startAfter, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { newPostId } from '../src/lib/activity';

let env;
const as = (uid) => env.authenticatedContext(uid).firestore();
const guest = () => env.unauthenticatedContext().firestore();
const seed = (write) => env.withSecurityRulesDisabled((ctx) => write(ctx.firestore()));

const film = { id: 603, type: 'movie', title: 'The Matrix', poster: '/abc.jpg' };
const post = (uid, extra = {}) => ({
  uid, kind: 'post', text: 'Merhaba', spoiler: false, title: null, titleKey: '', action: '', rating: null,
  progress: null, topic: '', likedBy: [], replyCount: 0, lastReplyId: '', createdAt: serverTimestamp(), ...extra,
});
const POST = newPostId();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-flixary-community',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await seed(async (db) => {
    await setDoc(doc(db, 'users/ada'), { displayName: 'Ada', username: 'ada' });
    await setDoc(doc(db, 'users/gizli'), { displayName: 'Gizli', isPrivate: true });
    await setDoc(doc(db, `posts/${POST}`), post('ada', { titleKey: 'movie_603', title: film }));
    await setDoc(doc(db, 'watchlistNotes/ada1'), { uid: 'ada', text: 'özel not' });
    await setDoc(doc(db, 'watchlistNotes/ada2'), { uid: 'ada', text: 'açık not', isPublic: true, titleKey: 'movie_603' });
    await setDoc(doc(db, 'follows/ada_ece'), { followerId: 'ada', followingId: 'ece' });
  });
});

describe('gönderi yazma', () => {
  it('kendi adına yazılır, başkası adına yazılamaz', async () => {
    await assertSucceeds(setDoc(doc(as('ece'), `posts/${newPostId()}`), post('ece')));
    await assertSucceeds(setDoc(doc(as('ece'), `posts/${newPostId()}`), post('ece', { title: film, titleKey: 'movie_603', topic: 'soru-2970', rating: 8.5 })));
    await assertFails(setDoc(doc(as('kotu'), `posts/${newPostId()}`), post('ada')));
    await assertFails(setDoc(doc(guest(), `posts/${newPostId()}`), post('ada')));
  });

  it('boş, uzun ya da uydurma alanlı gönderi reddedilir', async () => {
    const write = (extra) => setDoc(doc(as('ece'), `posts/${newPostId()}`), post('ece', extra));
    await assertFails(write({ text: '' }));
    await assertFails(write({ text: 'x'.repeat(1001) }));
    await assertFails(write({ likedBy: ['ada', 'ece'] }));
    await assertFails(write({ replyCount: 99 }));
    await assertFails(write({ yonetici: true }));
    await assertFails(write({ createdAt: new Date(0) }));
    await assertFails(write({ title: film, titleKey: 'movie_1' }));
    await assertFails(write({ title: { ...film, poster: 'https://kotu.example/x.png' }, titleKey: 'movie_603' }));
  });

  it('kimliğiyle oynayıp hep en üstte kalınamaz', async () => {
    await assertFails(setDoc(doc(as('ece'), 'posts/0000000000000_aaaaaaaaaa'), post('ece')));
    await assertFails(setDoc(doc(as('ece'), `posts/${newPostId(Date.now() + 86400000 * 30)}`), post('ece')));
    await assertFails(setDoc(doc(as('ece'), 'posts/rastgele'), post('ece')));
  });

  it('gizli profil gönderi yazabilir ama arşiv hareketi yayınlayamaz', async () => {
    await assertSucceeds(setDoc(doc(as('gizli'), `posts/${newPostId()}`), post('gizli')));
    const activity = { kind: 'activity', text: '', action: 'completed', title: film, titleKey: 'movie_603' };
    await assertFails(setDoc(doc(as('gizli'), `posts/${newPostId()}`), post('gizli', activity)));
    await assertSucceeds(setDoc(doc(as('ada'), `posts/${newPostId()}`), post('ada', activity)));
  });

  it('yalnızca sahibi düzenler ve siler', async () => {
    await assertSucceeds(updateDoc(doc(as('ada'), `posts/${POST}`), { text: 'Düzeltildi' }));
    await assertFails(updateDoc(doc(as('ece'), `posts/${POST}`), { text: 'Ele geçirildi' }));
    await assertFails(updateDoc(doc(as('ada'), `posts/${POST}`), { uid: 'ece' }));
    await assertFails(deleteDoc(doc(as('ece'), `posts/${POST}`)));
    await assertSucceeds(deleteDoc(doc(as('ada'), `posts/${POST}`)));
  });
});

describe('akış okuma', () => {
  const feed = (db, ...filters) => getDocs(query(collection(db, 'posts'), ...filters));

  it('misafir sayfa sayfa okur, toptan indiremez', async () => {
    expect((await assertSucceeds(feed(guest(), orderBy(documentId()), limit(20)))).size).toBe(1);
    await assertFails(feed(guest()));
    await assertFails(feed(guest(), limit(500)));
  });

  it('kişiye, yapıma ve soruya göre süzülür; en yeni başta gelir', async () => {
    const newer = newPostId(Date.now() + 5000);
    await assertSucceeds(setDoc(doc(as('ece'), `posts/${newer}`), post('ece')));
    const { docs } = await feed(guest(), where('uid', 'in', ['ada', 'ece']), orderBy(documentId()), limit(20));
    expect(docs.map((d) => d.id)).toEqual([newer, POST]);
    const rest = await feed(guest(), where('uid', 'in', ['ada', 'ece']), orderBy(documentId()), startAfter(newer), limit(20));
    expect(rest.docs.map((d) => d.id)).toEqual([POST]);
    expect((await feed(guest(), where('titleKey', '==', 'movie_603'), orderBy(documentId()), limit(20))).size).toBe(1);
    expect((await feed(guest(), where('topic', '==', 'soru-1'), orderBy(documentId()), limit(20))).size).toBe(0);
  });
});

describe('beğeni', () => {
  it('kişi yalnızca kendini ekler ve çıkarır', async () => {
    const mine = (uid) => doc(as(uid), `posts/${POST}`);
    await assertSucceeds(updateDoc(mine('ece'), { likedBy: arrayUnion('ece') }));
    await assertFails(updateDoc(mine('kotu'), { likedBy: arrayUnion('baskasi') }));
    await assertFails(updateDoc(mine('kotu'), { likedBy: [] }));
    await assertFails(updateDoc(mine('kotu'), { likedBy: ['ece', 'kotu', 'kotu'] }));
    await assertFails(updateDoc(mine('kotu'), { likedBy: arrayUnion('kotu'), text: 'x' }));
    await assertSucceeds(updateDoc(mine('ece'), { likedBy: arrayRemove('ece') }));
    await assertFails(updateDoc(doc(guest(), `posts/${POST}`), { likedBy: ['x'] }));
  });
});

const reply = (db, uid, id, step = 1, text = 'Katılıyorum') => {
  const batch = writeBatch(db);
  batch.set(doc(db, `posts/${POST}/replies/${id}`), { uid, text, createdAt: serverTimestamp() });
  batch.update(doc(db, `posts/${POST}`), { replyCount: increment(step), lastReplyId: id });
  return batch.commit();
};
const removeReply = (db, id) => {
  const batch = writeBatch(db);
  batch.delete(doc(db, `posts/${POST}/replies/${id}`));
  batch.update(doc(db, `posts/${POST}`), { replyCount: increment(-1), lastReplyId: id });
  return batch.commit();
};

describe('yanıt', () => {
  it('sayaçla birlikte yazılır', async () => {
    await assertSucceeds(reply(as('ece'), 'ece', 'y1'));
    expect((await getDoc(doc(guest(), `posts/${POST}`))).data().replyCount).toBe(1);
    await assertSucceeds(getDocs(query(collection(guest(), `posts/${POST}/replies`), orderBy('createdAt'), limit(100))));
  });

  it('sayaç tek başına değiştirilemez, sayaçsız yanıt yazılamaz', async () => {
    await assertFails(updateDoc(doc(as('ece'), `posts/${POST}`), { replyCount: increment(1), lastReplyId: 'yok' }));
    await assertFails(reply(as('ece'), 'ece', 'y2', 5));
    await assertFails(reply(as('ece'), 'ada', 'y3'));
    await assertFails(reply(as('ece'), 'ece', 'y4', 1, ''));
    await assertFails(setDoc(doc(as('ece'), `posts/${POST}/replies/y5`), { uid: 'ece', text: 'x', createdAt: serverTimestamp() }));
  });

  it('yazanı ya da gönderinin sahibi siler', async () => {
    await reply(as('ece'), 'ece', 'y1');
    await reply(as('ece'), 'ece', 'y2');
    await assertFails(removeReply(as('kotu'), 'y1'));
    await assertSucceeds(removeReply(as('ece'), 'y1'));
    await assertSucceeds(removeReply(as('ada'), 'y2'));
    expect((await getDoc(doc(guest(), `posts/${POST}`))).data().replyCount).toBe(0);
  });

  it('gönderi yanıtlarıyla birlikte silinebilir', async () => {
    await reply(as('ece'), 'ece', 'y1');
    const db = as('ada');
    const batch = writeBatch(db);
    batch.delete(doc(db, `posts/${POST}/replies/y1`));
    batch.delete(doc(db, `posts/${POST}`));
    await assertSucceeds(batch.commit());
  });

  it('çok yanıtlı gönderi de tek işlemde silinir', async () => {
    const ids = Array.from({ length: 100 }, (_, i) => `r${i}`);
    await seed((db) => Promise.all(ids.map((id, i) =>
      setDoc(doc(db, `posts/${POST}/replies/${id}`), { uid: `kisi${i}`, text: 'x', createdAt: new Date() }))));
    const db = as('ada');
    const batch = writeBatch(db);
    ids.forEach((id) => batch.delete(doc(db, `posts/${POST}/replies/${id}`)));
    batch.delete(doc(db, `posts/${POST}`));
    await assertSucceeds(batch.commit());
  });
});

describe('bildirimler', () => {
  const item = (from, extra) => ({ from, postId: null, replyId: null, title: null, text: '', read: false, createdAt: serverTimestamp(), ...extra });
  const send = (from, to, id, extra) => setDoc(doc(as(from), `inbox/${to}/items/${id}`), item(from, extra));

  it('beğeni bildirimi ancak gerçekten beğenince ve bir kez gider', async () => {
    const like = () => send('ece', 'ada', `like_${POST}_ece`, { type: 'like', postId: POST });
    await assertFails(like());
    await updateDoc(doc(as('ece'), `posts/${POST}`), { likedBy: arrayUnion('ece') });
    await assertSucceeds(like());
    await assertFails(like());
    await assertFails(send('ece', 'kotu', `like_${POST}_ece`, { type: 'like', postId: POST }));
  });

  it('yanıt ve takip bildirimi olayla eşleşmeli', async () => {
    await assertFails(send('ece', 'ada', 'reply_y1', { type: 'reply', postId: POST, replyId: 'y1' }));
    await reply(as('ece'), 'ece', 'y1');
    await assertSucceeds(send('ece', 'ada', 'reply_y1', { type: 'reply', postId: POST, replyId: 'y1', text: 'Katılıyorum' }));
    await assertFails(send('kotu', 'ada', 'follow_kotu', { type: 'follow' }));
    await assertSucceeds(send('ada', 'ece', 'follow_ada', { type: 'follow' }));
  });

  it('öneri yalnızca takipçiye gider', async () => {
    const extra = { type: 'recommend', title: film, text: 'Buna bayılırsın' };
    await assertSucceeds(send('ece', 'ada', 'recommend_ece_movie_603', extra));
    await assertFails(send('ada', 'ece', 'recommend_ada_movie_603', extra));
    await assertFails(send('ece', 'ada', 'recommend_ece_movie_604', extra));
    await assertFails(send('ece', 'ada', 'recommend_ece_movie_603x', { ...extra, text: 'x'.repeat(201) }));
  });

  it('kutuyu yalnızca sahibi okur ve temizler', async () => {
    await send('ada', 'ece', 'follow_ada', { type: 'follow' });
    const box = (uid) => query(collection(as(uid), 'inbox/ece/items'), where('read', '==', false), limit(10));
    expect((await assertSucceeds(getDocs(box('ece')))).size).toBe(1);
    await assertFails(getDocs(box('ada')));
    await assertFails(updateDoc(doc(as('ada'), 'inbox/ece/items/follow_ada'), { read: true }));
    await assertFails(updateDoc(doc(as('ece'), 'inbox/ece/items/follow_ada'), { text: 'x' }));
    await assertSucceeds(updateDoc(doc(as('ece'), 'inbox/ece/items/follow_ada'), { read: true }));
    await assertSucceeds(deleteDoc(doc(as('ece'), 'inbox/ece/items/follow_ada')));
  });
});

describe('açık ve özel notlar', () => {
  const notesOn = (db) => getDocs(query(
    collection(db, 'watchlistNotes'), where('titleKey', '==', 'movie_603'), where('isPublic', '==', true), limit(30),
  ));

  it('açık not herkese, özel not yalnızca sahibine görünür', async () => {
    expect((await assertSucceeds(notesOn(guest()))).size).toBe(1);
    await assertSucceeds(getDoc(doc(guest(), 'watchlistNotes/ada2')));
    await assertFails(getDoc(doc(guest(), 'watchlistNotes/ada1')));
    await assertFails(getDocs(query(collection(as('ece'), 'watchlistNotes'), where('uid', '==', 'ada'))));
    await assertSucceeds(getDocs(query(collection(as('ada'), 'watchlistNotes'), where('uid', '==', 'ada'))));
  });

  it('not açılıp yeniden gizlenebilir; gizli profil not açamaz', async () => {
    const note = (uid, isPublic) => ({ uid, text: 'x', isPublic, spoiler: false, titleKey: 'movie_603', title: film, rating: 8 });
    await assertSucceeds(setDoc(doc(as('ada'), 'watchlistNotes/ada1'), note('ada', true)));
    await assertSucceeds(updateDoc(doc(as('ada'), 'watchlistNotes/ada1'), { isPublic: false }));
    await assertFails(setDoc(doc(as('gizli'), 'watchlistNotes/g1'), note('gizli', true)));
    await assertSucceeds(setDoc(doc(as('gizli'), 'watchlistNotes/g1'), note('gizli', false)));
  });
});

describe('profil özelleştirme', () => {
  const save = (fields) => setDoc(doc(as('ada'), 'users/ada'), fields, { merge: true });

  it('yalnızca bilinen alanlar ve ölçüler kabul edilir', async () => {
    await assertSucceeds(save({ style: { hue: 210, scene: 'posters', effect: 'snow', frame: 'reel', position: 30 }, avatarURL: 'https://i.giphy.com/x.webp', showcase: [film], shareActivity: false }));
    await assertSucceeds(save({ style: { hue: null } }));
    await assertFails(save({ style: { html: '<b>' } }));
    await assertFails(save({ showcase: Array(7).fill(film) }));
    await assertFails(save({ avatarURL: 'x'.repeat(601) }));
    await assertFails(save({ rozet: 'kurucu' }));
  });
});

describe('şikâyet', () => {
  it('yazılır ama kimse okuyamaz', async () => {
    const report = { uid: 'ece', postId: POST, replyId: null, createdAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(as('ece'), `reports/ece_${POST}`), report));
    await assertFails(getDoc(doc(as('ece'), `reports/ece_${POST}`)));
    await assertFails(setDoc(doc(as('kotu'), `reports/ece_${POST}`), report));
  });
});

describe('okuyanın sayfasını bozacak kayıtlar', () => {
  const broken = { id: 603, type: 'movie', title: { sahte: 'nesne' }, poster: null };

  it('ad, künye ve vitrin yalnızca beklenen türde yazılır', async () => {
    const me = doc(as('ece'), 'users/ece');
    await assertSucceeds(setDoc(me, { displayName: 'Ece', showcase: [film, film, film, film, film] }));
    await assertFails(setDoc(me, { displayName: { sahte: 'nesne' } }));
    await assertFails(setDoc(me, { displayName: 'Ece', bio: ['liste'] }));
    await assertFails(setDoc(me, { displayName: 'Ece', showcase: [film, broken] }));
    await assertFails(setDoc(me, { displayName: 'Ece', showcase: [film, film, film, film, film, film] }));
    await assertFails(setDoc(doc(as('ece'), `posts/${newPostId()}`), post('ece', { title: broken, titleKey: 'movie_603' })));
    await assertFails(setDoc(doc(as('ece'), `posts/${newPostId()}`), post('ece', { progress: ['a', {}] })));
  });

  it('bildirimdeki ve nottaki künye de denetlenir', async () => {
    const send = (title) => setDoc(doc(as('ece'), 'inbox/ada/items/recommend_ece_movie_603'), {
      from: 'ece', type: 'recommend', postId: null, replyId: null, title, text: '', read: false, createdAt: serverTimestamp(),
    });
    await assertFails(send(broken));
    await assertFails(send(null));
    await assertSucceeds(send(film));
    const note = (extra) => setDoc(doc(as('ece'), 'watchlistNotes/ece1'), {
      uid: 'ece', text: 'not', isPublic: true, titleKey: 'movie_603', updatedAt: new Date(), ...extra,
    });
    await assertFails(note({ title: broken }));
    await assertFails(note({ rating: 99 }));
    await assertSucceeds(note({ title: film, rating: 9 }));
  });
});
