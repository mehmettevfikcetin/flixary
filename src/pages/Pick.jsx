import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuDices, LuPlay } from 'react-icons/lu';
import { Notice, Poster, Segments, Select } from '../components/Basics';
import { formatRuntime, formatScore, today } from '../lib/format';
import { COMMON_GENRES, matchesGenre } from '../lib/genres';
import { toTitle } from '../lib/library';
import { fetchDetail, fetchEntryDetails, fetchTitles } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { filmStyle, useFilmColor } from '../lib/useFilmColor';
import { useFlood, usePageTitle } from '../lib/usePage';
import { useAuth, useLibrary } from '../state/contexts';

const LENGTHS = [
  { value: '', label: 'Fark etmez' },
  { value: '95', label: '95 dakikaya kadar' },
  { value: '125', label: '2 saate kadar' },
];
const REEL = 22;

const shuffle = (items) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const discoverPool = async ({ type, genre, length }) => {
  const kind = type || (Math.random() < 0.5 ? 'movie' : 'tv');
  const ids = COMMON_GENRES.find((g) => g.key === genre)?.ids ?? [];
  const page = 1 + Math.floor(Math.random() * 8);
  const load = (p) => fetchTitles(`/discover/${kind}`, {
    page: p,
    sort_by: 'vote_count.desc',
    'vote_average.gte': 7,
    'vote_count.gte': 300,
    with_genres: ids.join('|'),
    'with_runtime.lte': kind === 'movie' ? length : '',
  }, kind);
  const result = await load(page);
  return result.items.length ? result : load(1);
};

const Result = ({ film, planned, onAgain }) => {
  const { patch, add } = useLibrary();
  const { user } = useAuth();
  const [started, setStarted] = useState(false);
  const { data } = useAsync((signal) => fetchDetail(film.type, film.id, signal), `${film.type}:${film.id}`);
  const start = async () => {
    const ok = planned
      ? await patch(planned, { status: 'watching', startDate: today() }, 'İyi seyirler. İzliyorum olarak işaretlendi.')
      : await add(film, { status: 'watching', progress: 0, startDate: today() });
    setStarted(ok);
  };
  return (
    <div className="pick-result" aria-live="polite">
      <h2>{film.title}</h2>
      <p className="meta">
        <span>{film.type === 'tv' ? 'Dizi' : 'Film'}</span>
        {film.date && <span>{film.date.slice(0, 4)}</span>}
        {data && <span>{film.type === 'tv' ? `${data.seasonCount} sezon` : formatRuntime(data.runtime)}</span>}
        {film.rating > 0 && <span>{formatScore(film.rating)} puan</span>}
      </p>
      <p className="overview clamp">{data?.overview}</p>
      {data?.providers?.stream.length > 0 && (
        <p>{data.providers.stream.map((p) => p.name).slice(0, 3).join(', ')} üzerinden izleyebilirsin.</p>
      )}
      <div className="actions">
        {user && <button type="button" className="button button-primary" onClick={start} disabled={started}><LuPlay /> {started ? 'İyi seyirler' : 'Bunu izliyorum'}</button>}
        <button type="button" className="button button-outline" onClick={onAgain}><LuDices /> Başka seç</button>
        <Link className="button button-outline" to={`/${film.type}/${film.id}`}>Ayrıntılar</Link>
      </div>
    </div>
  );
};

const Pick = () => {
  usePageTitle('Ne izlesem?');
  const { user } = useAuth();
  const { entries, find } = useLibrary();
  // Henüz çıkmamış yapımı "bu akşam izle" diye önerme.
  const planned = entries.filter((e) => e.status === 'planned' && (e.releaseDate ?? '') <= today());
  const [chosenSource, setSource] = useState(null);
  const source = chosenSource ?? (planned.length ? 'planned' : 'discover');
  const [type, setType] = useState('');
  const [genre, setGenre] = useState('');
  const [length, setLength] = useState('');
  const [state, setState] = useState({ phase: 'idle', reel: [], film: null });
  const track = useRef(null);
  const color = useFilmColor(state.phase === 'done' ? state.film?.poster : null);
  useFlood(state.phase === 'done' ? color : null);

  const pool = async () => {
    if (source === 'discover') {
      const { items } = await discoverPool({ type, genre, length });
      return items.filter((t) => t.poster && !find(t.id, t.type));
    }
    const matching = planned.filter((e) => (!type || e.mediaType === type) && matchesGenre(e.genres, genre));
    if (!length || type === 'tv') return matching.map(toTitle);
    // Eski kayıtlarda film süresi yok; seçimden önce tamamlanır.
    const timed = await Promise.all(matching.filter((e) => e.mediaType === 'movie').map(async (e) => ({
      entry: e, runtime: e.runtime ?? (await fetchEntryDetails('movie', e.tmdbId))?.runtime,
    })));
    return timed.filter((t) => t.runtime && t.runtime <= Number(length)).map((t) => toTitle(t.entry));
  };

  const spin = async () => {
    setState({ phase: 'loading', reel: [], film: null });
    try {
      const candidates = shuffle(await pool());
      if (!candidates.length) { setState({ phase: 'empty', reel: [], film: null }); return; }
      const others = candidates.filter((c) => c !== state.film);
      const film = others[0] ?? candidates[0];
      const reel = Array.from({ length: REEL }, (_, i) => (i === REEL - 3 ? film : candidates[(i + 1) % candidates.length]));
      setState({ phase: 'spinning', reel, film });
    } catch (error) {
      console.error('Seçim yapılamadı:', error);
      setState({ phase: 'error', reel: [], film: null });
    }
  };

  // Şerit, seçilen kare ortada duracak şekilde kayar.
  useEffect(() => {
    if (state.phase !== 'spinning') return undefined;
    const el = track.current;
    const frame = el.children[REEL - 3];
    const offset = frame.offsetLeft + frame.offsetWidth / 2 - el.parentElement.clientWidth / 2;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animation = el.animate(
      [{ transform: 'translateX(0)' }, { transform: `translateX(${-offset}px)` }],
      { duration: calm ? 1 : 2400, easing: 'cubic-bezier(.12,.7,.1,1)', fill: 'forwards' },
    );
    let active = true;
    animation.finished.then(() => {
      if (active) setState((prev) => ({ ...prev, phase: 'done' }));
    }, () => {});
    return () => { active = false; };
  }, [state.phase, state.reel]);

  const busy = state.phase === 'loading' || state.phase === 'spinning';
  const showReel = state.phase === 'spinning' || state.phase === 'done';

  return (
    <div className="pick" style={filmStyle(state.phase === 'done' ? color : null)}>
      <div className="page">
        <h1>Ne izlesem?</h1>
        <div className="pick-controls">
          {user && planned.length > 0 && (
            <Segments
              label="Nereden seçilsin"
              value={source}
              onChange={setSource}
              options={[{ value: 'planned', label: 'İzleyeceklerimden', count: planned.length }, { value: 'discover', label: 'Yeni bir şey' }]}
            />
          )}
          <Segments
            label="Yapım türü"
            value={type}
            onChange={setType}
            options={[{ value: '', label: 'Hepsi' }, { value: 'movie', label: 'Film' }, { value: 'tv', label: 'Dizi' }]}
          />
          <Select label="Tür" value={genre} onChange={setGenre}>
            <option value="">Fark etmez</option>
            {COMMON_GENRES.map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}
          </Select>
          {type !== 'tv' && (
            <Select label="Film süresi" value={length} onChange={setLength}>
              {LENGTHS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </Select>
          )}
          {state.phase !== 'done' && (
            <button type="button" className="button button-primary" onClick={spin} disabled={busy}>
              <LuDices /> {busy ? 'Seçiliyor' : 'Benim için seç'}
            </button>
          )}
        </div>
      </div>

      {showReel && (
        <div className={`reel-window ${state.phase}`} aria-hidden="true">
          <div className="reel-track" ref={track}>
            {state.reel.map((t, i) => (
              <div key={i} className={i === REEL - 3 ? 'winner' : ''}><Poster path={t.poster} title={t.title} eager /></div>
            ))}
          </div>
        </div>
      )}

      <div className="page">
        {state.phase === 'done' && (
          <Result
            key={`${state.film.type}${state.film.id}`}
            film={state.film}
            planned={planned.find((e) => e.tmdbId === state.film.id && e.mediaType === state.film.type)}
            onAgain={spin}
          />
        )}
        {state.phase === 'empty' && (
          <Notice title="Bu seçime uyan yapım yok">Türü ya da süreyi değiştirip yeniden dene.</Notice>
        )}
        {state.phase === 'error' && (
          <Notice title="Seçim yapılamadı" action={<button type="button" className="button" onClick={spin}>Tekrar dene</button>}>
            İnternet bağlantını kontrol et.
          </Notice>
        )}
      </div>
    </div>
  );
};

export default Pick;
