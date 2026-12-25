import { useEffect, useSyncExternalStore } from 'react';
import { notifyFollow } from '../lib/community';
import { fetchFollowingIds, follow, unfollow } from '../lib/users';
import { useAuth } from './contexts';

let state = { uid: null, ids: null };
const listeners = new Set();
const change = (next) => { state = next; listeners.forEach((listener) => listener()); };
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

const load = (uid) => {
  if (state.uid === uid) return;
  change({ uid, ids: null });
  fetchFollowingIds(uid).then(
    (ids) => { if (state.uid === uid) change({ uid, ids: new Set(ids) }); },
    (error) => {
      console.error('Takip listesi okunamadı:', error);
      if (state.uid === uid) change({ uid: null, ids: null });
    },
  );
};

/** Takip ettiklerin; oturumda bir kez okunur. ids yüklenene kadar null. */
export const useFollowing = () => {
  const { user } = useAuth();
  const uid = user?.uid;
  const current = useSyncExternalStore(subscribe, () => state);
  useEffect(() => { if (uid) load(uid); }, [uid]);
  const ids = uid && current.uid === uid ? current.ids : null;
  return {
    ids,
    toggle: async (target) => {
      const following = ids.has(target);
      await (following ? unfollow : follow)(uid, target);
      const next = new Set(state.ids);
      if (following) next.delete(target); else next.add(target);
      change({ uid, ids: next });
      if (!following) notifyFollow(uid, target);
      return !following;
    },
  };
};
