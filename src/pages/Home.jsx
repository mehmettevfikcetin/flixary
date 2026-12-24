import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LuCheck, LuPlus } from 'react-icons/lu';
import { LoadError, Loading, Perforations, Poster } from '../components/Basics';
import { Shelf, TitleCard } from '../components/Titles';
import { formatDay, formatScore, relativeDay, toDate, today } from '../lib/format';
import { genreName } from '../lib/genres';
import { locateEpisode, toTitle } from '../lib/library';
import { statusLabel } from '../lib/statuses';
import { fetchTitles, imageUrl, tmdb } from '../lib/tmdb';
import { fetchUpcoming, upcomingKey } from '../lib/upcoming';
import { useAsync } from '../lib/useAsync';
import { useFilmColor } from '../lib/useFilmColor';
import { useFlood, usePageTitle } from '../lib/usePage';
import { useAuth, useLibrary, useUi } from '../state/contexts';

const interleave = (a, b) => a.flatMap((item, i) => (b[i] ? [item, b[i]] : [item]));

const loadTrends = async (signal) => {
  const [movies, series] = await Promise.all([
    fetchTitles('/trending/movie/week', {}, 'movie', signal),
    fetchTitles('/trending/tv/week', {}, 'tv', signal),
  ]);
  const withStill = (list) => list.items.filter((t) => t.backdrop && t.poster).slice(0, 4);
  return {
    featured: interleave(withStill(movies), withStill(series)),
    movies: movies.items,
    series: series.items,
  };
};

const Hero = ({ items }) => {
  const [index, setIndex] = useState(0);
  const { find } = useLibrary();
  const { editEntry } = useUi();
  const film = items[index];
  const color = useFilmColor(film.poster);
  useFlood(color);
  const entry = find(film.id, film.type);
  const genres = film.genres.map(genreName).filter(Boolean).slice(0, 2);

  return (
    <section className="hero" aria-label="Bu hafta öne çıkanlar">
      <div className="hero-main">
        <div className="hero-text">
          <h1>{film.title}</h1>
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
        <Link className="hero-still" to={`/${film.type}/${film.id}`} tabIndex={-1} aria-hidden="true">
          <img
            key={film.backdrop}
            src={imageUrl(film.backdrop, 'w1280')}
            srcSet={`${imageUrl(film.backdrop, 'w780')} 780w, ${imageUrl(film.backdrop, 'w1280')} 1280w`}
            sizes="(max-width: 900px) 100vw, 58vw"
            alt=""
            fetchPriority="high"
          />
        </Link>
      </div>
      <div className="filmstrip">
        {items.map((item, i) => (
          <button
            key={`${item.type}${item.id}`}
            type="button"
            aria-pressed={i === index}
            aria-label={item.title}
            onClick={() => setIndex(i)}
          >
            <img src={imageUrl(item.backdrop, 'w300')} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </section>
  );
};

const ContinueCard = ({ entry }) => {
  const { setProgress, patch } = useLibrary();
  const [busy, setBusy] = useState(false);
  const isShow = entry.mediaType === 'tv';
  const { data } = useAsync(
    (signal) => tmdb(`/tv/${entry.tmdbId}`, {}, signal),
    isShow ? `tv:${entry.tmdbId}` : null,
  );
  const watched = entry.progress ?? 0;
  const total = data?.number_of_episodes || entry.episodeCount || null;
  const next = data ? locateEpisode(watched, data.seasons) : null;
  const still = entry.backdrop ?? data?.backdrop_path;
  // Henüz yayınlanmamış bölüm işaretlenmesin.
  const waiting = data?.next_episode_to_air && next
    && next.season === data.next_episode_to_air.season_number
    && next.episode === data.next_episode_to_air.episode_number
    && data.next_episode_to_air.air_date > today()
    ? data.next_episode_to_air.air_date
    : null;

  const advance = async () => {
    setBusy(true);
    await setProgress({ ...entry, episodeCount: total }, watched + 1);
    setBusy(false);
  };

  return (
    <article className="continue-card">
      <Link to={`/${entry.mediaType}/${entry.tmdbId}`}>
        {still
          ? <img src={imageUrl(still, 'w780')} alt="" loading="lazy" />
          : <Poster path={entry.poster} title={entry.title} />}
        <h3>{entry.title}</h3>
      </Link>
      {isShow ? (
        <>
          <Perforations value={watched} max={total} />
          <div className="continue-foot">
            <span>
              {waiting
                ? `Yeni bölüm: ${relativeDay(waiting)}`
                : next ? `Sıradaki: ${next.season}. sezon ${next.episode}. bölüm` : `${watched} bölüm izledin`}
            </span>
            {!waiting && (!total || watched < total) && (
              <button type="button" className="button button-small" onClick={advance} disabled={busy}>
                <LuCheck /> İzledim
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="continue-foot">
          <span>Film</span>
          <button
            type="button"
            className="button button-small"
            onClick={() => patch(entry, { status: 'completed', endDate: today() }, `${entry.title} bitti, izlediklerine taşındı.`)}
          >
            <LuCheck /> Bitirdim
          </button>
        </div>
      )}
    </article>
  );
};

const Agenda = ({ entries }) => {
  const { data } = useAsync((signal) => fetchUpcoming(entries, signal), upcomingKey(entries) || null);
  if (!data?.length) return null;
  return (
    <section className="agenda-home">
      <header className="section-head">
        <h2>Listende yakında</h2>
        <Link to="/calendar">Takvimi aç</Link>
      </header>
      <ul className="agenda">
        {data.slice(0, 4).map((item) => (
          <li key={`${item.title.type}${item.title.id}`}>
            <Link to={`/${item.title.type}/${item.title.id}`}>
              <strong className="agenda-day">{relativeDay(item.date)}</strong>
              <span>{item.title.title}</span>
              <span className="muted">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** Beğenilen yapımlardan biri, günde bir değişir. */
const pickSeed = (entries) => {
  const liked = entries
    .filter((e) => e.favorite || e.userRating >= 8)
    .sort((a, b) => (b.userRating ?? 0) - (a.userRating ?? 0))
    .slice(0, 12);
  return liked[new Date().getDate() % (liked.length || 1)] ?? null;
};

const Recommendations = ({ entries }) => {
  const { find } = useLibrary();
  const seed = pickSeed(entries);
  const { data } = useAsync(
    (signal) => fetchTitles(`/${seed.mediaType}/${seed.tmdbId}/recommendations`, {}, seed.mediaType, signal),
    seed ? `recs:${seed.mediaType}${seed.tmdbId}` : null,
  );
  const fresh = data?.items.filter((t) => !find(t.id, t.type)) ?? [];
  if (fresh.length < 5) return null;
  return (
    <Shelf heading={`${seed.title} sevdiğin için`}>
      {fresh.map((t) => <TitleCard key={t.id} title={t} />)}
    </Shelf>
  );
};

const Ranking = () => {
  const { data } = useAsync((signal) => fetchTitles('/movie/top_rated', {}, 'movie', signal), 'top');
  if (!data) return null;
  return (
    <section>
      <header className="section-head">
        <h2>En yüksek puanlı on film</h2>
        <Link to="/movies?sortBy=vote_average.desc">Tümü</Link>
      </header>
      <ol className="ranking">
        {data.items.slice(0, 10).map((film) => (
          <li key={film.id}>
            <Link to={`/movie/${film.id}`}>
              <Poster path={film.poster} title={film.title} size="w185" />
              <span>
                <strong>{film.title}</strong>
                <span className="muted">{film.year}</span>
              </span>
              <span className="ranking-score">{formatScore(film.rating)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
};

const ComingSoon = () => {
  const { data } = useAsync(
    (signal) => fetchTitles('/movie/upcoming', { region: 'TR' }, 'movie', signal),
    'upcoming',
  );
  const films = data?.items
    .filter((f) => f.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date)) ?? [];
  if (films.length < 4) return null;
  return (
    <Shelf heading="Yakında sinemalarda" link="/calendar" linkLabel="Takvim">
      {films.map((f) => (
        <TitleCard key={f.id} title={f} caption={<span>{formatDay(f.date, { day: 'numeric', month: 'long' })}</span>} />
      ))}
    </Shelf>
  );
};

const updated = (e) => toDate(e.updatedAt)?.getTime() ?? 0;

const Home = () => {
  usePageTitle('');
  const { user, ready: authReady } = useAuth();
  const { entries, ready } = useLibrary();
  const { data, error, retry } = useAsync(loadTrends, 'trends');
  const watching = entries.filter((e) => e.status === 'watching').sort((a, b) => updated(b) - updated(a));
  const planned = entries.filter((e) => e.status === 'planned').sort((a, b) => updated(b) - updated(a));

  if (error) return <LoadError what="Ana sayfa" onRetry={retry} />;
  if (!data) return <div className="hero hero-loading"><Loading /></div>;

  return (
    <>
      <Hero items={data.featured} />
      <div className="page home">
        {authReady && !user && (
          <section className="guest-band">
            <h2>Ne izlediğini, nerede kaldığını ve sırada ne olduğunu tek yerde tut.</h2>
            <div>
              <p>Bölüm bölüm ilerlemeni işaretle, puan ver, not al, listeler yap ve arkadaşlarınla paylaş.</p>
              <Link className="button button-primary" to="/login">Google ile giriş yap</Link>
            </div>
          </section>
        )}

        {user && watching.length > 0 && (
          <Shelf heading="Kaldığın yerden" link="/profile?status=watching" className="shelf-wide">
            {watching.slice(0, 12).map((e) => <ContinueCard key={e.docId} entry={e} />)}
          </Shelf>
        )}

        {user && ready && entries.length > 0 && <Agenda entries={entries} />}

        {user && ready && entries.length === 0 && (
          <section className="guest-band">
            <h2>Listen henüz boş.</h2>
            <div>
              <p>Son izlediğin filmi ya da diziyi arayıp ekle. Öneriler ve takvim buna göre dolacak.</p>
              <Link className="button button-primary" to="/movies">Filmlere göz at</Link>
            </div>
          </section>
        )}

        {planned.length > 0 && (
          <Shelf heading="İzleyeceklerin" link="/pick" linkLabel="Benim için seç">
            {planned.slice(0, 18).map((e) => <TitleCard key={e.docId} title={toTitle(e)} />)}
          </Shelf>
        )}

        <Shelf heading="Bu hafta en çok izlenen filmler" link="/movies">
          {data.movies.map((t) => <TitleCard key={t.id} title={t} />)}
        </Shelf>
        {user && ready && <Recommendations entries={entries} />}
        <Shelf heading="Bu hafta en çok izlenen diziler" link="/series">
          {data.series.map((t) => <TitleCard key={t.id} title={t} />)}
        </Shelf>
        <Ranking />
        <ComingSoon />
      </div>
    </>
  );
};

export default Home;
