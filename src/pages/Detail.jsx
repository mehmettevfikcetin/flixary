import { useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { LuCheck, LuGlobe, LuGrid3X3, LuListPlus, LuLock, LuPlay, LuPlus, LuShare2 } from 'react-icons/lu';
import { LoadError, Loading, Notice, Perforations, Poster } from '../components/Basics';
import { EpisodeTracker } from '../components/EpisodeTracker';
import { Expandable } from '../components/Expandable';
import { Shelf, TitleCard } from '../components/Titles';
import { TitleTalk } from '../components/TitleTalk';
import { formatDay, formatNumber, formatRating, formatRuntime, formatScore } from '../lib/format';
import { glideToElement } from '../lib/glide';
import { fetchImdb, imdbUrl } from '../lib/imdb';
import { regularSeasons } from '../lib/library';
import { statusLabel } from '../lib/statuses';
import { fetchDetail, imageUrl } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { filmStyle, useFilmColor } from '../lib/useFilmColor';
import { useFlood, usePageTitle } from '../lib/usePage';
import { useLibrary, useUi } from '../state/contexts';

const SHOW_STATUS = {
  'Returning Series': 'Devam ediyor',
  Ended: 'Sona erdi',
  Canceled: 'İptal edildi',
  'In Production': 'Yapım aşamasında',
};

const People = ({ people }) => people.map((p, i) => (
  <span key={p.id}>{i > 0 && ', '}<Link to={`/person/${p.id}`}>{p.name}</Link></span>
));

/** Afişlerin altındaki künye gibi: küçük görev adı, dar ve iri isim. */
const Billing = ({ film }) => {
  const rows = [
    ['Yönetmen', film.directors],
    ['Yaratan', film.creators],
    ['Senaryo', film.writers],
    ['Müzik', film.composers],
    ['Oyuncular', film.cast.slice(0, 5)],
  ].filter(([, people]) => people.length);
  if (!rows.length) return null;
  return (
    <dl className="billing">
      {rows.map(([role, people]) => (
        <div key={role}>
          <dt>{role}</dt>
          <dd><People people={people} /></dd>
        </div>
      ))}
    </dl>
  );
};

const Still = ({ film }) => {
  const [playing, setPlaying] = useState(false);
  if (!film.backdrop && !film.trailer) return null;
  if (playing) {
    return (
      <div className="still">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${film.trailer.key}?autoplay=1&rel=0&hl=tr`}
          title={`${film.title} fragmanı`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
    );
  }
  const image = film.backdrop
    ? imageUrl(film.backdrop, 'w1280')
    : `https://i.ytimg.com/vi/${film.trailer.key}/hqdefault.jpg`;
  return film.trailer ? (
    <button type="button" className="still still-play" onClick={() => setPlaying(true)}>
      <img src={image} alt="" />
      <span><LuPlay aria-hidden="true" /> Fragmanı oynat</span>
    </button>
  ) : <div className="still"><img src={image} alt="" /></div>;
};

const ProviderList = ({ providers }) => (
  <ul className="providers">
    {providers.map((p) => (
      <li key={p.id}><img src={imageUrl(p.logo, 'w92')} alt="" loading="lazy" /> {p.name}</li>
    ))}
  </ul>
);

const WhereToWatch = ({ providers }) => (
  <section className="where">
    <h2>Türkiye’de nerede izlenir?</h2>
    {!providers?.stream.length && !providers?.rent.length && (
      <p>Şu an bilinen bir dijital platformda yok.</p>
    )}
    {providers?.stream.length > 0 && <ProviderList providers={providers.stream} />}
    {providers?.rent.length > 0 && (
      <>
        <h3>Kirala ya da satın al</h3>
        <ProviderList providers={providers.rent} />
      </>
    )}
    {providers && <a className="source" href={providers.link} target="_blank" rel="noreferrer">Platform bilgisi: JustWatch</a>}
  </section>
);

const watchedWhen = ({ startDate, endDate }) => {
  if (!endDate) return `${formatDay(startDate)} günü başladın`;
  if (!startDate || startDate === endDate) return `${formatDay(endDate)} günü bitirdin`;
  return `${formatDay(startDate)} ile ${formatDay(endDate)} arasında izledin`;
};

const EntrySummary = ({ entry, film }) => {
  const { noteFor, noteRecord } = useLibrary();
  const note = noteFor(entry);
  const started = film.type === 'tv' && entry.status !== 'planned';
  if (!entry.userRating && !started && !entry.startDate && !entry.endDate && !note) return null;
  return (
    <div className="my-entry">
      {entry.userRating > 0 && <span className="my-rating"><strong>{formatRating(entry.userRating)}</strong> puan verdin</span>}
      {started && (
        <Perforations value={entry.progress ?? 0} max={film.episodeCount} />
      )}
      {(entry.startDate || entry.endDate) && <span>{watchedWhen(entry)}</span>}
      {note && (
        <p className="my-note">
          {note}
          <span>{noteRecord(entry)?.isPublic ? <><LuGlobe aria-hidden="true" /> Herkes görür</> : <><LuLock aria-hidden="true" /> Yalnızca sen görürsün</>}</span>
        </p>
      )}
    </div>
  );
};

/** TMDB ve IMDb puanları yan yana. IMDb puanı alınamazsa yerine bağlantısı kalır. */
const Scores = ({ film, onEpisodes }) => {
  const { data: imdb } = useAsync((signal) => fetchImdb(film.imdbId, signal), film.imdbId ? `imdb:${film.imdbId}` : null);
  if (!film.rating && !film.imdbId) return null;
  return (
    <div className="scores">
      {film.rating > 0 && (
        <a className="score" href={`https://www.themoviedb.org/${film.type}/${film.id}`} target="_blank" rel="noreferrer">
          <b className="score-source tmdb">TMDB</b>
          <strong>{formatScore(film.rating)}</strong>
          <span>{formatNumber(film.votes)} oy</span>
        </a>
      )}
      {film.imdbId && (
        <a className="score" href={imdbUrl(film.imdbId)} target="_blank" rel="noreferrer">
          <b className="score-source imdb">IMDb</b>
          {imdb ? <><strong>{formatScore(imdb.rating)}</strong><span>{formatNumber(imdb.votes)} oy</span></> : <span>Sayfasını aç</span>}
        </a>
      )}
      {onEpisodes && (
        <button type="button" className="score" onClick={onEpisodes}>
          <LuGrid3X3 aria-hidden="true" /> <span>Bölüm bölüm puanlar</span>
        </button>
      )}
    </div>
  );
};

const Detail = ({ type }) => {
  const { id } = useParams();
  const { find } = useLibrary();
  const { editEntry, editLists, share: sharing } = useUi();
  const { data: film, error, retry } = useAsync((signal) => fetchDetail(type, id, signal), `${type}:${id}`);
  const [view, setView] = useState('list');
  const color = useFilmColor(film?.poster);
  useFlood(film ? color : null);
  usePageTitle(film ? `${film.title}${film.year ? ` (${film.year})` : ''}` : '');

  if (error?.status === 404) {
    return (
      <Notice title="Bu yapım bulunamadı" action={<Link className="button" to="/">Ana sayfaya dön</Link>}>
        Bağlantı hatalı olabilir ya da yapım TMDB’den kaldırılmış olabilir.
      </Notice>
    );
  }
  if (error) return <LoadError onRetry={retry} />;
  if (!film) return <Loading />;

  const entry = find(film.id, film.type);
  const facts = film.type === 'movie'
    ? [film.year, formatRuntime(film.runtime)]
    : [
      film.year && (film.status === 'Ended' && film.lastAirDate?.slice(0, 4) !== film.year
        ? `${film.year}–${film.lastAirDate?.slice(0, 4)}` : film.year),
      film.seasonCount && `${film.seasonCount} sezon`,
      film.episodeCount && `${film.episodeCount} bölüm`,
      SHOW_STATUS[film.status],
      film.networks[0],
    ];
  const discover = type === 'movie' ? '/movies' : '/series';
  const hasEpisodes = film.type === 'tv' && regularSeasons(film.seasons).length > 0;
  const openScores = () => {
    flushSync(() => setView('scores'));
    glideToElement(document.getElementById('bolumler'), 20);
  };

  return (
    <article className="detail" style={filmStyle(color)}>
      <div className="detail-top">
        <div className="detail-grid">
          <div className="detail-poster"><Poster path={film.poster} title={film.title} size="w500" eager /></div>
          <header className="detail-title">
            <h1 className={film.title.length > 34 ? 'long' : ''}>{film.title}</h1>
            {film.localTitle && film.localTitle !== film.title && <p className="local-title">{film.localTitle}</p>}
            <p className="meta">
              {facts.filter(Boolean).map((fact) => <span key={fact}>{fact}</span>)}
            </p>
            <Scores key={film.id} film={film} onEpisodes={hasEpisodes ? openScores : null} />
            <p className="genre-links">
              {film.genreNames.map((g) => <Link key={g.id} to={`${discover}?genres=${g.id}`}>{g.name}</Link>)}
            </p>
          </header>
          <div className="detail-text">
            <div className="actions action-row">
              <button type="button" className="button button-primary" onClick={() => editEntry(film)}>
                {entry ? <><LuCheck /> {statusLabel(entry.status)}</> : <><LuPlus /> Listeye ekle</>}
              </button>
              <button type="button" className="button" onClick={() => editLists(film)}><LuListPlus /> Özel listeler</button>
              <button
                type="button"
                className="button"
                onClick={() => sharing(film)}
              >
                <LuShare2 /> Paylaş
              </button>
            </div>
            {entry && <EntrySummary entry={entry} film={film} />}
            <Expandable
              key={film.id}
              text={film.overview || 'Bu yapım için henüz özet girilmemiş.'}
              lang={film.overviewIsEnglish ? 'en' : undefined}
            />
            {film.overviewIsEnglish && <p className="hint">Türkçe özet henüz yok, İngilizcesi gösteriliyor.</p>}
          </div>
          <div className="detail-side">
            <Still key={film.id} film={film} />
            <WhereToWatch providers={film.providers} />
          </div>
        </div>
        <Billing film={film} />
      </div>

      <div className="page">
        {film.type === 'tv' && <EpisodeTracker key={film.id} show={film} entry={entry} view={view} onView={setView} />}
        {film.cast.length > 0 && (
          <Shelf heading="Oyuncular" className="shelf-cast">
            {film.cast.map((p) => (
              <Link key={p.id} className="cast-card" to={`/person/${p.id}`}>
                <Poster path={p.photo} title={p.name} size="w185" />
                <strong>{p.name}</strong>
                <span className="muted">{p.role}</span>
              </Link>
            ))}
          </Shelf>
        )}
        <TitleTalk key={`${film.type}${film.id}`} title={film} />
        {film.related.length > 0 && (
          <Shelf heading="Benzer yapımlar">
            {film.related.map((t) => <TitleCard key={t.id} title={t} />)}
          </Shelf>
        )}
      </div>
    </article>
  );
};

export default Detail;
