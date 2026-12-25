import {
  addDoc, collection, deleteDoc, deleteField, doc, getDoc, onSnapshot, query, runTransaction,
  updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { slimTitle, titleKey } from './activity';
import {
  buildEntry, entryFields, entryId, findEntries, listHas, listItem, toTitle, withItem, withoutItem,
} from './library';
import { fetchEntryDetails } from './tmdb';

const entryRef = (id) => doc(db, 'watchlist', id);
const noteRef = (id) => doc(db, 'watchlistNotes', id);
const listRef = (id) => doc(db, 'customLists', id);

const itemsUpdate = (items) => ({ items, itemCount: items.length, updatedAt: new Date() });

/** Kullanıcının kayıtlarını, notlarını ve listelerini canlı dinler. */
export const subscribeLibrary = (uid, onChange, onError) => {
  const mine = (name) => query(collection(db, name), where('uid', '==', uid));
  const listen = (name, map) => onSnapshot(
    mine(name),
    (snapshot) => onChange(name, snapshot.docs.map(map)),
    (error) => onError(name, error),
  );
  const stops = [
    listen('watchlist', (d) => ({ ...d.data(), docId: d.id })),
    listen('customLists', (d) => ({ ...d.data(), id: d.id })),
    listen('watchlistNotes', (d) => ({ ...d.data(), id: d.id })),
    onSnapshot(
      doc(db, 'users', uid),
      (snapshot) => onChange('profile', { ...snapshot.data(), id: uid, saved: snapshot.exists() }),
      (error) => onError('profile', error),
    ),
  ];
  return () => stops.forEach((stop) => stop());
};

/**
 * note: { text, isPublic, spoiler }. Yalnızca herkese açık notlara yapımın
 * künyesi eklenir. exists: olmayan bir notu silmeye çalışmak kurallara takılır.
 */
const writeNote = (writer, uid, id, note, title, rating, exists = false) => {
  const text = note?.text?.trim();
  if (!text) {
    if (exists) writer.delete(noteRef(id));
    return;
  }
  writer.set(noteRef(id), {
    uid,
    text,
    isPublic: !!note.isPublic,
    ...(note.isPublic
      ? { spoiler: !!note.spoiler, titleKey: titleKey(title), title: slimTitle(title), rating: rating || null }
      : {}),
    updatedAt: new Date(),
  });
};
const noteOf = (form) => ({ text: form.note, isPublic: form.notePublic, spoiler: form.noteSpoiler });

const syncLists = (writer, lists, title, listIds) => {
  if (!listIds) return;
  for (const list of lists) {
    const has = listHas(list, title.id, title.type);
    const wanted = listIds.includes(list.id);
    if (wanted && !has) {
      writer.update(listRef(list.id), itemsUpdate(withItem(list.items, listItem(title, new Date()))));
    } else if (!wanted && has) {
      writer.update(listRef(list.id), itemsUpdate(withoutItem(list.items, title.id, title.type)));
    }
  }
};

export class AlreadyInLibraryError extends Error {}

export const addEntry = async ({ uid, entries, lists, title, form }) => {
  if (findEntries(entries, title.id, title.type).length) throw new AlreadyInLibraryError();

  const details = await fetchEntryDetails(title.type, title.id);
  const id = entryId(uid, title.id, title.type);
  const entry = buildEntry({
    uid,
    title: title.genres?.length ? title : { ...title, genres: details?.genres ?? [] },
    details,
    form,
    now: new Date(),
  });

  // Kimlik yapımdan türetilir: iki sekmeden aynı anda eklense de tek kayıt oluşur.
  await runTransaction(db, async (transaction) => {
    if ((await transaction.get(entryRef(id))).exists()) throw new AlreadyInLibraryError();
    transaction.set(entryRef(id), entry);
    writeNote(transaction, uid, id, noteOf(form), title, form.userRating);
    syncLists(transaction, lists, title, form.listIds);
  });
  return { id, entry };
};

export const saveEntry = async ({ uid, entry, lists, notes, title, form, details }) => {
  const batch = writeBatch(db);
  const known = {
    mediaType: entry.mediaType,
    episodeCount: details?.episodeCount || entry.episodeCount || null,
  };
  const update = { ...entryFields(form, known), updatedAt: new Date() };
  if (details?.episodeCount && details.episodeCount !== entry.episodeCount) {
    update.episodeCount = details.episodeCount;
    update.seasonCount = details.seasonCount ?? null;
  }
  // Eski kayıtlarda not herkese açık belgede duruyordu.
  if ('notes' in entry) update.notes = deleteField();
  batch.update(entryRef(entry.docId), update);
  writeNote(batch, uid, entry.docId, noteOf(form), title, form.userRating, entry.docId in notes);
  syncLists(batch, lists, title, form.listIds);
  await batch.commit();
  return update;
};

export const patchEntry = (entry, fields) =>
  updateDoc(entryRef(entry.docId), {
    ...fields,
    ...('notes' in entry ? { notes: deleteField() } : {}),
    updatedAt: new Date(),
  });

/**
 * Yapımı ana listeden ve bütün özel listelerden kaldırır.
 * Geri almak için çağrılacak fonksiyonu döndürür.
 */
export const removeTitle = async ({ uid, entries, lists, notes, tmdbId, mediaType }) => {
  const removed = findEntries(entries, tmdbId, mediaType);
  const touched = lists.filter((l) => listHas(l, tmdbId, mediaType));

  const batch = writeBatch(db);
  for (const entry of removed) {
    batch.delete(entryRef(entry.docId));
    if (notes[entry.docId]) batch.delete(noteRef(entry.docId));
  }
  for (const list of touched) {
    batch.update(listRef(list.id), itemsUpdate(withoutItem(list.items, tmdbId, mediaType)));
  }
  await batch.commit();

  return async () => {
    const undo = writeBatch(db);
    for (const { docId, notes: legacyNote, ...data } of removed) {
      undo.set(entryRef(docId), data);
      writeNote(undo, uid, docId, notes[docId] ?? { text: legacyNote }, toTitle(data), data.userRating);
    }
    for (const list of touched) undo.update(listRef(list.id), itemsUpdate(list.items));
    await undo.commit();
  };
};

/* Özel listeler */

export const createList = async (uid, { name, description, color, items = [], copiedFrom }) => {
  const ref = await addDoc(collection(db, 'customLists'), {
    uid,
    name: name.trim(),
    description: description?.trim() ?? '',
    color,
    items,
    itemCount: items.length,
    ...(copiedFrom ? { copiedFrom } : {}),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return ref.id;
};

export const updateList = (id, { name, description, color }) =>
  updateDoc(listRef(id), { name: name.trim(), description: description?.trim() ?? '', color, updatedAt: new Date() });

export const deleteList = async (list) => {
  await deleteDoc(listRef(list.id));
  return () => {
    const { id, ...data } = list;
    const batch = writeBatch(db);
    batch.set(listRef(id), data);
    return batch.commit();
  };
};

export const setListMembership = async (lists, title, listIds) => {
  const batch = writeBatch(db);
  syncLists(batch, lists, title, listIds);
  await batch.commit();
};

export const removeFromList = async (list, tmdbId, mediaType) => {
  await updateDoc(listRef(list.id), itemsUpdate(withoutItem(list.items, tmdbId, mediaType)));
  return () => updateDoc(listRef(list.id), itemsUpdate(list.items));
};

/**
 * Eski sürümün herkese açık belgelere yazdığı kişisel verileri taşır:
 * notlar yalnızca sahibinin okuyabildiği koleksiyona gider, e-posta silinir.
 */
export const moveLegacyPrivateData = async (uid, entries) => {
  const profile = await getDoc(doc(db, 'users', uid));
  if (profile.exists() && 'email' in profile.data()) {
    await updateDoc(profile.ref, { email: deleteField() });
  }
  const legacy = entries.filter((e) => 'notes' in e);
  for (let i = 0; i < legacy.length; i += 200) {
    const batch = writeBatch(db);
    for (const entry of legacy.slice(i, i + 200)) {
      if (entry.notes?.trim()) writeNote(batch, uid, entry.docId, { text: entry.notes.slice(0, 2000) });
      batch.update(entryRef(entry.docId), { notes: deleteField() });
    }
    await batch.commit();
  }
};
