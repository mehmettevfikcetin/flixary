import { useCallback, useEffect, useRef, useState } from 'react';

/** key değiştikçe yükler. Eski isteği iptal eder, eski sonucu göstermez. */
export const useAsync = (load, key) => {
  const [state, setState] = useState({ key: undefined, data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(load);
  useEffect(() => { latest.current = load; });

  useEffect(() => {
    if (key === null) return undefined;
    const controller = new AbortController();
    const settle = (next) => {
      if (!controller.signal.aborted) setState({ key, data: null, error: null, ...next });
    };
    latest.current(controller.signal).then((data) => settle({ data }), (error) => settle({ error }));
    return () => controller.abort();
  }, [key, attempt]);

  const retry = useCallback(() => {
    setState({ key: undefined, data: null, error: null });
    setAttempt((n) => n + 1);
  }, []);

  const current = state.key === key;
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: key !== null && !current,
    retry,
  };
};

const EMPTY = { key: undefined, items: [], page: 0, totalPages: 1, totalResults: 0, busy: false, error: null };
const itemKey = (item) => `${item.type}:${item.id}`;

/* Geri tuşuyla dönülen liste, yüklenmiş bütün sayfalarıyla hemen açılır. */
const KEPT = 8;
const kept = new Map();
const keep = (state) => {
  kept.delete(state.key);
  kept.set(state.key, state);
  if (kept.size > KEPT) kept.delete(kept.keys().next().value);
};

/** Sayfa sayfa yüklenen listeler. load(page, signal) → { items, totalPages } */
export const usePages = (load, key) => {
  const [state, setState] = useState(EMPTY);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(load);
  const controller = useRef(null);
  useEffect(() => { latest.current = load; });
  useEffect(() => { if (state.key && state.page > 0 && !state.busy && !state.error) keep(state); }, [state]);

  const known = state.key === key ? state : kept.get(key);
  const view = known ?? EMPTY;
  const hasMore = view.page < view.totalPages;

  const run = useCallback((page, base) => {
    const { signal } = controller.current;
    latest.current(page, signal).then(
      (result) => {
        if (signal.aborted) return;
        const seen = new Set(base.items.map(itemKey));
        setState({
          key,
          items: [...base.items, ...result.items.filter((i) => !seen.has(itemKey(i)) && seen.add(itemKey(i)))],
          page,
          totalPages: result.totalPages,
          totalResults: result.totalResults ?? 0,
          busy: false,
          error: null,
        });
      },
      (error) => { if (!signal.aborted) setState({ ...base, key, busy: false, error }); },
    );
  }, [key]);

  useEffect(() => {
    if (key === null) return undefined;
    controller.current = new AbortController();
    if (!kept.has(key)) run(1, EMPTY);
    return () => controller.current.abort();
  }, [key, attempt, run]);

  const next = () => {
    setState({ ...view, busy: true, error: null });
    run(view.page + 1, view);
  };
  const more = () => { if (known && !view.busy && hasMore) next(); };
  const retry = () => {
    if (view.page > 0) { next(); return; }
    setState(EMPTY);
    setAttempt((n) => n + 1);
  };

  return { ...view, loading: key !== null && !known, hasMore, more, retry };
};
