import {
  collection, deleteDoc, deleteField, doc, documentId, getCountFromServer, getDoc, getDocs, limit,
  orderBy, query, setDoc, where,
} from 'firebase/firestore';
import { db } from '../firebase';

const users = collection(db, 'users');
const follows = collection(db, 'follows');
const asUser = (snapshot) => ({ id: snapshot.id, ...snapshot.data() });

export const fetchProfile = async (uid) => {
  const snapshot = await getDoc(doc(users, uid));
  return snapshot.exists() ? asUser(snapshot) : null;
};

export const findByUsername = async (username) => {
  const { docs } = await getDocs(query(users, where('username', '==', username.toLowerCase()), limit(1)));
  return docs[0] ? asUser(docs[0]) : null;
};

/** Ad ve kullanıcı adının başında arar; koleksiyonun tamamını indirmez. */
export const searchUsers = async (text) => {
  const raw = text.trim().replace(/^@/, '');
  if (!raw) return [];
  const lower = raw.toLocaleLowerCase('tr-TR');
  const capitalized = raw.charAt(0).toLocaleUpperCase('tr-TR') + raw.slice(1);
  const startsWith = (field, value) =>
    getDocs(query(users, where(field, '>=', value), where(field, '<=', `${value}\uf8ff`), limit(10)));

  const snapshots = await Promise.all([
    startsWith('username', raw.toLowerCase()),
    startsWith('searchName', lower),
    // searchName alanı olmayan eski profiller için
    startsWith('displayName', capitalized),
  ]);
  const found = new Map();
  for (const snapshot of snapshots) for (const d of snapshot.docs) found.set(d.id, asUser(d));
  return [...found.values()];
};

export const saveProfile = (uid, fields) => setDoc(doc(users, uid), {
  ...fields,
  ...(fields.displayName !== undefined
    ? { searchName: fields.displayName.toLocaleLowerCase('tr-TR') }
    : {}),
  // Eski sürüm e-postayı bu herkese açık kayda yazıyordu.
  email: deleteField(),
  updatedAt: new Date(),
}, { merge: true });

const followId = (from, to) => `${from}_${to}`;
export const isFollowing = async (from, to) => (await getDoc(doc(follows, followId(from, to)))).exists();
export const follow = (from, to) =>
  setDoc(doc(follows, followId(from, to)), { followerId: from, followingId: to, createdAt: new Date() });
export const unfollow = (from, to) => deleteDoc(doc(follows, followId(from, to)));

const SIDES = {
  followers: { match: 'followingId', pick: 'followerId' },
  following: { match: 'followerId', pick: 'followingId' },
};

export const countFollows = async (uid) => {
  const count = async (side) =>
    (await getCountFromServer(query(follows, where(SIDES[side].match, '==', uid)))).data().count;
  const [followers, following] = await Promise.all([count('followers'), count('following')]);
  return { followers, following };
};

export const fetchPeople = async (ids) => {
  const groups = [];
  for (let i = 0; i < ids.length; i += 20) groups.push(ids.slice(i, i + 20));
  const snapshots = await Promise.all(
    groups.map((group) => getDocs(query(users, where(documentId(), 'in', group), limit(20)))),
  );
  return snapshots.flatMap((s) => s.docs.map(asUser));
};

export const fetchFollowingIds = async (uid) => {
  const { docs } = await getDocs(query(follows, where('followerId', '==', uid)));
  return docs.map((d) => d.data().followingId);
};

export const fetchFollowList = async (uid, side) => {
  const { match, pick } = SIDES[side];
  const { docs } = await getDocs(query(follows, where(match, '==', uid)));
  return fetchPeople([...new Set(docs.map((d) => d.data()[pick]))]);
};

/** Profilini en son düzenleyenler; tanışma önerisi olarak gösterilir. */
export const fetchRecentPeople = async () => {
  const { docs } = await getDocs(query(users, orderBy('updatedAt', 'desc'), limit(16)));
  return docs.map(asUser);
};

const ownedBy = async (name, uid, idField) => {
  const { docs } = await getDocs(query(collection(db, name), where('uid', '==', uid)));
  return docs.map((d) => ({ ...d.data(), [idField]: d.id }));
};
export const fetchEntriesOf = (uid) => ownedBy('watchlist', uid, 'docId');
export const fetchListsOf = (uid) => ownedBy('customLists', uid, 'id');

export const fetchList = async (id) => {
  const snapshot = await getDoc(doc(db, 'customLists', id));
  return snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } : null;
};
