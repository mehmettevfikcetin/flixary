import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LuDices, LuInfo, LuPlay, LuShare2 } from 'react-icons/lu';
import { Notice, Poster, Segments, Select } from '../components/Basics';
import { Expandable } from '../components/Expandable';
import { formatRuntime, formatScore, today } from '../lib/format';
import { COMMON_GENRES, matchesGenre } from '../lib/genres';
import { glideToElement } from '../lib/glide';
import { sharedPlans, toTitle } from '../lib/library';
import { motionAllowed } from '../lib/motion';
import { fetchDetail, fetchEntryDetails, fetchTitles, imageUrl } from '../lib/tmdb';
import { showToast } from '../lib/toast';
import { useAsync } from '../lib/useAsync';
import { filmStyle, useFilmColor } from '../lib/useFilmColor';
import { share, useFlood, usePageTitle } from '../lib/usePage';
import { fetchEntriesOf, fetchProfile } from '../lib/users';
import { useAuth, useLibrary } from '../state/contexts';

const LENGTHS = [
  { value: '', label: 'Fark etmez' },
  { value: '95', label: '95 dakikaya kadar' },
  { value: '125', label: '2 saate kadar' },
];
const REEL = 30;
const STOP = REEL - 4;
const SPIN_MS = 3300;
const keyOf = (t) => `${t.type}:${t.id}`;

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

/** Şerit boş karelerle dönmesin; yavaş bağlantıda da en çok bir saniye beklenir. */
const loadPosters = (titles) => Promise.race([
  Promise.all(titles.map((t) => {
    const image = new Image();
    image.src = imageUrl(t.poster, 'w342');
    return image.decode().catch(() => {});
  })),
  new Promise((resolve) => { setTimeout(resolve, 1000); }),
]);

const Result = ({ film, planned, onAgain, onReady }) => {
  const { patch, add } = useLibrary();
  const { user } = useAuth();
  const [started, setStarted] = useState(false);
  const box = useRef(null);
  const { data } = useAsync((signal) => fetchDetail(film.type, film.id, signal), keyOf(film));
  const ready = useRef(onReady);

  // Sonuç gelince sayfa kendisi kayar; bilgiler ve düğmeler görünür kalır.
  useEffect(() => {
    if (!data) return undefined;
    const timer = setTimeout(() => ready.current(box.current), 550);
    return () => clearTimeout(timer);
  }, [data]);

  const start = async () => {
    const ok = planned
      ? await patch(planned, { status: 'watching', startDate: today() }, 'İyi seyirler. İzliyorum olarak işaretlendi.')
      : await add(film, { status: 'watching', progress: 0, startDate: today() });
    setStarted(ok);
  };
  return (
    <div className="pick-result" ref={box} aria-live="polite">
      <div className="pick-title">
        <h2>{film.title}</h2>
        <p className="meta">
          <span>{film.type === 'tv' ? 'Dizi' : 'Film'}</span>
          {film.date && <span>{film.date.slice(0, 4)}</span>}
          {data && <span>{film.type === 'tv' ? `${data.seasonCount} sezon` : formatRuntime(data.runtime)}</span>}
          {film.rating > 0 && <span>{formatScore(film.rating)} puan</span>}
          {data && <span>{data.genreNames.slice(0, 2).map((g) => g.name).join(', ')}</span>}
        </p>
      </div>
      <div className="pick-actions">
        <button type="button" className="button button-primary pick-again" onClick={onAgain}><LuDices /> Başka seç</button>
        {user && (
          <button type="button" className="button" onClick={start} disabled={started}>
            <LuPlay /> {started ? 'İyi seyirler' : 'Bunu izliyorum'}
          </button>
        )}
        <button
          type="button"
          className="button"
          onClick={() => share({ title: film.title, url: `${location.origin}/${film.type}/${film.id}` }, () => showToast('Bağlantı kopyalandı.'))}
        >
          <LuShare2 /> Paylaş
        </button>
        <Link className="button" to={`/${film.type}/${film.id}`}><LuInfo /> Ayrıntılar</Link>
      </div>
      <div className="pick-about">
        {data?.overview && <Expandable text={data.overview} lines={3} />}
        {data?.providers?.stream.length > 0 && (
          <ul className="providers">
            {data.providers.stream.slice(0, 4).map((p) => (
              <li key={p.id}><img src={imageUrl(p.logo, 'w92')} alt="" /> {p.name}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

/** Bekleme hâli: afişler ağır ağır akar, ortada tek bir düğme durur. */
const Idle = ({ posters, busy, onSpin }) => (
  <div className="reel-window idle">
    <div className="reel-drift" aria-hidden="true">
      {[...posters, ...posters].map((t, i) => <div key={i}><Poster path={t.poster} title="" eager /></div>)}
    </div>
    <button type="button" className="button button-primary spin-button" onClick={onSpin} disabled={busy}>
      <LuDices /> {busy ? 'Karıştırılıyor' : 'Benim için seç'}
    </button>
  </div>
);

const Pick = () => {
  usePageTitle('Ne izlesem?');
  const { user } = useAuth();
  const { entries, find, ready } = useLibrary();
  const [params] = useSearchParams();
  const friendId = params.get('with');
  const { data: friend } = useAsync(async () => {
    const [profile, theirs] = await Promise.all([fetchProfile(friendId), fetchEntriesOf(friendId)]);
    return { name: profile?.displayName?.split(' ')[0] || 'Arkadaşın', entries: theirs };
  }, user && friendId && friendId !== user.uid ? `with:${friendId}` : null);

  // Henüz çıkmamış yapımı "bu akşam izle" diye önerme.
  const planned = entries.filter((e) => e.status === 'planned' && (e.releaseDate ?? '') <= today());
  const together = friend && ready ? sharedPlans(entries, friend.entries) : null;
  const [chosenSource, setSource] = useState(null);
  const source = chosenSource ?? (together ? 'together' : planned.length ? 'planned' : 'discover');
  const [type, setType] = useState('');
  const [genre, setGenre] = useState('');
  const [length, setLength] = useState('');
  const [state, setState] = useState({ phase: 'idle', reel: [], film: null });
  const track = useRef(null);
  const stage = useRef(null);
  const shown = useRef(new Set());
  const done = state.phase === 'done';
  const color = useFilmColor(state.film?.poster);
  useFlood(done ? color : null);

  const { data: popular } = useAsync((signal) => fetchTitles('/trending/movie/week', {}, 'movie', signal), 'pick-popular');
  const mine = source === 'planned' ? planned.map(toTitle) : [];
  const drifting = [...mine, ...(popular?.items ?? [])].filter((t) => t.poster).slice(0, 14);

  const pool = async () => {
    if (source === 'discover') {
      const { items } = await discoverPool({ type, genre, length });
      return items.filter((t) => t.poster && !find(t.id, t.type));
    }
    const records = source === 'together' ? together.items : planned;
    const matching = records.filter((e) => (!type || e.mediaType === type) && matchesGenre(e.genres, genre));
    if (!length || type === 'tv') return matching.map(toTitle);
    // Eski kayıtlarda film süresi yok; seçimden önce tamamlanır.
    const timed = await Promise.all(matching.filter((e) => e.mediaType === 'movie').map(async (e) => ({
      entry: e, runtime: e.runtime ?? (await fetchEntryDetails('movie', e.tmdbId))?.runtime,
    })));
    return timed.filter((t) => t.runtime && t.runtime <= Number(length)).map((t) => toTitle(t.entry));
  };

  const spin = async () => {
    setState((prev) => ({ ...prev, phase: 'loading' }));
    glideToElement(stage.current, 0, 500);
    try {
      const candidates = shuffle(await pool());
      if (!candidates.length) { setState({ phase: 'empty', reel: [], film: null }); return; }
      let fresh = candidates.filter((c) => !shown.current.has(keyOf(c)));
      if (!fresh.length) {
        // Hepsi gösterildi: baştan başla ama az önce çıkanı tekrarlama.
        shown.current.clear();
        fresh = candidates.filter((c) => !state.film || keyOf(c) !== keyOf(state.film));
      }
      const film = fresh[0] ?? candidates[0];
      shown.current.add(keyOf(film));
      const others = candidates.filter((c) => c !== film);
      const filler = others.length ? others : [film];
      const reel = Array.from({ length: REEL }, (_, i) => (i === STOP ? film : filler[i % filler.length]));
      // Ayrıntılar şerit dönerken iner, durunca hazırdır.
      fetchDetail(film.type, film.id).catch(() => {});
      await loadPosters([film, ...filler.slice(0, REEL)].filter((t) => t.poster));
      setState({ phase: 'spinning', reel, film });
    } catch (error) {
      console.error('Seçim yapılamadı:', error);
      setState({ phase: 'error', reel: [], film: null });
    }
  };

  // Şerit, seçilen kare ortada duracak şekilde sağdan sola kayar.
  useEffect(() => {
    if (state.phase !== 'spinning') return undefined;
    const el = track.current;
    const frame = el.children[STOP];
    const offset = frame.offsetLeft + frame.offsetWidth / 2 - el.parentElement.clientWidth / 2;
    const animation = el.animate(
      [{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${-offset}px, 0, 0)` }],
      { duration: motionAllowed() ? SPIN_MS : 1, easing: 'cubic-bezier(.14,.62,.08,1)', fill: 'forwards' },
    );
    let active = true;
    animation.finished.then(() => {
      if (active) setState((prev) => ({ ...prev, phase: 'done' }));
    }, () => {});
    return () => { active = false; };
  }, [state.phase, state.reel]);

  // Sonucun tamamı ekrana sığsın, üstünde afişin alt kısmı görünmeye devam etsin.
  const showResult = (box) => {
    const bar = document.querySelector('.topbar').offsetHeight;
    const tabs = document.querySelector('.tabbar').offsetHeight;
    const room = innerHeight - bar - tabs - box.offsetHeight - 24;
    glideToElement(box, Math.max(12, Math.min(room, 340)), 900);
  };

  const busy = state.phase === 'loading' || state.phase === 'spinning';
  const showReel = state.phase === 'spinning' || done || (state.phase === 'loading' && state.reel.length > 0);
  const sources = [
    together && { value: 'together', label: `${friend.name} ile`, count: together.items.length },
    planned.length > 0 && { value: 'planned', label: 'İzleyeceklerimden', count: planned.length },
    { value: 'discover', label: 'Yeni bir şey' },
  ].filter(Boolean);

  return (
    <div className="pick">
      <div className="page pick-head">
        <h1>Ne izlesem?</h1>
        <div className="pick-controls">
          {sources.length > 1 && <Segments label="Nereden seçilsin" value={source} onChange={setSource} options={sources} />}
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
        </div>
        {source === 'together' && (
          <p className="hint">
            {together.shared
              ? `İkinizin de izlemek istediği ${together.items.length} yapım arasından seçilir.`
              : `Ortak planınız yok; ikinizden birinin izlemek istediği ${together.items.length} yapım arasından seçilir.`}
          </p>
        )}
      </div>

      <div ref={stage} className={`pick-stage essential ${state.phase}`} style={filmStyle(done ? color : null)}>
        {done && state.film.backdrop && <img className="pick-backdrop" src={imageUrl(state.film.backdrop, 'w1280')} alt="" />}
        {showReel ? (
          <div className="reel-window" aria-hidden="true">
            <div className="reel-track" ref={track} key={state.film && keyOf(state.film)}>
              {state.reel.map((t, i) => (
                <div key={i} className={i === STOP ? 'winner' : ''}><Poster path={t.poster} title={t.title} eager /></div>
              ))}
            </div>
            <span className="reel-gate" />
          </div>
        ) : state.phase !== 'empty' && state.phase !== 'error' && <Idle posters={drifting} busy={busy} onSpin={spin} />}

        {done && (
          <Result
            key={keyOf(state.film)}
            film={state.film}
            planned={planned.find((e) => e.tmdbId === state.film.id && e.mediaType === state.film.type)}
            onAgain={spin}
            onReady={showResult}
          />
        )}
      </div>

      {(state.phase === 'empty' || state.phase === 'error') && (
        <div className="page">
          {state.phase === 'empty' ? (
            <Notice title="Bu seçime uyan yapım yok" action={<button type="button" className="button button-primary" onClick={spin}>Yeniden dene</button>}>
              Türü ya da süreyi değiştirip yeniden dene.
            </Notice>
          ) : (
            <Notice title="Seçim yapılamadı" action={<button type="button" className="button" onClick={spin}>Tekrar dene</button>}>
              İnternet bağlantını kontrol et.
            </Notice>
          )}
        </div>
      )}
    </div>
  );
};

export default Pick;
