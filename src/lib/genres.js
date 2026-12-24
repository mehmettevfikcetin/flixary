export const MOVIE_GENRES = [
  { id: 28, name: 'Aksiyon' },
  { id: 12, name: 'Macera' },
  { id: 16, name: 'Animasyon' },
  { id: 35, name: 'Komedi' },
  { id: 80, name: 'Suç' },
  { id: 99, name: 'Belgesel' },
  { id: 18, name: 'Dram' },
  { id: 10751, name: 'Aile' },
  { id: 14, name: 'Fantastik' },
  { id: 36, name: 'Tarih' },
  { id: 27, name: 'Korku' },
  { id: 10402, name: 'Müzik' },
  { id: 9648, name: 'Gizem' },
  { id: 10749, name: 'Romantik' },
  { id: 878, name: 'Bilim kurgu' },
  { id: 53, name: 'Gerilim' },
  { id: 10752, name: 'Savaş' },
  { id: 37, name: 'Western' },
  { id: 10770, name: 'TV filmi' },
];

export const TV_GENRES = [
  { id: 10759, name: 'Aksiyon ve macera' },
  { id: 16, name: 'Animasyon' },
  { id: 35, name: 'Komedi' },
  { id: 80, name: 'Suç' },
  { id: 99, name: 'Belgesel' },
  { id: 18, name: 'Dram' },
  { id: 10751, name: 'Aile' },
  { id: 10762, name: 'Çocuk' },
  { id: 9648, name: 'Gizem' },
  { id: 10763, name: 'Haber' },
  { id: 10764, name: 'Reality' },
  { id: 10765, name: 'Bilim kurgu ve fantastik' },
  { id: 10766, name: 'Pembe dizi' },
  { id: 10767, name: 'Talk show' },
  { id: 10768, name: 'Savaş ve politika' },
  { id: 37, name: 'Western' },
];

export const genresFor = (type) => (type === 'tv' ? TV_GENRES : MOVIE_GENRES);

const NAMES = new Map([...MOVIE_GENRES, ...TV_GENRES].map((g) => [g.id, g.name]));
export const genreName = (id) => NAMES.get(id) ?? null;

/**
 * Film ve dizilerin birlikte listelendiği yerler için ortak türler.
 * TMDB dizilerde bazı türleri birleştirdiğinden (örneğin 10765) bir ad
 * birden fazla kimliğe karşılık gelir.
 */
export const COMMON_GENRES = [
  { key: 'aksiyon', name: 'Aksiyon', ids: [28, 10759] },
  { key: 'macera', name: 'Macera', ids: [12, 10759] },
  { key: 'animasyon', name: 'Animasyon', ids: [16] },
  { key: 'komedi', name: 'Komedi', ids: [35] },
  { key: 'suc', name: 'Suç', ids: [80] },
  { key: 'belgesel', name: 'Belgesel', ids: [99] },
  { key: 'dram', name: 'Dram', ids: [18] },
  { key: 'aile', name: 'Aile', ids: [10751, 10762] },
  { key: 'fantastik', name: 'Fantastik', ids: [14, 10765] },
  { key: 'bilimkurgu', name: 'Bilim kurgu', ids: [878, 10765] },
  { key: 'gizem', name: 'Gizem', ids: [9648] },
  { key: 'gerilim', name: 'Gerilim', ids: [53] },
  { key: 'korku', name: 'Korku', ids: [27] },
  { key: 'romantik', name: 'Romantik', ids: [10749] },
  { key: 'savas', name: 'Savaş', ids: [10752, 10768] },
  { key: 'tarih', name: 'Tarih', ids: [36] },
  { key: 'muzik', name: 'Müzik', ids: [10402] },
  { key: 'western', name: 'Western', ids: [37] },
  { key: 'reality', name: 'Reality', ids: [10764] },
  { key: 'talkshow', name: 'Talk show', ids: [10767] },
];

export const matchesGenre = (genreIds, key) => {
  if (!key) return true;
  const genre = COMMON_GENRES.find((g) => g.key === key);
  return !!genre && genre.ids.some((id) => genreIds?.includes(id));
};
