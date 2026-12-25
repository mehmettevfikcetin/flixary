import { useState } from 'react';
import { episodeKey, extremes, fetchEpisodeScores, imdbCoverage, scoreBy, tierOf, TIERS } from '../lib/episodeScores';
import { formatDay, formatNumber, formatRuntime, formatScore } from '../lib/format';
import { imdbUrl } from '../lib/imdb';
import { imageUrl } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { LoadError, Loading, Segments } from './Basics';
import { Dialog } from './Dialog';

/** Bundan uzun sezonlarda tablo yerine alta kayan kareler kullanılır. */
const TABLE_LIMIT = 30;
const NAMES = { imdb: 'IMDb', tmdb: 'TMDB' };
const SOURCES = Object.entries(NAMES).map(([value, label]) => ({ value, label }));
const code = (e) => `${e.season}. sezon ${e.number}. bölüm`;

const Cell = ({ episode, selected, onSelect, delay }) => (
  <button
    type="button"
    className={`score-cell ${episode.borrowed ? 'borrowed' : ''}`}
    data-tier={tierOf(episode.score)}
    aria-pressed={selected === episodeKey(episode)}
    aria-label={`${code(episode)}, ${episode.name}: ${episode.score ? formatScore(episode.score) : 'puan yok'}`}
    style={{ '--d': `${Math.min(delay * 16, 520)}ms` }}
    onClick={() => onSelect(episodeKey(episode))}
  >
    {episode.score ? formatScore(episode.score) : '–'}
  </button>
);

const EpisodeCard = ({ episode }) => (
  <div className="episode-card">
    {episode.still && <img src={imageUrl(episode.still, 'w300')} alt="" />}
    <div className="episode-card-head">
      <span className={`score-cell ${episode.borrowed ? 'borrowed' : ''}`} data-tier={tierOf(episode.score)}>{episode.score ? formatScore(episode.score) : '–'}</span>
      <div>
        <strong>{episode.name}</strong>
        <span className="muted">{code(episode)}</span>
      </div>
    </div>
    <p className="muted">
      {[formatDay(episode.date), formatRuntime(episode.runtime)].filter(Boolean).join(', ')}
    </p>
    <p className="episode-sources">
      {episode.imdbId && (
        <a href={imdbUrl(episode.imdbId)} target="_blank" rel="noreferrer">
          <b className="score-source imdb">IMDb</b>{episode.imdb ? formatScore(episode.imdb) : 'Sayfasını aç'}
        </a>
      )}
      {episode.tmdb && <span><b className="score-source tmdb">TMDB</b>{formatScore(episode.tmdb)} <span className="muted">{formatNumber(episode.votes)} oy</span></span>}
    </p>
    {episode.overview && <p>{episode.overview}</p>}
  </div>
);

const Table = ({ seasons, selected, onSelect }) => {
  const rows = Math.max(...seasons.flatMap((s) => s.episodes.map((e) => e.number)));
  return (
    <div className="score-scroll">
      <table className="score-table">
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Bölüm</span></th>
            {seasons.map((s) => <th key={s.number} scope="col">S{s.number}</th>)}
          </tr>
          <tr className="score-average">
            <th scope="row">Ort.</th>
            {seasons.map((s) => <td key={s.number}>{s.average ? formatScore(s.average) : '–'}</td>)}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, row) => (
            <tr key={row}>
              <th scope="row">{row + 1}</th>
              {seasons.map((s, column) => {
                const episode = s.episodes.find((e) => e.number === row + 1);
                return (
                  <td key={s.number}>
                    {episode && <Cell episode={episode} selected={selected} onSelect={onSelect} delay={row + column * 2} />}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const Blocks = ({ seasons, selected, onSelect }) => (
  <div className="score-blocks">
    {seasons.map((s) => (
      <section key={s.number}>
        <h3>{s.number}. sezon {s.average && <span className="muted">ortalama {formatScore(s.average)}</span>}</h3>
        <div>
          {s.episodes.map((e, i) => <Cell key={e.number} episode={e} selected={selected} onSelect={onSelect} delay={i} />)}
        </div>
      </section>
    ))}
  </div>
);

/** Bütün bölümlerin puanı bir arada: iyi giden ve düşen sezonlar bir bakışta görünür. */
const EpisodeGraph = ({ show }) => {
  const { data, error, retry } = useAsync((signal) => fetchEpisodeScores(show, signal), `scores:${show.id}`);
  const [picked, setPicked] = useState(null);
  const [wanted, setWanted] = useState(null);
  const [sheet, setSheet] = useState(false);

  if (error) return <LoadError what="Bölüm puanları" onRetry={retry} />;
  if (!data) return <Loading />;

  const imdb = imdbCoverage(data.seasons);
  const source = wanted ?? (imdb.enough ? 'imdb' : 'tmdb');
  const seasons = scoreBy(data.seasons, source);
  if (!seasons.length) return <p className="muted">Bu dizinin bölümlerine henüz puan verilmemiş.</p>;

  const { best, worst } = extremes(seasons, source);
  const episodes = seasons.flatMap((s) => s.episodes);
  const selected = episodes.find((e) => episodeKey(e) === picked) ?? best ?? episodes[0];
  const borrows = episodes.some((e) => e.borrowed);
  const select = (key) => {
    setPicked(key);
    if (matchMedia('(max-width: 900px)').matches) setSheet(true);
  };
  const View = seasons.some((s) => s.episodes.length > TABLE_LIMIT) ? Blocks : Table;

  return (
    <div className="scores-view">
      <div className="score-main">
        {imdb.found > 0 && <Segments label="Puan kaynağı" options={SOURCES} value={source} onChange={setWanted} />}
        <div className="score-highlights">
          {best && <button type="button" onClick={() => select(episodeKey(best))}><span>En sevilen</span><strong>{best.name}</strong></button>}
          {worst && <button type="button" onClick={() => select(episodeKey(worst))}><span>En az sevilen</span><strong>{worst.name}</strong></button>}
        </div>
        <View key={source} seasons={seasons} selected={episodeKey(selected)} onSelect={select} />
        <ul className="score-legend">
          {TIERS.map((t) => <li key={t.key}><i data-tier={t.key} />{t.name}</li>)}
          {borrows && <li><i className="borrowed" data-tier="none" />{NAMES[source === 'imdb' ? 'tmdb' : 'imdb']} puanı</li>}
        </ul>
        <p className="hint">
          Puanlar {NAMES[source]} kullanıcılarının oylarıdır.
          {borrows && ` ${NAMES[source]} puanı bulunmayan bölümler çerçeveli görünür ve ortalamaya katılmaz.`}
          {source === 'tmdb' && wanted === null && imdb.found > 0 && ` IMDb puanlarının yalnızca ${imdb.found} tanesine ulaşılabildiği için harita TMDB ile açıldı.`}
          {' '}Bir kareye dokununca bölümün ayrıntısı açılır.
        </p>
        {data.imdbFailed && (
          <p className="hint">IMDb puanları şu anda alınamadı. <button type="button" className="text-button" onClick={retry}>Yeniden dene</button></p>
        )}
      </div>
      <aside className="score-side"><EpisodeCard key={episodeKey(selected)} episode={selected} /></aside>
      {sheet && <Dialog title={code(selected)} size="small" onClose={() => setSheet(false)}><EpisodeCard episode={selected} /></Dialog>}
    </div>
  );
};

export default EpisodeGraph;
