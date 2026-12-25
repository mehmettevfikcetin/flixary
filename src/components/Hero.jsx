import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuCheck, LuPause, LuPlay, LuPlus } from 'react-icons/lu';
import { formatScore } from '../lib/format';
import { genreName } from '../lib/genres';
import { motionAllowed } from '../lib/motion';
import { statusLabel } from '../lib/statuses';
import { imageUrl } from '../lib/tmdb';
import { useFilmColor } from '../lib/useFilmColor';
import { useFlood } from '../lib/usePage';
import { useLibrary, useUi } from '../state/contexts';

const SWIPE = 48;
const stillOf = (film) => imageUrl(film.backdrop, innerWidth * devicePixelRatio > 1000 ? 'w1280' : 'w780');

const useInView = (ref) => {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return seen;
};

/** Haftanın öne çıkanları. Kendi kendine ilerler; üzerine gelince bekler. */
export const Hero = ({ items }) => {
  const [{ index, previous }, setPlace] = useState({ index: 0, previous: null });
  const [playing, setPlaying] = useState(motionAllowed);
  const [held, setHeld] = useState(false);
  const root = useRef(null);
  const strip = useRef(null);
  const touch = useRef(null);
  const inView = useInView(root);
  const { find } = useLibrary();
  const { editEntry } = useUi();

  const film = items[index];
  const next = items[(index + 1) % items.length];
  const color = useFilmColor(film.poster);
  useFilmColor(next.poster);
  // Yeni renk okunana kadar eskisi durur; arada griye dönüp yanıp sönmez.
  const [lastColor, setLastColor] = useState(null);
  if (color && color !== lastColor) setLastColor(color);
  useFlood(color ?? lastColor);

  const go = (to) => setPlace((place) => {
    const target = (to + items.length) % items.length;
    return target === place.index ? place : { index: target, previous: place.index };
  });

  useEffect(() => { new Image().src = stillOf(next); }, [next]);

  useEffect(() => {
    const track = strip.current;
    const button = track.children[index];
    track.scrollTo({ left: button.offsetLeft - (track.clientWidth - button.offsetWidth) / 2, behavior: 'smooth' });
  }, [index]);

  const entry = find(film.id, film.type);
  const genres = film.genres.map(genreName).filter(Boolean).slice(0, 2);
  const waiting = held || !inView;

  return (
    <section
      ref={root}
      className="hero"
      aria-label="Bu hafta öne çıkanlar"
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeld(true); }}
      onPointerLeave={() => setHeld(false)}
      onFocus={(e) => { if (e.target.matches(':focus-visible')) setHeld(true); }}
      onBlur={() => setHeld(false)}
    >
      <div
        className="hero-main"
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => {
          const from = touch.current;
          touch.current = null;
          if (!from) return;
          const x = e.changedTouches[0].clientX - from.x;
          const y = e.changedTouches[0].clientY - from.y;
          if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y) * 1.4) go(index + (x < 0 ? 1 : -1));
        }}
      >
        <Link className="hero-stage" to={`/${film.type}/${film.id}`} tabIndex={-1} aria-hidden="true">
          {previous !== null && <img key={`p${previous}`} className="leaving" src={stillOf(items[previous])} alt="" />}
          <img key={`c${index}`} className="entering" src={stillOf(film)} alt="" fetchPriority="high" />
        </Link>
        <div className="hero-text" key={`${film.type}${film.id}`}>
          <h1 className={film.title.length > 28 ? 'long' : ''}>{film.title}</h1>
          <p className="meta">
            <span>{film.type === 'tv' ? 'Dizi' : 'Film'}</span>
            <span>{film.year}</span>
            {film.rating > 0 && <span>{formatScore(film.rating)} puan</span>}
            {genres.length > 0 && <span>{genres.join(', ')}</span>}
          </p>
          {film.overview && <p className="hero-overview">{film.overview}</p>}
          <div className="actions">
            <button type="button" className="button button-primary" onClick={() => editEntry(film)}>
              {entry ? <><LuCheck /> {statusLabel(entry.status)}</> : <><LuPlus /> Listeye ekle</>}
            </button>
            <Link className="button button-outline" to={`/${film.type}/${film.id}`}>Ayrıntılar</Link>
          </div>
        </div>
        <button
          type="button"
          className="icon-button hero-toggle"
          aria-label={playing ? 'Kendiliğinden geçişi durdur' : 'Kendiliğinden geçişi başlat'}
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <LuPause /> : <LuPlay />}
        </button>
      </div>
      <div className={`filmstrip ${waiting ? 'waiting' : ''}`} ref={strip}>
        {items.map((item, i) => (
          <button
            key={`${item.type}${item.id}`}
            type="button"
            aria-pressed={i === index}
            aria-label={item.title}
            onClick={() => go(i)}
          >
            <img src={imageUrl(item.backdrop, 'w300')} alt="" loading="lazy" />
            {i === index && playing && (
              // Sayaç, çubuğun kendi animasyonudur: durunca süre de durur.
              <i className="strip-progress" onAnimationEnd={() => go(index + 1)} />
            )}
          </button>
        ))}
      </div>
    </section>
  );
};
