import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LuSearch, LuX } from 'react-icons/lu';
import { statusLabel } from '../lib/statuses';
import { fetchTitles } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { useLibrary } from '../state/contexts';
import { Loading, Poster } from './Basics';

const KIND = { movie: 'Film', tv: 'Dizi', person: 'Kişi' };
const pause = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); });
});

export const SearchPalette = ({ onClose }) => {
  const navigate = useNavigate();
  const { find } = useLibrary();
  const dialog = useRef(null);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const term = useDeferredValue(text.trim());

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);

  const { data, loading, error } = useAsync(async (signal) => {
    await pause(220, signal);
    return fetchTitles('/search/multi', { query: term }, null, signal);
  }, term.length > 1 ? `palette:${term}` : null);

  const results = data?.items.filter((i) => i.type !== 'person' || i.poster).slice(0, 8) ?? [];
  const go = (path) => { onClose(); navigate(path); };
  const openResult = (item) => go(`/${item.type}/${item.id}`);
  const allPath = `/search?q=${encodeURIComponent(text.trim())}`;

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + results.length + 1) % (results.length + 1));
    }
  };

  return (
    <dialog
      ref={dialog}
      className="dialog palette"
      aria-label="Ara"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === dialog.current) onClose(); }}
    >
      <form
        className="palette-body"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (results[active]) openResult(results[active]);
          else if (text.trim()) go(allPath);
        }}
      >
        <div className="palette-input">
          <LuSearch aria-hidden="true" />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoFocus
            autoComplete="off"
            aria-label="Film, dizi veya kişi ara"
            aria-controls="palette-results"
            placeholder="Film, dizi veya kişi ara"
            value={text}
            onChange={(e) => { setText(e.target.value); setActive(0); }}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="icon-button" aria-label="Kapat" onClick={onClose}><LuX /></button>
        </div>
        <div id="palette-results" className="palette-results" aria-live="polite">
          {loading && <Loading label="Aranıyor" />}
          {error && <p className="palette-message">Arama yapılamadı. Bağlantını kontrol edip tekrar dene.</p>}
          {data && results.length === 0 && <p className="palette-message">“{term}” için sonuç bulunamadı.</p>}
          {results.map((item, index) => {
            const entry = item.type !== 'person' && find(item.id, item.type);
            return (
              <button
                key={`${item.type}:${item.id}`}
                type="button"
                className={`palette-item ${index === active ? 'active' : ''}`}
                onClick={() => openResult(item)}
                onPointerMove={() => setActive(index)}
              >
                <Poster path={item.poster} title="" size="w92" eager />
                <span>
                  <strong>{item.title}</strong>
                  <span className="muted">{[KIND[item.type], item.year].filter(Boolean).join(', ')}</span>
                </span>
                {entry && <span className="status-tag" data-status={entry.status}>{statusLabel(entry.status)}</span>}
              </button>
            );
          })}
          {results.length > 0 && (
            <button
              type="button"
              className={`palette-item palette-all ${active === results.length ? 'active' : ''}`}
              onClick={() => go(allPath)}
              onPointerMove={() => setActive(results.length)}
            >
              Tüm sonuçları gör
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
};
