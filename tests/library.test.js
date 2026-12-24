import { describe, expect, it } from 'vitest';
import {
  buildEntry, dateError, entryFields, episodesBefore, findEntry, locateEpisode,
  progressUpdate, uniqueItems, withItem, withoutItem,
} from '../src/lib/library';

const matrix = { tmdbId: 603, mediaType: 'movie', title: 'The Matrix' };

describe('tarih denetimi', () => {
  it('bitiş başlangıçtan önceyse uyarır', () => {
    expect(dateError('2026-05-10', '2026-05-09')).toMatch(/önce olamaz/);
    expect(dateError('2026-05-10', '2026-05-10')).toBeNull();
    expect(dateError('', '2026-05-10')).toBeNull();
  });
});

describe('kayıt alanları', () => {
  it('değiştirilmeden kaydedilen form tarihleri korur', () => {
    const entry = { status: 'completed', userRating: 8, startDate: '2026-01-01', endDate: '2026-01-02' };
    expect(entryFields(entry, { mediaType: 'movie' })).toMatchObject({
      startDate: '2026-01-01', endDate: '2026-01-02', userRating: 8,
    });
  });

  it('boş tarihleri null yapar, bölüm sayısını sınırlar', () => {
    const fields = entryFields({ status: 'watching', progress: 99, startDate: '' }, { mediaType: 'tv', episodeCount: 10 });
    expect(fields).toMatchObject({ progress: 10, startDate: null, endDate: null });
  });

  it('izlenmiş dizide tüm bölümler izlenmiş sayılır', () => {
    expect(entryFields({ status: 'completed', progress: 0 }, { mediaType: 'tv', episodeCount: 62 }).progress).toBe(62);
  });

  it('kayıtta ad, afiş ve bölüm sayısı bulunur, not bulunmaz', () => {
    const entry = buildEntry({
      uid: 'ada', now: 1, form: { status: 'planned' },
      title: { id: 1396, type: 'tv', title: 'Breaking Bad', poster: '/p.jpg', date: '2008-01-20', genres: [18] },
      details: { episodeCount: 62, seasonCount: 5, episodeRuntime: 47 },
    });
    expect(entry).toMatchObject({ tmdbId: 1396, title: 'Breaking Bad', poster: '/p.jpg', episodeCount: 62 });
    expect(entry).not.toHaveProperty('notes');
  });
});

describe('listede arama ve silme', () => {
  it('film ile aynı numaralı diziyi karıştırmaz', () => {
    expect(findEntry([matrix], 603, 'movie')).toBe(matrix);
    expect(findEntry([matrix], 603, 'tv')).toBeNull();
  });

  it('aynı yapımı ikinci kez eklemez', () => {
    expect(withItem([matrix], { ...matrix, addedAt: 2 })).toHaveLength(1);
  });

  it('tekrarlanan kayıtların hepsini kaldırır', () => {
    const items = [matrix, { tmdbId: 1, mediaType: 'movie' }, { ...matrix, addedAt: 2 }];
    expect(withoutItem(items, 603, 'movie')).toEqual([{ tmdbId: 1, mediaType: 'movie' }]);
  });
});

describe('bölüm ilerlemesi', () => {
  const show = { mediaType: 'tv', episodeCount: 10, progress: 0, status: 'planned' };
  const seasons = [
    { season_number: 0, episode_count: 4 },
    { season_number: 1, episode_count: 7 },
    { season_number: 2, episode_count: 3 },
  ];

  it('ilk bölümde izliyorum olur ve başlangıç tarihi yazılır', () => {
    expect(progressUpdate(show, 1, '2026-12-25')).toEqual({ progress: 1, status: 'watching', startDate: '2026-12-25' });
  });

  it('son bölümde izledim olur', () => {
    const update = progressUpdate({ ...show, status: 'watching', progress: 9, startDate: '2026-01-01' }, 10, '2026-12-25');
    expect(update).toEqual({ progress: 10, status: 'completed', endDate: '2026-12-25' });
  });

  it('sıradaki bölümü özel bölümleri saymadan bulur', () => {
    expect(locateEpisode(0, seasons)).toEqual({ season: 1, episode: 1 });
    expect(locateEpisode(7, seasons)).toEqual({ season: 2, episode: 1 });
    expect(locateEpisode(10, seasons)).toBeNull();
    expect(episodesBefore(2, seasons)).toBe(7);
  });
});

describe('eski listelerdeki tekrarlar', () => {
  it('aynı yapımı bir kez gösterir, aynı numaralı film ve diziyi ayırır', () => {
    const items = [matrix, { ...matrix }, { ...matrix, mediaType: 'tv' }];
    expect(uniqueItems(items)).toHaveLength(2);
    expect(uniqueItems(undefined)).toEqual([]);
  });
});
