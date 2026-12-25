import { useCallback, useEffect, useRef, useState } from 'react';
import { LuDownload, LuPause, LuPlay, LuShare2, LuX } from 'react-icons/lu';
import { formatDay, formatNumber, formatRating } from '../lib/format';
import { motionAllowed } from '../lib/motion';
import { imageUrl } from '../lib/tmdb';
import { showToast } from '../lib/toast';
import { filmStyle, useFilmColor } from '../lib/useFilmColor';
import { drawYearCard } from '../lib/yearCard';
import { yearStory } from '../lib/yearStory';
import { Loading } from './Basics';

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2026, i, 1).toLocaleDateString('tr-TR', { month: 'long' }));

const Counter = ({ to }) => {
  const [value, setValue] = useState(motionAllowed() ? 0 : to);
  useEffect(() => {
    if (!motionAllowed()) return undefined;
    const began = performance.now();
    let frame = 0;
    const step = (now) => {
      const t = Math.min(1, (now - began) / 1500);
      setValue(Math.round(to * (1 - (1 - t) ** 4)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <span className="story-number">{formatNumber(value)}</span>;
};

const Poster = ({ entry, size = 'w342', ...props }) => (
  <img src={imageUrl(entry.poster, size)} alt={entry.title} {...props} />
);

/** Az yapım varsa afişler, ekranı dolduracak kadar yinelenir. */
const wallOf = (finished) => {
  const posters = finished.filter((e) => e.poster);
  return posters.length ? Array.from({ length: 40 }, (_, i) => posters[i % posters.length]) : [];
};

const Intro = ({ s, name }) => (
  <div className="story-intro">
    <div className="story-wall" aria-hidden="true">
      {wallOf(s.finished).map((e, i) => <Poster key={i} entry={e} size="w185" style={{ '--i': i }} />)}
    </div>
    <p>{name}, yılın filmi hazır.</p>
    <h2>{s.year}</h2>
  </div>
);

const Count = ({ s }) => {
  const parts = [s.movies && `${s.movies} film`, s.series && `${s.series} dizi`, s.episodes && `${formatNumber(s.episodes)} bölüm`].filter(Boolean);
  return (
    <div>
      <p>Bu yıl tam</p>
      <Counter to={s.count} />
      <h2>yapım bitirdin.</h2>
      <p>{parts.join(', ')}.{s.change > 0 && ` Geçen yıldan ${s.change} fazla.`}</p>
    </div>
  );
};

const ROAD = 6;
const Time = ({ s }) => {
  const days = s.hours / 24;
  const trips = Math.round(s.hours / ROAD);
  return (
    <div>
      <p>Ekran başında yaklaşık</p>
      <Counter to={s.hours} />
      <h2>saat geçirdin.</h2>
      <p>
        {days >= 1.5 && `Aralıksız ${formatNumber(Math.round(days))} gün eder. `}
        {trips >= 2 && `Aynı sürede otobüsle ${formatNumber(trips)} kez İstanbul’dan Ankara’ya giderdin.`}
      </p>
      {s.longest && <p>En uzun yolculuğun <strong>{s.longest.entry.title}</strong> oldu: {s.longest.episodes} bölüm.</p>}
    </div>
  );
};

/** Her bitirilen yapım, ayının üstüne eklenen bir film deliğidir. */
const Months = ({ s }) => {
  const max = Math.max(...s.months);
  const per = Math.max(1, Math.ceil(max / 12));
  return (
    <div>
      <p>En yoğun ayın</p>
      <h2>{MONTHS[s.busiest]}</h2>
      <p>{s.months[s.busiest]} yapım bitirdin.{s.weekday && ` En çok da ${s.weekday} günleri.`}</p>
      <div className="story-months" role="img" style={{ '--rows': Math.max(4, Math.ceil(max / per)) }} aria-label={s.months.map((n, i) => `${MONTHS[i]} ${n}`).join(', ')}>
        {s.months.map((n, m) => (
          <div key={MONTHS[m]} className={m === s.busiest ? 'busiest' : ''}>
            <span>{Array.from({ length: Math.ceil(n / per) }, (_, i) => <i key={i} style={{ '--i': m * 2 + i }} />)}</span>
            <b>{MONTHS[m].charAt(0).toLocaleUpperCase('tr-TR')}</b>
          </div>
        ))}
      </div>
    </div>
  );
};

const Genres = ({ s }) => (
  <div>
    <p>En çok bunların peşinden gittin</p>
    <ol className="story-genres">
      {s.genres.map((g, i) => <li key={g.name} style={{ '--i': i }}><strong>{g.name}</strong><span>{g.count} yapım</span></li>)}
    </ol>
  </div>
);

const Persona = ({ s }) => (
  <div>
    <p>Bu yılki rolün</p>
    <h2 className="story-persona">{s.persona.title}</h2>
    <p>{s.persona.line}</p>
    {s.average && (
      <p>
        Ortalama <strong>{formatRating(s.average)}</strong> puan verdin.{' '}
        {s.average >= 8 ? 'Sevdiğini saklamıyorsun.' : s.average >= 6.5 ? 'Terazin dengede.' : 'Senden yüksek puan almak kolay değil.'}
      </p>
    )}
    {s.oldest && <p>En eski durağın {s.oldest.releaseDate.slice(0, 4)} yapımı <strong>{s.oldest.title}</strong>.</p>}
  </div>
);

const FirstLast = ({ s }) => (
  <div className="story-pair">
    {[[s.first, 'Perdeyi bununla açtın'], [s.last, 'Şimdilik son kare']].map(([entry, label]) => (
      <figure key={label}>
        {entry.poster && <Poster entry={entry} />}
        <figcaption><span>{label}</span><strong>{entry.title}</strong><span>{formatDay(entry.endDate, { day: 'numeric', month: 'long' })}</span></figcaption>
      </figure>
    ))}
  </div>
);

const Best = ({ s }) => (
  <div>
    <h2>Yılın en iyileri</h2>
    <ol className="story-best">
      {s.best.map((e, i) => (
        <li key={e.docId} style={{ '--i': s.best.length - 1 - i }}>
          <Poster entry={e} />
          <span><strong>{e.title}</strong>{e.userRating > 0 && <span>{formatRating(e.userRating)} puan</span>}</span>
        </li>
      ))}
    </ol>
  </div>
);

const Finale = ({ s, name, color }) => {
  const [card, setCard] = useState(null);
  const [failed, setFailed] = useState(false);
  const file = card && new File([card.blob], `flixary-${s.year}.png`, { type: 'image/png' });
  const canShare = !!file && navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    let url = null;
    let active = true;
    drawYearCard(s, { name, color: color ?? { h: 0, c: 0 } }).then((blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setCard({ blob, url });
    }, (error) => {
      console.error('Yıl özeti hazırlanamadı:', error);
      if (active) setFailed(true);
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
    // Kart, sahne açıldığı andaki verilerle bir kez çizilir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shareCard = async () => {
    try { await navigator.share({ files: [file] }); } catch (error) {
      if (error.name !== 'AbortError') showToast('Paylaşılamadı. Görseli indirip paylaşabilirsin.', 'error');
    }
  };

  return (
    <div className="story-finale">
      {card && <img src={card.url} alt={`${s.year} yılında ${s.count} yapım bitirdin`} />}
      {!card && !failed && <Loading label="Görsel hazırlanıyor" />}
      <div>
        <h2>Son</h2>
        <p>{failed ? 'Görsel hazırlanamadı. Bağlantını kontrol edip yeniden aç.' : 'Kartını indir, hikâyende paylaş. Seneye görüşürüz.'}</p>
        {card && (
          <div className="actions">
            {canShare && <button type="button" className="button button-primary" onClick={shareCard}><LuShare2 /> Paylaş</button>}
            <a className={`button ${canShare ? '' : 'button-primary'}`} href={card.url} download={file.name}><LuDownload /> Kartı indir</a>
          </div>
        )}
      </div>
    </div>
  );
};

const scenesOf = (s) => [
  { id: 'intro', View: Intro, poster: s.best[0] },
  { id: 'count', View: Count, poster: s.best[1] },
  s.hours > 3 && { id: 'time', View: Time, poster: s.longest?.entry ?? s.best[2] },
  { id: 'months', View: Months, poster: s.finished.find((e) => Number(e.endDate.slice(5, 7)) - 1 === s.busiest) },
  s.genres.length > 1 && { id: 'genres', View: Genres, poster: s.best[3] },
  { id: 'persona', View: Persona, poster: s.best[4] },
  s.first !== s.last && { id: 'pair', View: FirstLast, poster: s.last },
  s.best.length > 2 && { id: 'best', View: Best, poster: s.best[0], long: true },
  { id: 'finale', View: Finale, poster: s.best[0], last: true },
].filter(Boolean);

/** Yıl özeti: dokununca ilerleyen, basılı tutunca bekleyen sahneler. */
export const YearStory = ({ entries, year, name, onClose }) => {
  const [s] = useState(() => yearStory(entries, year));
  const [scenes] = useState(() => scenesOf(s));
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  const dialog = useRef(null);
  const press = useRef(null);
  const scene = scenes[index];
  const color = useFilmColor((scene.poster ?? s.best[0])?.poster);
  const [lastColor, setLastColor] = useState(null);
  if (color && color !== lastColor) setLastColor(color);
  // Sıradaki sahnenin rengi önceden okunur.
  useFilmColor((scenes[index + 1]?.poster ?? s.best[0])?.poster);

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);

  const move = useCallback((step) => {
    setIndex((i) => Math.max(0, Math.min(scenes.length - 1, i + step)));
  }, [scenes.length]);

  const onKeyDown = (event) => {
    if (event.key === 'ArrowRight') move(1);
    if (event.key === 'ArrowLeft') move(-1);
    if (event.key === ' ' && !event.target.closest('a, button')) { event.preventDefault(); setPaused((p) => !p); }
  };
  // Uzun basış yalnızca bekletir, kısa dokunuş sahneyi değiştirir.
  const down = () => { press.current = performance.now(); setHeld(true); };
  const up = (step) => {
    setHeld(false);
    if (press.current && performance.now() - press.current < 260) move(step);
    press.current = null;
  };
  const cancel = () => { press.current = null; setHeld(false); };

  const { View } = scene;
  return (
    <dialog
      ref={dialog}
      className="story essential"
      aria-label={`${year} özetin`}
      style={filmStyle(color ?? lastColor)}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={onKeyDown}
    >
      <div className={`story-bar ${held || paused ? 'waiting' : ''}`} aria-hidden="true">
        {scenes.map((x, i) => (
          <i key={x.id} className={i < index ? 'seen' : ''}>
            {i === index && !x.last && <b key={index} className={x.long ? 'long' : ''} onAnimationEnd={() => move(1)} />}
            {i === index && x.last && <b className="full" />}
          </i>
        ))}
      </div>
      <div className="story-tools">
        <span>Flixary {year}</span>
        <button type="button" className="icon-button" aria-label={paused ? 'Devam et' : 'Duraklat'} onClick={() => setPaused(!paused)}>{paused ? <LuPlay /> : <LuPause />}</button>
        <button type="button" className="icon-button" aria-label="Kapat" onClick={onClose}><LuX /></button>
      </div>
      <button type="button" className="story-tap back" aria-label="Önceki sahne" onPointerDown={down} onPointerUp={() => up(-1)} onPointerLeave={cancel} onPointerCancel={cancel} onClick={(e) => { if (e.detail === 0) move(-1); }} />
      <button type="button" className="story-tap next" aria-label="Sonraki sahne" onPointerDown={down} onPointerUp={() => up(1)} onPointerLeave={cancel} onPointerCancel={cancel} onClick={(e) => { if (e.detail === 0) move(1); }} />
      <div className={`story-scene scene-${scene.id}`} key={scene.id} aria-live="polite"><View s={s} name={name} color={color ?? lastColor} /></div>
    </dialog>
  );
};
