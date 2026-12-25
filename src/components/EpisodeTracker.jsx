import { lazy, Suspense, useState } from 'react';
import { LuCheck } from 'react-icons/lu';
import { formatDay, formatRuntime, today } from '../lib/format';
import { episodesBefore, locateEpisode, regularSeasons } from '../lib/library';
import { fetchSeason } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { useAuth, useLibrary, useUi } from '../state/contexts';
import { LoadError, Loading, Perforations, Segments } from './Basics';

const EpisodeGraph = lazy(() => import('./EpisodeGraph'));
const VIEWS = [{ value: 'list', label: 'Bölüm listesi' }, { value: 'scores', label: 'Puan haritası' }];

/** Bölümler sırayla izlenmiş sayılır; seçilen bölüm "buraya kadar izledim" demektir. */
export const EpisodeTracker = ({ show, entry, view, onView }) => {
  const { user } = useAuth();
  const { add, setProgress } = useLibrary();
  const { editEntry } = useUi();
  const seasons = regularSeasons(show.seasons);
  const watched = entry?.progress ?? 0;
  const next = locateEpisode(watched, seasons);
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const number = picked ?? next?.season ?? seasons.at(-1)?.season_number ?? null;
  const { data, error, retry } = useAsync(
    (signal) => fetchSeason(show.id, number, signal),
    number ? `season:${show.id}:${number}` : null,
  );

  if (!seasons.length) return null;
  const before = episodesBefore(number, seasons);
  const day = today();

  const mark = async (position) => {
    if (!user) { editEntry(show); return; }
    const target = before + position;
    setBusy(true);
    if (!entry) {
      await add(show, { status: 'watching', progress: target, startDate: day });
    } else {
      // Son izlenen bölüme yeniden basmak işareti kaldırır.
      await setProgress(
        { ...entry, episodeCount: show.episodeCount || entry.episodeCount },
        target === watched ? target - 1 : target,
      );
    }
    // Kullanıcı aynı sezonda çalışmaya devam edebilsin.
    setPicked(number);
    setBusy(false);
  };

  return (
    <section className="episodes" id="bolumler">
      <header className="section-head">
        <h2>Bölümler</h2>
        <Segments label="Görünüm" options={VIEWS} value={view} onChange={onView} />
        {entry && <span className="muted">{show.episodeCount ? `${show.episodeCount} bölümün ${watched} tanesini izledin` : `${watched} bölüm izledin`}</span>}
      </header>
      {view === 'scores' && <Suspense fallback={<Loading />}><EpisodeGraph show={show} /></Suspense>}
      {view === 'list' && entry && <Perforations value={watched} max={show.episodeCount} />}
      {view === 'list' && <div className="season-tabs" role="group" aria-label="Sezon">
        {seasons.map((s) => {
          const done = watched >= episodesBefore(s.season_number, seasons) + s.episode_count;
          return (
            <button key={s.id} type="button" aria-pressed={s.season_number === number} onClick={() => setPicked(s.season_number)}>
              {s.season_number}. sezon {done && <LuCheck aria-label="izlendi" />}
            </button>
          );
        })}
      </div>}
      {view === 'list' && error && <LoadError what="Bölümler" onRetry={retry} />}
      {view === 'list' && !data && !error && <Loading />}
      {view === 'list' && data && (
        <ol className="episode-list">
          {data.episodes.map((episode, i) => {
            const position = i + 1;
            const seen = before + position <= watched;
            const aired = episode.air_date && episode.air_date <= day;
            return (
              <li key={episode.id} className={seen ? 'seen' : ''}>
                <span className="episode-number">{episode.episode_number}</span>
                <div>
                  <strong>{episode.name}</strong>
                  <span className="muted">
                    {[formatDay(episode.air_date), formatRuntime(episode.runtime)].filter(Boolean).join(', ') || 'Tarihi belli değil'}
                  </span>
                </div>
                {aired ? (
                  <button
                    type="button"
                    className="episode-check"
                    aria-pressed={seen}
                    aria-label={seen ? `${position}. bölüm izlendi` : `${position}. bölüme kadar izledim`}
                    title={seen ? 'İzlendi' : 'Buraya kadar izledim'}
                    disabled={busy}
                    onClick={() => mark(position)}
                  >
                    <LuCheck />
                  </button>
                ) : <span className="muted episode-soon">Yayınlanmadı</span>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
