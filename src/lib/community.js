import {
  arrayRemove, arrayUnion, collection, doc, documentId, getDoc, getDocs, increment, limit,
  onSnapshot, orderBy, query, serverTimestamp, setDoc, startAfter, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { mergeActivity, newPostId, slimTitle, titleKey } from './activity';

const PAGE = 20;
/** Firestore bir sorguda en çok 30 kişiye bakabiliyor. */
const PEOPLE = 30;

const posts = collection(db, 'posts');
const postRef = (id) => doc(db, 'posts', id);
const repliesOf = (id) => collection(db, 'posts', id, 'replies');
const inboxOf = (uid) => collection(db, 'inbox', uid, 'items');
const asPost = (snapshot) => ({ ...snapshot.data({ serverTimestamps: 'estimate' }), id: snapshot.id });

const page = async (...filters) => (await getDocs(query(posts, ...filters))).docs.map(asPost);
const after = (cursor) => (cursor ? [startAfter(cursor)] : []);

/** Bütün akışlar en yeniden eskiye gelir; sıra kimlikten okunur. */
export const fetchFeed = async ({ uids, titleKey: key, topic, uid }, cursor) => {
  const tail = [orderBy(documentId()), ...after(cursor), limit(PAGE)];
  if (uids) {
    const groups = [];
    for (let i = 0; i < uids.length; i += PEOPLE) groups.push(uids.slice(i, i + PEOPLE));
    const found = (await Promise.all(groups.map((group) => page(where('uid', 'in', group), ...tail)))).flat();
    return found.sort((a, b) => a.id.localeCompare(b.id)).slice(0, PAGE);
  }
  if (key) return page(where('titleKey', '==', key), ...tail);
  if (topic) return page(where('topic', '==', topic), ...tail);
  if (uid) return page(where('uid', '==', uid), ...tail);
  return page(...tail);
};
export const FEED_PAGE = PAGE;

export const fetchPost = async (id) => {
  const snapshot = await getDoc(postRef(id));
  return snapshot.exists() ? asPost(snapshot) : null;
};

const blank = (uid) => ({
  uid, kind: 'post', text: '', spoiler: false, title: null, titleKey: '', action: '', rating: null,
  progress: null, topic: '', likedBy: [], replyCount: 0, lastReplyId: '', createdAt: serverTimestamp(),
});

export const createPost = async (uid, { text, spoiler = false, title = null, topic = '', rating = null }) => {
  const id = newPostId();
  const data = {
    ...blank(uid),
    text: text.trim().slice(0, 1000),
    spoiler,
    title: slimTitle(title),
    titleKey: title ? titleKey(title) : '',
    topic,
    rating: rating || null,
  };
  await setDoc(postRef(id), data);
  return { ...data, id, createdAt: new Date() };
};

export const deletePost = async (post) => {
  const batch = writeBatch(db);
  if (post.replyCount > 0) {
    const { docs } = await getDocs(query(repliesOf(post.id), limit(100)));
    docs.forEach((d) => batch.delete(d.ref));
  }
  batch.delete(postRef(post.id));
  await batch.commit();
};

/* Bildirimler. Yazılamaması asıl işlemi bozmaz: aynı olay için ikinci
   bildirim kurallara takılır, bu beklenen durumdur. */
const notify = (to, id, item) => setDoc(doc(inboxOf(to), id), {
  postId: null, replyId: null, title: null, text: '', ...item, read: false, createdAt: serverTimestamp(),
}).catch((error) => {
  if (error.code !== 'permission-denied') console.error('Bildirim yazılamadı:', error);
});

export const setLike = async (post, uid, liked) => {
  await updateDoc(postRef(post.id), { likedBy: liked ? arrayUnion(uid) : arrayRemove(uid) });
  if (liked && post.uid !== uid) {
    notify(post.uid, `like_${post.id}_${uid}`, { from: uid, type: 'like', postId: post.id, title: post.title, text: post.text.slice(0, 120) });
  }
};

export const fetchReplies = async (postId) => {
  const { docs } = await getDocs(query(repliesOf(postId), orderBy('createdAt'), limit(100)));
  return docs.map(asPost);
};

export const addReply = async (post, uid, text) => {
  const ref = doc(repliesOf(post.id));
  const body = text.trim().slice(0, 1000);
  const batch = writeBatch(db);
  batch.set(ref, { uid, text: body, createdAt: serverTimestamp() });
  batch.update(postRef(post.id), { replyCount: increment(1), lastReplyId: ref.id });
  await batch.commit();
  if (post.uid !== uid) {
    notify(post.uid, `reply_${ref.id}`, { from: uid, type: 'reply', postId: post.id, replyId: ref.id, title: post.title, text: body.slice(0, 200) });
  }
  return { id: ref.id, uid, text: body, createdAt: new Date() };
};

export const deleteReply = async (postId, replyId) => {
  const batch = writeBatch(db);
  batch.delete(doc(repliesOf(postId), replyId));
  batch.update(postRef(postId), { replyCount: increment(-1), lastReplyId: replyId });
  await batch.commit();
};

export const reportPost = (uid, postId, replyId = null) =>
  setDoc(doc(db, 'reports', `${uid}_${postId}`), { uid, postId, replyId, createdAt: serverTimestamp() });

export const notifyFollow = (from, to) => notify(to, `follow_${from}`, { from, type: 'follow' });

/** Yapımı bir takipçiye önerir. Aynı yapım aynı kişiye bir kez önerilebilir. */
export const recommend = (from, to, title, text) =>
  setDoc(doc(inboxOf(to), `recommend_${from}_${titleKey(title)}`), {
    from, type: 'recommend', postId: null, replyId: null, title: slimTitle(title),
    text: text.trim().slice(0, 200), read: false, createdAt: serverTimestamp(),
  });

export const watchUnread = (uid, onCount) => onSnapshot(
  query(inboxOf(uid), where('read', '==', false), limit(10)),
  (snapshot) => onCount(snapshot.size),
  () => onCount(0),
);

export const fetchInbox = async (uid) => {
  const { docs } = await getDocs(query(inboxOf(uid), orderBy('createdAt', 'desc'), limit(40)));
  return docs.map((d) => ({ ...d.data(), id: d.id }));
};

export const markRead = async (uid, ids) => {
  if (!ids.length) return;
  const batch = writeBatch(db);
  ids.forEach((id) => batch.update(doc(inboxOf(uid), id), { read: true }));
  await batch.commit();
};

export const clearInbox = async (uid, ids) => {
  const batch = writeBatch(db);
  ids.forEach((id) => batch.delete(doc(inboxOf(uid), id)));
  await batch.commit();
};

/* Herkese açık notlar */

export const fetchNotesOn = async (title) => {
  const { docs } = await getDocs(query(
    collection(db, 'watchlistNotes'),
    where('titleKey', '==', titleKey(title)),
    where('isPublic', '==', true),
    limit(30),
  ));
  return docs.map((d) => ({ ...d.data(), id: d.id }));
};

export const fetchPublicNotes = async (uid) => {
  const { docs } = await getDocs(query(
    collection(db, 'watchlistNotes'), where('uid', '==', uid), where('isPublic', '==', true),
  ));
  return Object.fromEntries(docs.map((d) => [d.id, d.data()]));
};

/* Arşiv hareketleri. Hemen yazılmaz: "Geri al" süresi beklenir, art arda
   işaretlenen bölümler tek harekette toplanır. */

const WAIT = 8000;
const SAME_STORY = 12 * 3600000;
const HOURLY = 8;
const MEMORY = 'flixary-activity';

const remember = (change) => {
  try {
    const saved = JSON.parse(localStorage.getItem(MEMORY) ?? '{}');
    const recent = Object.fromEntries(Object.entries(saved).filter(([, v]) => Date.now() - v.at < SAME_STORY));
    const next = change ? change(recent) : recent;
    if (change) localStorage.setItem(MEMORY, JSON.stringify(next));
    return next;
  } catch {
    return {};
  }
};

const queue = new Map();

const publish = async ({ uid, title, activity }) => {
  const key = titleKey(title);
  const slot = `${uid}:${key}`;
  const recent = remember();
  const earlier = recent[slot];
  if (earlier) {
    const merged = mergeActivity(earlier.activity, activity);
    try {
      await updateDoc(postRef(earlier.id), { ...merged, updatedAt: serverTimestamp() });
      remember((all) => ({ ...all, [slot]: { ...earlier, activity: merged } }));
      return;
    } catch { /* gönderi silinmiş; yenisi yazılır */ }
  }
  // Eski arşivini bir oturuşta işleyen kişi akışı doldurmasın.
  if (Object.values(recent).filter((v) => Date.now() - v.at < 3600000).length >= HOURLY) return;
  const id = newPostId();
  await setDoc(postRef(id), { ...blank(uid), kind: 'activity', title: slimTitle(title), titleKey: key, ...activity });
  remember((all) => ({ ...all, [slot]: { id, at: Date.now(), activity } }));
};

const flush = (key) => {
  const item = queue.get(key);
  if (!item) return;
  clearTimeout(item.timer);
  queue.delete(key);
  publish(item).catch((error) => console.error('Hareket paylaşılamadı:', error));
};

export const queueActivity = (uid, title, activity) => {
  const key = `${uid}:${titleKey(title)}`;
  const waiting = queue.get(key);
  if (waiting) clearTimeout(waiting.timer);
  queue.set(key, {
    uid, title, activity: mergeActivity(waiting?.activity, activity), timer: setTimeout(() => flush(key), WAIT),
  });
};

export const cancelActivity = (uid, title) => {
  const key = `${uid}:${titleKey(title)}`;
  const waiting = queue.get(key);
  if (waiting) clearTimeout(waiting.timer);
  queue.delete(key);
};

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') [...queue.keys()].forEach(flush);
});

/** Profil gizlenince arşivi ele veren her şey akıştan çekilir. */
export const withdrawFromPublic = async (uid) => {
  const [activities, notes] = await Promise.all([
    getDocs(query(posts, where('uid', '==', uid), where('kind', '==', 'activity'), limit(50))),
    getDocs(query(collection(db, 'watchlistNotes'), where('uid', '==', uid), where('isPublic', '==', true))),
  ]);
  const work = [
    ...activities.docs.map((d) => (batch) => batch.delete(d.ref)),
    ...notes.docs.map((d) => (batch) => batch.update(d.ref, { isPublic: false })),
  ];
  for (let i = 0; i < work.length; i += 400) {
    const batch = writeBatch(db);
    work.slice(i, i + 400).forEach((run) => run(batch));
    await batch.commit();
  }
  if (activities.size === 50) await withdrawFromPublic(uid);
};

