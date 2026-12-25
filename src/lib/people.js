import { useEffect, useSyncExternalStore } from 'react';
import { fetchPeople } from './users';

/* Akıştaki kişiler tek tek değil, aynı anda istenenler birlikte okunur. */
const people = new Map();
const waiting = new Set();
const listeners = new Set();
let timer = null;

const announce = () => listeners.forEach((listener) => listener());
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

export const rememberPeople = (users) => {
  users.forEach((u) => people.set(u.id, u));
  announce();
};

const load = async () => {
  timer = null;
  const ids = [...waiting];
  waiting.clear();
  try {
    const found = new Map((await fetchPeople(ids)).map((u) => [u.id, u]));
    rememberPeople(ids.map((id) => found.get(id) ?? { id, displayName: 'Kullanıcı' }));
  } catch (error) {
    console.error('Kişiler okunamadı:', error);
  }
};

const ask = (uid) => {
  if (!uid || people.has(uid) || waiting.has(uid)) return;
  waiting.add(uid);
  timer ??= setTimeout(load, 30);
};

/** Yüklenene kadar yalnızca kimliği olan bir kişi döner. */
export const usePerson = (uid) => {
  const person = useSyncExternalStore(subscribe, () => people.get(uid));
  useEffect(() => ask(uid), [uid]);
  return person ?? { id: uid, loading: true };
};

export const profilePath = (person) => (person.username ? `/u/${person.username}` : `/user/${person.id}`);
