import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuChevronLeft, LuChevronRight, LuPlus } from 'react-icons/lu';
import { formatRating, formatScore } from '../lib/format';
import { statusLabel } from '../lib/statuses';
import { useLibrary, useUi } from '../state/contexts';
import { Poster } from './Basics';

/** Afiş kartı. entry verilmezse kullanıcının kendi listesine bakılır. */
export const TitleCard = ({ title, caption, sizes }) => {
  const { find } = useLibrary();
  const { editEntry } = useUi();
  const entry = find(title.id, title.type);
  const year = title.year ?? title.date?.slice(0, 4);

  return (
    <article className="title-card">
      <Link to={`/${title.type}/${title.id}`}>
        <Poster path={title.poster} title={title.title} sizes={sizes} />
        <h3>{title.title}</h3>
        <span className="title-meta">
          {caption ?? (
            <>
              {year && <span>{year}</span>}
              {title.rating > 0 && <span>{formatScore(title.rating)}</span>}
            </>
          )}
        </span>
      </Link>
      <button
        type="button"
        className={`card-action ${entry ? 'has-status' : ''}`}
        data-status={entry?.status}
        aria-label={entry ? `${title.title}: ${statusLabel(entry.status)}. Kaydı düzenle` : `${title.title} yapımını listeye ekle`}
        onClick={() => editEntry(title)}
      >
        {entry ? (entry.userRating ? formatRating(entry.userRating) : <i />) : <LuPlus />}
      </button>
    </article>
  );
};

/** Yatay kaydırılan bölüm. */
export const Shelf = ({ heading, link, linkLabel = 'Tümü', children, className = '' }) => {
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const start = el.scrollLeft < 8;
    const end = el.scrollLeft + el.clientWidth > el.scrollWidth - 8;
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [measure]);

  const move = (direction) =>
    track.current.scrollBy({ left: direction * track.current.clientWidth * 0.85, behavior: 'smooth' });

  return (
    <section className={`shelf ${className}`}>
      <header className="section-head">
        <h2>{heading}</h2>
        {link && <Link to={link}>{linkLabel}</Link>}
        <div className="shelf-arrows">
          <button type="button" className="icon-button" aria-label="Geri kaydır" disabled={edges.start} onClick={() => move(-1)}><LuChevronLeft /></button>
          <button type="button" className="icon-button" aria-label="İleri kaydır" disabled={edges.end} onClick={() => move(1)}><LuChevronRight /></button>
        </div>
      </header>
      <div className="shelf-track" ref={track} onScroll={measure}>{children}</div>
    </section>
  );
};

/** Ekrana yaklaşınca sıradaki sayfayı ister. */
export const LoadMore = ({ pages }) => {
  const { more, hasMore, busy, error, retry } = pages;
  const ref = useRef(null);
  const load = useRef(more);
  useEffect(() => { load.current = more; });
  useEffect(() => {
    if (!hasMore || error || busy) return undefined;
    const observer = new IntersectionObserver(([e]) => { if (e.isIntersecting) load.current(); }, { rootMargin: '600px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [hasMore, error, busy]);

  return (
    <div className="load-more" ref={ref}>
      {error && <><span>Devamı yüklenemedi.</span><button type="button" className="button" onClick={retry}>Tekrar dene</button></>}
      {!error && hasMore && (
        <button type="button" className="button button-quiet" onClick={more} disabled={busy}>
          {busy ? 'Yükleniyor' : 'Daha fazla göster'}
        </button>
      )}
    </div>
  );
};
