import { describe, expect, it } from 'vitest';
import { filterEntries } from '../src/lib/archive';
import {
  DEFAULT_FILTERS, filterResults, filtersToParams, parseFilters, toDiscoverQuery,
} from '../src/lib/filters';
import { formatDay, foldText, formatRuntime, relativeDay } from '../src/lib/format';
import { TV_GENRES, genreName, matchesGenre } from '../src/lib/genres';
import { dominantColor } from '../src/lib/palette';
import { compareTaste, computeStats } from '../src/lib/stats';
import { pickTitle } from '../src/lib/tmdb';

describe('keşfet filtreleri', () => {
  it('adresteki filtreler ilk isteğe girer', () => {
    const filters = parseFilters(new URLSearchParams('genres=878&minRating=8'));
    expect(toDiscoverQuery(filters, 'movie')).toMatchObject({ with_genres: '878', 'vote_average.gte': '8' });
  });

  it('adres ve filtreler karşılıklı çevrilir, temizlenince adres boşalır', () => {
    const filters = { ...DEFAULT_FILTERS, genres: [18, 80], yearFrom: '1990', platform: '8', includeAnime: true };
    expect(parseFilters(filtersToParams(filters))).toEqual(filters);
    expect(filtersToParams(DEFAULT_FILTERS).toString()).toBe('');
  });

  it('dizilerde doğru tarih alanını kullanır, eski bağlantıları tanır', () => {
    const filters = parseFilters(new URLSearchParams('sortBy=primary_release_date.desc'));
    expect(toDiscoverQuery(filters, 'tv').sort_by).toBe('first_air_date.desc');
    expect(toDiscoverQuery(filters, 'movie').sort_by).toBe('primary_release_date.desc');
  });
});

describe('arama filtreleri', () => {
  const items = [
    { type: 'movie', id: 1, date: '2003-05-15', rating: 7, genres: [878] },
    { type: 'tv', id: 2, date: '2008-01-20', rating: 9, genres: [10765] },
    { type: 'person', id: 3 },
  ];

  it('ortak tür adı hem filmleri hem dizileri bulur', () => {
    expect(filterResults(items, { genre: 'bilimkurgu' }).map((i) => i.id)).toEqual([1, 2]);
  });

  it('filtre kalkınca tüm sonuçlar geri gelir', () => {
    expect(filterResults(items, { year: '2003' })).toHaveLength(1);
    expect(filterResults(items, {})).toHaveLength(3);
  });
});

describe('türler', () => {
  it('tüm dizi türlerinin adı vardır', () => {
    for (const { id } of TV_GENRES) expect(genreName(id)).toBeTruthy();
    expect(matchesGenre([10759], 'aksiyon')).toBe(true);
  });
});

describe('başlık seçimi', () => {
  it('Latin harfli adı tercih eder', () => {
    expect(pickTitle('進撃の巨人', '進撃の巨人', 'Titana Saldırı')).toBe('Titana Saldırı');
    expect(pickTitle('Attack on Titan', '進撃の巨人', null)).toBe('Attack on Titan');
    expect(pickTitle(null, '기생충', null)).toBe('기생충');
    expect(pickTitle('WALL·E', 'WALL·E', 'VOL·İ')).toBe('WALL·E');
  });
});

describe('biçimlendirme', () => {
  it('süre ve tarihleri Türkçe yazar', () => {
    expect(formatRuntime(136)).toBe('2 sa 16 dk');
    expect(formatRuntime(120)).toBe('2 sa');
    expect(formatDay('2026-01-05')).toBe('5 Ocak 2026');
    expect(relativeDay('2026-12-26', new Date(2026, 11, 25, 23, 59))).toBe('Yarın');
  });

  it('aramada Türkçe harfleri eşler', () => {
    expect(foldText('IŞIK')).toBe(foldText('ışık'));
    expect(foldText('İstanbul')).toBe('istanbul');
  });
});

describe('arşiv', () => {
  it('süzer ve puana göre sıralar', () => {
    const entries = [
      { title: 'Işık', status: 'completed', mediaType: 'movie', userRating: 7, genres: [18] },
      { title: 'Ayna', status: 'completed', mediaType: 'movie', userRating: 9, genres: [18] },
      { title: 'Dizi', status: 'planned', mediaType: 'tv', genres: [10765] },
    ];
    expect(filterEntries(entries, { status: 'completed', sort: 'mine' }).map((e) => e.title)).toEqual(['Ayna', 'Işık']);
    expect(filterEntries(entries, { text: 'isik' })).toHaveLength(1);
    expect(filterEntries(entries, { genre: 'fantastik' })).toHaveLength(1);
  });
});

describe('istatistik', () => {
  const entries = [
    { mediaType: 'movie', tmdbId: 1, status: 'completed', runtime: 100, userRating: 8.5, genres: [18], endDate: '2026-12-01', releaseDate: '1999-03-31' },
    { mediaType: 'tv', tmdbId: 2, status: 'watching', progress: 4, episodeCount: 10, episodeRuntime: 50, genres: [10765], userRating: 6 },
    { mediaType: 'movie', tmdbId: 3, status: 'completed', genres: [], releaseDate: '1994-01-01' },
  ];
  const stats = computeStats(entries, new Date(2026, 11, 25));

  it('süreyi, puanları ve ayları hesaplar', () => {
    expect(stats.minutes).toBe(100 + 200 + 110);
    expect(stats.ratings[7].count).toBe(1);
    expect(stats.months).toHaveLength(12);
    expect(stats.months[11]).toEqual({ key: '2026-12', movie: 1, tv: 0 });
    expect(stats.undated).toBe(1);
    expect(stats.decades).toEqual([{ decade: 1990, count: 2 }]);
    expect(stats.genres.map((g) => g.name)).toContain('Bilim kurgu ve fantastik');
  });

  it('ortak zevki karşılaştırır', () => {
    const theirs = entries.map((e) => ({ ...e, userRating: 8 }));
    expect(compareTaste(entries, theirs)).toMatchObject({ shared: 3, ratedByBoth: 2, match: null });
  });
});

describe('afiş rengi', () => {
  const fill = (...rgb) => Array.from({ length: 50 }, () => [...rgb, 255]).flat();
  it('baskın tonu bulur, gri afişi gri bırakır', () => {
    const red = dominantColor([...fill(180, 30, 30), ...fill(20, 20, 20)]);
    expect(red.c).toBeGreaterThan(0.08);
    expect(red.h).toBeGreaterThan(15);
    expect(red.h).toBeLessThan(40);
    expect(dominantColor(fill(120, 120, 120))).toEqual({ h: 0, c: 0 });
  });
});
