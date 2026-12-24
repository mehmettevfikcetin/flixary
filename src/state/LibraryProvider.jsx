import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { showToast } from '../lib/toast';
import { findEntry, progressUpdate } from '../lib/library';
import * as store from '../lib/store';
import { LibraryContext, useAuth } from './contexts';

const EMPTY = { uid: null, watchlist: null, customLists: null, watchlistNotes: null, failed: false };
const NONE = [];

export const LibraryProvider = ({ children }) => {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [data, setData] = useState(EMPTY);
  const moved = useRef(null);

  useEffect(() => {
    if (!uid) return undefined;
    const merge = (patch) => setData((prev) => ({ ...(prev.uid === uid ? prev : EMPTY), uid, ...patch }));
    return store.subscribeLibrary(
      uid,
      (name, value) => merge({ [name]: value }),
      (name, error) => {
        console.error(`${name} okunamadı:`, error);
        merge({ [name]: NONE, ...(name === 'watchlist' ? { failed: true } : {}) });
      },
    );
  }, [uid]);

  const mine = uid && data.uid === uid ? data : EMPTY;
  const entries = mine.watchlist ?? NONE;
  const lists = mine.customLists ?? NONE;
  const ready = !!(mine.watchlist && mine.customLists && mine.watchlistNotes);

  const notes = useMemo(
    () => Object.fromEntries((mine.watchlistNotes ?? NONE).map((n) => [n.id, n.text])),
    [mine.watchlistNotes],
  );

  // Her oturumda bir kez, eski sürümden kalan kişisel verileri taşı.
  useEffect(() => {
    if (!ready || mine.failed || moved.current === uid) return;
    moved.current = uid;
    store.moveLegacyPrivateData(uid, entries).catch((error) => {
      console.error('Eski kişisel veriler taşınamadı:', error);
    });
  }, [ready, mine.failed, uid, entries]);

  const find = useCallback((id, type) => findEntry(entries, id, type), [entries]);

  const value = useMemo(() => {
    const context = { uid, entries, lists, notes };

    /** İşlemi çalıştırır, sonucu bildirir; başarılıysa true döner. */
    const attempt = async (work, failure) => {
      try {
        await work();
        return true;
      } catch (error) {
        console.error(failure, error);
        showToast(failure, 'error');
        return false;
      }
    };

    const undoable = (message, undo) => showToast(message, 'success', {
      label: 'Geri al',
      run: () => attempt(undo, 'Geri alınamadı. Bağlantını kontrol edip tekrar dene.'),
    });

    return {
      ...context,
      ready: ready || !uid,
      failed: mine.failed,
      find,
      noteFor: (entry) => (entry ? notes[entry.docId] ?? entry.notes ?? '' : ''),

      add: async (title, form) => {
        try {
          await store.addEntry({ ...context, title, form });
          showToast(`${title.title} listene eklendi.`);
          return true;
        } catch (error) {
          if (error instanceof store.AlreadyInLibraryError) {
            showToast(`${title.title} zaten listende.`, 'info');
            return true;
          }
          console.error('Ekleme hatası:', error);
          showToast('Eklenemedi. Bağlantını kontrol edip tekrar dene.', 'error');
          return false;
        }
      },

      save: (entry, title, form, details) => attempt(async () => {
        await store.saveEntry({ ...context, entry, title, form, details });
        showToast('Değişiklikler kaydedildi.');
      }, 'Kaydedilemedi. Bağlantını kontrol edip tekrar dene.'),

      patch: (entry, fields, message) => attempt(async () => {
        await store.patchEntry(entry, fields);
        if (message) showToast(message);
      }, 'Kaydedilemedi. Bağlantını kontrol edip tekrar dene.'),

      setProgress: (entry, progress) => attempt(async () => {
        const update = progressUpdate(entry, progress);
        const before = {
          progress: entry.progress ?? 0,
          status: entry.status,
          startDate: entry.startDate ?? null,
          endDate: entry.endDate ?? null,
        };
        await store.patchEntry(entry, { ...update, episodeCount: entry.episodeCount ?? null });
        const message = update.status === 'completed'
          ? `${entry.title} bitti, izlediklerine taşındı.`
          : `${entry.title}: ${update.progress} bölüm izlendi.`;
        undoable(message, () => store.patchEntry(entry, before));
      }, 'İlerleme kaydedilemedi. Bağlantını kontrol edip tekrar dene.'),

      remove: (title) => attempt(async () => {
        const undo = await store.removeTitle({ ...context, tmdbId: title.id, mediaType: title.type });
        undoable(`${title.title} listenden kaldırıldı.`, undo);
      }, 'Kaldırılamadı. Bağlantını kontrol edip tekrar dene.'),

      createList: async (fields) => {
        try {
          const id = await store.createList(uid, fields);
          showToast(`“${fields.name.trim()}” listesi oluşturuldu.`);
          return id;
        } catch (error) {
          console.error('Liste oluşturulamadı:', error);
          showToast('Liste oluşturulamadı. Bağlantını kontrol edip tekrar dene.', 'error');
          return null;
        }
      },

      updateList: (id, fields) => attempt(async () => {
        await store.updateList(id, fields);
        showToast('Liste güncellendi.');
      }, 'Liste güncellenemedi. Bağlantını kontrol edip tekrar dene.'),

      deleteList: (list) => attempt(async () => {
        undoable(`“${list.name}” listesi silindi.`, await store.deleteList(list));
      }, 'Liste silinemedi. Bağlantını kontrol edip tekrar dene.'),

      setLists: (title, listIds) => attempt(async () => {
        await store.setListMembership(lists, title, listIds);
        showToast('Listeler güncellendi.');
      }, 'Listeler güncellenemedi. Bağlantını kontrol edip tekrar dene.'),

      removeFromList: (list, title) => attempt(async () => {
        undoable(`${title.title}, “${list.name}” listesinden çıkarıldı.`, await store.removeFromList(list, title.id, title.type));
      }, 'Listeden çıkarılamadı. Bağlantını kontrol edip tekrar dene.'),
    };
  }, [uid, entries, lists, notes, ready, mine.failed, find]);

  return <LibraryContext value={value}>{children}</LibraryContext>;
};
