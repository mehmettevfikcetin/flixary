import { yearOf } from './format';
import { matchesGenre } from './genres';

/** Keşfet filtreleri. Tek kaynak adres çubuğudur: state'te ayrı kopya tutulmaz. */

const ANIME_KEYWORD = 210024;

export const DISCOVER_SORTS = [
  { value: 'popularity.desc', label: 'En popüler' },
  { value: 'vote_average.desc', label: 'En yüksek puanlı' },
  { value: 'date.desc', label: 'En yeni' },
  { value: 'date.asc', label: 'En eski' },
  { value: 'vote_count.desc', label: 'En çok oylanan' },
];

export const LANGUAGES = [
  { code: 'tr', name: 'Türkçe' },
  { code: 'en', name: 'İngilizce' },
  { code: 'ko', name: 'Korece' },
  { code: 'ja', name: 'Japonca' },
  { code: 'fr', name: 'Fransızca' },
  { code: 'de', name: 'Almanca' },
  { code: 'es', name: 'İspanyolca' },
  { code: 'it', name: 'İtalyanca' },
  { code: 'hi', name: 'Hintçe' },
  { code: 'zh', name: 'Çince' },
];

export const TV_STATUSES = [
  { value: '0', label: 'Devam ediyor' },
  { value: '3', label: 'Sona erdi' },
  { value: '4', label: 'İptal edildi' },
];

export const DEFAULT_FILTERS = {
  genres: [],
  yearFrom: '',
  yearTo: '',
  minRating: '',
  sortBy: 'popularity.desc',
  language: '',
  status: '',
  platform: '',
  includeAnime: false,
};

// Eski paylaşılan bağlantılar bu adları kullanıyordu.
const LEGACY_SORTS = { 'primary_release_date.desc': 'date.desc', 'primary_release_date.asc': 'date.asc' };

export const parseFilters = (params) => {
  const sort = params.get('sortBy') ?? '';
  const sortBy = LEGACY_SORTS[sort] ?? sort;
  return {
    genres: (params.get('genres') ?? '').split(',').map(Number).filter(Boolean),
    yearFrom: params.get('yearFrom') ?? '',
    yearTo: params.get('yearTo') ?? '',
    minRating: params.get('minRating') ?? '',
    sortBy: DISCOVER_SORTS.some((s) => s.value === sortBy) ? sortBy : DEFAULT_FILTERS.sortBy,
    language: params.get('language') ?? '',
    status: params.get('status') ?? '',
    platform: params.get('platform') ?? '',
    includeAnime: params.get('includeAnime') === 'true',
  };
};

export const filtersToParams = (filters) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    const text = Array.isArray(value) ? value.join(',') : String(value);
    const fallback = DEFAULT_FILTERS[key];
    if (text && text !== String(Array.isArray(fallback) ? '' : fallback)) params.set(key, text);
  }
  return params;
};

export const countActive = (filters) =>
  [
    filters.genres.length > 0,
    filters.yearFrom || filters.yearTo,
    filters.minRating,
    filters.language,
    filters.status,
    filters.platform,
    filters.includeAnime,
  ].filter(Boolean).length;

export const toDiscoverQuery = (filters, type) => {
  const dateField = type === 'movie' ? 'primary_release_date' : 'first_air_date';
  const byRating = filters.sortBy === 'vote_average.desc';
  return {
    sort_by: filters.sortBy.replace('date', dateField),
    'vote_count.gte': byRating ? 300 : 50,
    with_genres: filters.genres.join(','),
    [`${dateField}.gte`]: filters.yearFrom && `${filters.yearFrom}-01-01`,
    [`${dateField}.lte`]: filters.yearTo && `${filters.yearTo}-12-31`,
    'vote_average.gte': filters.minRating,
    with_original_language: filters.language,
    with_status: type === 'tv' ? filters.status : '',
    with_watch_providers: filters.platform,
    watch_region: filters.platform ? 'TR' : '',
    without_keywords: filters.includeAnime ? '' : ANIME_KEYWORD,
  };
};

/* Arama sonuçları TMDB'de filtrelenemez; gelen sonuçlar burada süzülür. */

export const SEARCH_SORTS = [
  { value: 'relevance', label: 'En alakalı' },
  { value: 'rating', label: 'En yüksek puanlı' },
  { value: 'newest', label: 'En yeni' },
  { value: 'oldest', label: 'En eski' },
];

const SEARCH_COMPARE = {
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  newest: (a, b) => (b.date ?? '').localeCompare(a.date ?? ''),
  oldest: (a, b) => (a.date || '9999').localeCompare(b.date || '9999'),
};

export const filterResults = (items, { genre, year, minRating, sort }) => {
  const filtering = genre || year || minRating;
  const result = items.filter((item) => {
    if (item.type === 'person') return !filtering;
    return matchesGenre(item.genres, genre)
      && (!year || yearOf(item.date) === String(year))
      && (!minRating || (item.rating ?? 0) >= Number(minRating));
  });
  const compare = SEARCH_COMPARE[sort];
  return compare ? result.sort(compare) : result;
};
