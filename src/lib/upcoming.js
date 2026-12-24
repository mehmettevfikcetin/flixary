import { today } from './format';
import { toTitle } from './library';
import { tmdb } from './tmdb';

const LIMIT = 60;
const PRIORITY = { watching: 0, completed: 1, onhold: 2, planned: 3 };

/** Listedeki dizilerin sıradaki bölümleri ve beklenen filmlerin vizyon tarihleri. */
export const fetchUpcoming = async (entries, signal) => {
  const day = today();
  const candidates = entries
    .filter((e) => e.status in PRIORITY
      && (e.mediaType === 'tv' || (e.status === 'planned' && (!e.releaseDate || e.releaseDate >= day))))
    .sort((a, b) => PRIORITY[a.status] - PRIORITY[b.status])
    .slice(0, LIMIT);

  const found = await Promise.all(candidates.map(async (entry) => {
    try {
      const data = await tmdb(`/${entry.mediaType}/${entry.tmdbId}`, {}, signal);
      const title = { ...toTitle(entry), backdrop: entry.backdrop ?? data.backdrop_path };
      if (entry.mediaType === 'movie') {
        return data.release_date >= day ? { title, date: data.release_date, label: 'Vizyonda' } : null;
      }
      const next = data.next_episode_to_air;
      if (!next?.air_date || next.air_date < day) return null;
      return {
        title,
        date: next.air_date,
        label: next.episode_number === 1
          ? `${next.season_number}. sezon başlıyor`
          : `${next.season_number}. sezon ${next.episode_number}. bölüm`,
        name: /^(\d+\. )?(bölüm|episode)( \d+)?$/i.test(next.name ?? '') ? '' : next.name,
      };
    } catch (error) {
      if (signal?.aborted) throw error;
      return null;
    }
  }));
  return found.filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
};

/** Aynı listeyi yeniden sorgulamamak için kararlı anahtar. */
export const upcomingKey = (entries) =>
  entries.map((e) => `${e.mediaType[0]}${e.tmdbId}${e.status[0]}`).sort().join();
