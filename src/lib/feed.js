import { useEffect, useRef, useSyncExternalStore } from 'react';
import { FEED_PAGE, fetchFeed } from './community';

/* Yüklenen akışlar bellekte kalır: geri dönünce hemen açılır, bir gönderideki
   beğeni göründüğü her yerde değişir. */
const feeds = new Map();
const listeners = new Set();
const EMPTY = { posts: null, done: false, busy: false, error: null, at: 0, source: null };
const FRESH = 45000;

const announce = () => listeners.forEach((listener) => listener());
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const change = (key, patch) => {
  feeds.set(key, { ...(feeds.get(key) ?? EMPTY), ...patch });
  announce();
};
const everywhere = (update) => {
  for (const [key, feed] of feeds) if (feed.posts) feeds.set(key, { ...feed, posts: update(feed.posts, feed.source) });
  announce();
};

const belongs = (post, source) => {
  if (source.uids) return source.uids.includes(post.uid);
  if (source.titleKey) return post.titleKey === source.titleKey;
  if (source.topic) return post.topic === source.topic;
  return source.uid ? post.uid === source.uid : true;
};

export const updatePost = (id, patch) => everywhere((posts) => posts.map((p) => (p.id === id ? { ...p, ...patch } : p)));
export const dropPost = (id) => everywhere((posts) => posts.filter((p) => p.id !== id));
export const addPost = (post) => everywhere((posts, source) => (belongs(post, source) ? [post, ...posts] : posts));

const refresh = async (key, source) => {
  const feed = feeds.get(key) ?? EMPTY;
  if (feed.busy || (feed.posts && Date.now() - feed.at < FRESH)) return;
  change(key, { busy: true, error: null, source });
  try {
    const fresh = await fetchFeed(source);
    const old = feeds.get(key).posts ?? [];
    const seen = new Set(fresh.map((p) => p.id));
    // Arada kaçırılan gönderi kalmasın diye yalnızca kesişen sayfalar birleşir.
    const joined = old.some((p) => seen.has(p.id));
    const last = fresh.at(-1)?.id ?? '';
    change(key, {
      posts: joined ? [...fresh, ...old.filter((p) => !seen.has(p.id) && p.id > last)] : fresh,
      done: joined ? feeds.get(key).done : fresh.length < FEED_PAGE,
      busy: false,
      at: Date.now(),
    });
  } catch (error) {
    console.error('Akış okunamadı:', error);
    change(key, { busy: false, error });
  }
};

const extend = async (key) => {
  const { posts, busy, done, source } = feeds.get(key) ?? EMPTY;
  if (busy || done || !posts?.length) return;
  change(key, { busy: true, error: null });
  try {
    const next = await fetchFeed(source, posts.at(-1).id);
    const seen = new Set(feeds.get(key).posts.map((p) => p.id));
    change(key, {
      posts: [...feeds.get(key).posts, ...next.filter((p) => !seen.has(p.id))], done: next.length < FEED_PAGE, busy: false,
    });
  } catch (error) {
    console.error('Akışın devamı okunamadı:', error);
    change(key, { busy: false, error });
  }
};

/** key null ise yüklenmez. source: { uids } | { titleKey } | { topic } | { uid } | {} */
export const useFeed = (key, source) => {
  const feed = useSyncExternalStore(subscribe, () => (key ? feeds.get(key) : null)) ?? EMPTY;
  const latest = useRef(source);
  useEffect(() => { latest.current = source; });
  useEffect(() => { if (key) refresh(key, latest.current); }, [key]);
  return {
    ...feed,
    hasMore: !!feed.posts && !feed.done,
    more: () => extend(key),
    retry: () => (feed.posts?.length ? extend(key) : refresh(key, source)),
  };
};
