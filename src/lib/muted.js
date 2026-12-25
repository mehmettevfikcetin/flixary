import { useSyncExternalStore } from 'react';

const KEY = 'flixary-muted';
const listeners = new Set();
const read = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { return new Set(); } };
let muted = read();

const save = (next) => {
  muted = next;
  try { localStorage.setItem(KEY, JSON.stringify([...next])); } catch { /* yalnızca bu oturumda geçerli olur */ }
  listeners.forEach((listener) => listener());
};
export const mute = (uid) => save(new Set([...muted, uid]));
export const unmute = (uid) => save(new Set([...muted].filter((id) => id !== uid)));
export const unmuteAll = () => save(new Set());

const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
/** Gönderileri bu cihazda gizlenen kişiler. */
export const useMuted = () => useSyncExternalStore(subscribe, () => muted);
