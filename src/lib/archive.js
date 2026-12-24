import { foldText, toDate, yearOf } from './format';
import { matchesGenre } from './genres';

export const SORTS = [
  { value: 'added', label: 'Son eklenen' },
  { value: 'watched', label: 'Son izlenen' },
  { value: 'mine', label: 'Verdiğim puan' },
  { value: 'rating', label: 'TMDB puanı' },
  { value: 'title', label: 'Ada göre' },
  { value: 'newest', label: 'Yapım yılı, yeni' },
  { value: 'oldest', label: 'Yapım yılı, eski' },
];

const time = (value) => toDate(value)?.getTime() ?? 0;
const byTitle = (a, b) => (a.title ?? '').localeCompare(b.title ?? '', 'tr');

const COMPARE = {
  added: (a, b) => time(b.createdAt) - time(a.createdAt),
  watched: (a, b) => (b.endDate ?? '').localeCompare(a.endDate ?? ''),
  mine: (a, b) => (b.userRating ?? 0) - (a.userRating ?? 0),
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  title: byTitle,
  newest: (a, b) => yearOf(b.releaseDate).localeCompare(yearOf(a.releaseDate)),
  oldest: (a, b) => (yearOf(a.releaseDate) || '9999').localeCompare(yearOf(b.releaseDate) || '9999'),
};

export const filterEntries = (entries, { status, type, genre, text, favorite, sort = 'added' }) => {
  const needle = foldText(text).trim();
  return entries
    .filter((e) => (!status || e.status === status)
      && (!type || e.mediaType === type)
      && (!favorite || e.favorite)
      && matchesGenre(e.genres, genre)
      && (!needle || foldText(e.title).includes(needle)))
    .sort((a, b) => (COMPARE[sort] ?? COMPARE.added)(a, b) || byTitle(a, b));
};
