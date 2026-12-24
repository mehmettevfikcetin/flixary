import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails, assertSucceeds, initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit, query, setDoc, updateDoc, where,
} from 'firebase/firestore';

let env;
const as = (uid) => env.authenticatedContext(uid).firestore();
const guest = () => env.unauthenticatedContext().firestore();
const seed = (write) => env.withSecurityRulesDisabled((ctx) => write(ctx.firestore()));

const entry = (uid, extra = {}) => ({
  uid, tmdbId: 603, mediaType: 'movie', title: 'The Matrix', status: 'completed', ...extra,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-flixary-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await seed(async (db) => {
    await setDoc(doc(db, 'users/ada'), { displayName: 'Ada', username: 'ada' });
    await setDoc(doc(db, 'users/gizli'), { displayName: 'Gizli', username: 'gizli', isPrivate: true });
    await setDoc(doc(db, 'watchlist/ada1'), entry('ada'));
    await setDoc(doc(db, 'watchlist/gizli1'), entry('gizli'));
    await setDoc(doc(db, 'watchlist/profilsiz1'), entry('profilsiz'));
    await setDoc(doc(db, 'watchlistNotes/ada1'), { uid: 'ada', text: 'özel not' });
    await setDoc(doc(db, 'customLists/ada-liste'), { uid: 'ada', name: 'Favoriler', items: [] });
    await setDoc(doc(db, 'customLists/gizli-liste'), { uid: 'gizli', name: 'Gizli', items: [] });
  });
});

const listOf = (db, name, uid) => getDocs(query(collection(db, name), where('uid', '==', uid)));

describe('users', () => {
  it('misafir tek bir profili açabilir ama koleksiyonu toptan indiremez', async () => {
    await assertSucceeds(getDoc(doc(guest(), 'users/ada')));
    await assertFails(getDocs(collection(guest(), 'users')));
    await assertFails(getDocs(query(collection(guest(), 'users'), limit(500))));
    await assertSucceeds(getDocs(query(collection(guest(), 'users'), where('username', '==', 'ada'), limit(1))));
  });

  it('profile e-posta yazılamaz', async () => {
    await assertFails(setDoc(doc(as('ada'), 'users/ada'), { email: 'ada@example.com' }, { merge: true }));
    await assertSucceeds(setDoc(doc(as('ada'), 'users/ada'), { bio: 'Merhaba' }, { merge: true }));
  });

  it('eskiden e-posta yazılmış profil, alan silinerek güncellenebilir', async () => {
    await seed((db) => setDoc(doc(db, 'users/eski'), { displayName: 'Eski', email: 'eski@example.com' }));
    await assertFails(updateDoc(doc(as('eski'), 'users/eski'), { bio: 'x' }));
    await assertSucceeds(updateDoc(doc(as('eski'), 'users/eski'), { bio: 'x', email: deleteField() }));
  });

  it('başkasının profili değiştirilemez, geçersiz kullanıcı adı reddedilir', async () => {
    await assertFails(setDoc(doc(as('kotu'), 'users/ada'), { bio: 'x' }, { merge: true }));
    await assertFails(setDoc(doc(as('ada'), 'users/ada'), { username: 'A B' }, { merge: true }));
  });
});

describe('watchlist', () => {
  it('açık ve profilsiz kullanıcıların listesi misafire açık', async () => {
    expect((await assertSucceeds(listOf(guest(), 'watchlist', 'ada'))).size).toBe(1);
    expect((await assertSucceeds(listOf(guest(), 'watchlist', 'profilsiz'))).size).toBe(1);
  });

  it('gizli profilin listesini yalnızca sahibi görür', async () => {
    await assertFails(listOf(guest(), 'watchlist', 'gizli'));
    await assertFails(listOf(as('ada'), 'watchlist', 'gizli'));
    await assertFails(getDoc(doc(as('ada'), 'watchlist/gizli1')));
    await assertSucceeds(listOf(as('gizli'), 'watchlist', 'gizli'));
  });

  it('yalnızca kendi adına kayıt eklenir', async () => {
    await assertSucceeds(setDoc(doc(as('ada'), 'watchlist/yeni'), entry('ada')));
    await assertFails(setDoc(doc(as('kotu'), 'watchlist/yeni2'), entry('ada')));
    await assertFails(setDoc(doc(guest(), 'watchlist/yeni3'), entry('ada')));
  });

  it('kayıt başka bir kullanıcıya geçirilemez', async () => {
    await assertFails(updateDoc(doc(as('ada'), 'watchlist/ada1'), { uid: 'gizli' }));
    await assertFails(updateDoc(doc(as('kotu'), 'watchlist/ada1'), { status: 'dropped' }));
    await assertFails(deleteDoc(doc(as('kotu'), 'watchlist/ada1')));
    await assertSucceeds(updateDoc(doc(as('ada'), 'watchlist/ada1'), { status: 'dropped' }));
  });

  it('not, herkese açık kayda yazılamaz', async () => {
    await assertFails(updateDoc(doc(as('ada'), 'watchlist/ada1'), { notes: 'özel' }));
    await seed((db) => setDoc(doc(db, 'watchlist/eski'), entry('ada', { notes: 'eski not' })));
    await assertSucceeds(updateDoc(doc(as('ada'), 'watchlist/eski'), { notes: deleteField() }));
  });

  it('henüz olmayan kayda bakılabilir', async () => {
    await assertSucceeds(getDoc(doc(as('ada'), 'watchlist/yok')));
  });
});

describe('watchlistNotes', () => {
  it('notu yalnızca sahibi okur ve yazar', async () => {
    await assertSucceeds(listOf(as('ada'), 'watchlistNotes', 'ada'));
    await assertFails(listOf(guest(), 'watchlistNotes', 'ada'));
    await assertFails(getDoc(doc(as('kotu'), 'watchlistNotes/ada1')));
    await assertSucceeds(setDoc(doc(as('ada'), 'watchlistNotes/ada1'), { uid: 'ada', text: 'yeni' }));
    await assertFails(setDoc(doc(as('kotu'), 'watchlistNotes/ada1'), { uid: 'kotu', text: 'x' }));
  });
});

describe('customLists', () => {
  it('açık liste okunur, yalnızca sahibi değiştirir', async () => {
    await assertSucceeds(getDoc(doc(guest(), 'customLists/ada-liste')));
    await assertFails(getDoc(doc(guest(), 'customLists/gizli-liste')));
    await assertFails(updateDoc(doc(as('kotu'), 'customLists/ada-liste'), { name: 'x' }));
    await assertFails(updateDoc(doc(as('ada'), 'customLists/ada-liste'), { uid: 'kotu' }));
    await assertSucceeds(updateDoc(doc(as('ada'), 'customLists/ada-liste'), { name: 'Yeni ad' }));
  });
});

describe('follows', () => {
  it('yalnızca kendi adına takip edilir ve bırakılır', async () => {
    const follow = { followerId: 'ada', followingId: 'gizli' };
    await assertSucceeds(setDoc(doc(as('ada'), 'follows/ada_gizli'), follow));
    await assertFails(setDoc(doc(as('ada'), 'follows/rastgele'), follow));
    await assertFails(setDoc(doc(as('kotu'), 'follows/ada_x'), { followerId: 'ada', followingId: 'x' }));
    await assertFails(deleteDoc(doc(as('kotu'), 'follows/ada_gizli')));
    await assertSucceeds(deleteDoc(doc(as('ada'), 'follows/ada_gizli')));
  });
});
