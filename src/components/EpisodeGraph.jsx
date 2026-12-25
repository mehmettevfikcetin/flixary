import { useState } from 'react';
import { extremes, fetchEpisodeScores, tierOf, TIERS } from '../lib/episodeScores';
import { formatDay, formatNumber, formatRuntime, formatScore } from '../lib/format';
import { imageUrl } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { LoadError, Loading } from './Basics';
import { Dialog } from './Dialog';

/** Bundan uzun sezonlarda tablo yerine alta kayan kareler kullanılır. */
const TABLE_LIMIT = 30;
const code = (e) => `${e.season}. sezon ${e.number}. bölüm`;

const Cell = ({ episode, selected, onSelect, delay }) => (
  <button
    type="button"
    className="score-cell"
    data-tier={tierOf(episode.score)}
    aria-pressed={selected}
    aria-label={`${code(episode)}, ${episode.name}: ${episode.score ? formatScore(episode.score) : 'puan yok'}`}
    style={{ '--d': `${Math.min(delay * 16, 520)}ms` }}
    onClick={() => onSelect(episode)}
  >
    {episode.score ? formatScore(episode.score) : '–'}
  </button>
);

const EpisodeCard = ({ episode }) => (
  <div className="episode-card">
    {episode.still && <img src={imageUrl(episode.still, 'w300')} alt="" />}
    <div className="episode-card-head">
      <span className="score-cell" data-tier={tierOf(episode.score)}>{episode.score ? formatScore(episode.score) : '–'}</span>
      <div>
        <strong>{episode.name}</strong>
        <span className="muted">{code(episode)}</span>
      </div>
    </div>
    <p className="muted">
      {[formatDay(episode.date), formatRuntime(episode.runtime), episode.votes > 0 && `${formatNumber(episode.votes)} oy`].filter(Boolean).join(', ')}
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
            {seasons.map((s) => <td key={s.number}>{formatScore(s.average)}</td>)}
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
                    {episode && <Cell episode={episode} selected={episode === selected} onSelect={onSelect} delay={row + column * 2} />}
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
        <h3>{s.number}. sezon <span className="muted">ortalama {formatScore(s.average)}</span></h3>
        <div>
          {s.episodes.map((e, i) => <Cell key={e.number} episode={e} selected={e === selected} onSelect={onSelect} delay={i} />)}
        </div>
      </section>
    ))}
  </div>
);

/** Bütün bölümlerin puanı bir arada: iyi giden ve düşen sezonlar bir bakışta görünür. */
const EpisodeGraph = ({ show }) => {
  const { data, error, retry } = useAsync((signal) => fetchEpisodeScores(show, signal), `scores:${show.id}`);
  const [picked, setPicked] = useState(null);
  const [sheet, setSheet] = useState(false);

  if (error) return <LoadError what="Bölüm puanları" onRetry={retry} />;
  if (!data) return <Loading />;
  if (!data.length) return <p className="muted">Bu dizinin bölümlerine henüz puan verilmemiş.</p>;

  const { best, worst } = extremes(data);
  const selected = picked ?? best;
  const select = (episode) => {
    setPicked(episode);
    if (matchMedia('(max-width: 900px)').matches) setSheet(true);
  };
  const View = data.some((s) => s.episodes.length > TABLE_LIMIT) ? Blocks : Table;

  return (
    <div className="scores-view">
      <div className="score-main">
        <div className="score-highlights">
          {best && <button type="button" onClick={() => select(best)}><span>En sevilen</span><strong>{best.name}</strong></button>}
          {worst && <button type="button" onClick={() => select(worst)}><span>En az sevilen</span><strong>{worst.name}</strong></button>}
        </div>
        <View seasons={data} selected={selected} onSelect={select} />
        <ul className="score-legend">
          {TIERS.map((t) => <li key={t.key}><i data-tier={t.key} />{t.name}</li>)}
        </ul>
        <p className="hint">Puanlar TMDB kullanıcılarının oylarıdır. Bir kareye dokununca bölümün ayrıntısı açılır.</p>
      </div>
      <aside className="score-side"><EpisodeCard key={`${selected.season}-${selected.number}`} episode={selected} /></aside>
      {sheet && <Dialog title={code(selected)} size="small" onClose={() => setSheet(false)}><EpisodeCard episode={selected} /></Dialog>}
    </div>
  );
};

export default EpisodeGraph;
