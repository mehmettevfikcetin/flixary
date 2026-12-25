import { yearOf } from './format';

const BASE = 'https://api.themoviedb.org/3';
const KEY = import.meta.env?.VITE_TMDB_API_KEY;
const TTL = 10 * 60 * 1000;
/** TMDB bundan sonraki sayfaları vermiyor. */
export const MAX_PAGES = 500;

export const imageUrl = (path, size = 'w500') =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : null;

const cache = new Map();

export const tmdb = async (path, params = {}, signal) => {
  const query = new URLSearchParams({ language: 'tr-TR' });
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  }
  const id = `${path}?${query}`;
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < TTL) return hit.data;

  query.set('api_key', KEY ?? '');
  const response = await fetch(`${BASE}${path}?${query}`, { signal });
  if (!response.ok) {
    const error = new Error(`TMDB ${response.status}`);
    error.status = response.status;
    throw error;
  }
  const data = await response.json();
  cache.set(id, { at: Date.now(), data });
  return data;
};

/* Başlık seçimi: İngilizce, olmazsa özgün, olmazsa Türkçe. Latin harfi
   dışında yazılmış adlar (Japonca, Korece...) yalnızca başka seçenek yoksa. */
const hasForeignLetters = (text) => /(?!\p{Script=Latin})\p{L}/u.test(text);

export const pickTitle = (english, original, turkish) => {
  const names = [english, original, turkish].filter(Boolean);
  return names.find((n) => !hasForeignLetters(n)) ?? names[0] ?? 'İsimsiz yapım';
};

const nameOf = (raw) => raw?.title ?? raw?.name ?? null;

/** Film ve dizi yanıtlarını arayüzün kullandığı tek biçime çevirir. */
export const normalize = (raw, type, english) => ({
  id: raw.id,
  type,
  title: pickTitle(nameOf(english), raw.original_title ?? raw.original_name, nameOf(raw)),
  overview: raw.overview || '',
  poster: raw.poster_path ?? null,
  backdrop: raw.backdrop_path ?? null,
  date: raw.release_date || raw.first_air_date || '',
  year: yearOf(raw.release_date || raw.first_air_date),
  rating: raw.vote_average || null,
  votes: raw.vote_count ?? 0,
  popularity: raw.popularity ?? 0,
  genres: raw.genre_ids ?? raw.genres?.map((g) => g.id) ?? [],
});

/** Liste uçları: Türkçe veriler ve İngilizce adlar birlikte istenir. */
export const fetchTitles = async (path, params, type, signal) => {
  const [tr, en] = await Promise.all([
    tmdb(path, params, signal),
    tmdb(path, { ...params, language: 'en-US' }, signal),
  ]);
  const english = new Map(en.results.map((r) => [`${r.media_type ?? type}:${r.id}`, r]));
  return {
    page: tr.page,
    totalPages: Math.min(tr.total_pages ?? 1, MAX_PAGES),
    totalResults: tr.total_results ?? tr.results.length,
    dates: tr.dates,
    items: tr.results
      .map((r) => {
        const kind = r.media_type ?? type;
        if (kind === 'person') {
          return {
            id: r.id, type: 'person', title: r.name, poster: r.profile_path ?? null,
            department: r.known_for_department, popularity: r.popularity ?? 0,
          };
        }
        return kind === 'movie' || kind === 'tv'
          ? normalize(r, kind, english.get(`${kind}:${r.id}`))
          : null;
      })
      .filter(Boolean),
  };
};

const TR = 'TR';
const uniqueProviders = (list = []) =>
  [...new Map(list.map((p) => [p.provider_id, p])).values()]
    .map((p) => ({ id: p.provider_id, name: p.provider_name, logo: p.logo_path }));

export const fetchDetail = async (type, id, signal) => {
  const extra = type === 'movie'
    ? 'credits,videos,recommendations,similar,watch/providers,external_ids'
    : 'aggregate_credits,videos,recommendations,similar,watch/providers,external_ids';
  const [tr, en] = await Promise.all([
    tmdb(`/${type}/${id}`, { append_to_response: extra, include_video_language: 'tr,en,null' }, signal),
    tmdb(`/${type}/${id}`, { append_to_response: 'recommendations,similar', language: 'en-US' }, signal),
  ]);

  const english = new Map(
    [...(en.recommendations?.results ?? []), ...(en.similar?.results ?? [])].map((r) => [r.id, r]),
  );
  const related = (tr.recommendations?.results?.length ? tr.recommendations : tr.similar)?.results ?? [];

  const credits = tr.credits ?? tr.aggregate_credits ?? { cast: [], crew: [] };
  const crewByJob = (...jobs) => [...new Map(
    credits.crew
      .filter((c) => jobs.includes(c.job) || c.jobs?.some((j) => jobs.includes(j.job)))
      .map((c) => [c.id, { id: c.id, name: c.name }]),
  ).values()];

  const videos = (tr.videos?.results ?? []).filter((v) => v.site === 'YouTube');
  const trailer = videos.find((v) => v.type === 'Trailer' && v.iso_639_1 === 'tr')
    ?? videos.find((v) => v.type === 'Trailer' && v.official)
    ?? videos.find((v) => v.type === 'Trailer')
    ?? videos.find((v) => v.type === 'Teaser')
    ?? null;

  const offers = tr['watch/providers']?.results?.[TR];
  const overviewIsEnglish = !tr.overview && !!en.overview;

  return {
    ...normalize(tr, type, en),
    localTitle: nameOf(tr),
    originalTitle: tr.original_title ?? tr.original_name ?? '',
    overview: tr.overview || en.overview || '',
    overviewIsEnglish,
    tagline: tr.tagline || '',
    genreNames: tr.genres?.map((g) => ({ id: g.id, name: g.name })) ?? [],
    runtime: tr.runtime || null,
    status: tr.status,
    imdbId: tr.external_ids?.imdb_id || tr.imdb_id || null,
    episodeCount: tr.number_of_episodes || null,
    seasonCount: tr.number_of_seasons || null,
    episodeRuntime: tr.episode_run_time?.[0] || tr.last_episode_to_air?.runtime || null,
    seasons: tr.seasons ?? [],
    nextEpisode: tr.next_episode_to_air ?? null,
    lastEpisode: tr.last_episode_to_air ?? null,
    lastAirDate: tr.last_air_date ?? null,
    networks: tr.networks?.map((n) => n.name) ?? [],
    directors: type === 'movie' ? crewByJob('Director') : [],
    creators: tr.created_by?.map((c) => ({ id: c.id, name: c.name })) ?? [],
    writers: crewByJob('Screenplay', 'Writer').slice(0, 3),
    composers: crewByJob('Original Music Composer').slice(0, 2),
    cast: credits.cast.slice(0, 18).map((c) => ({
      id: c.id,
      name: c.name,
      photo: c.profile_path,
      role: c.character ?? c.roles?.[0]?.character ?? '',
    })),
    trailer: trailer && { key: trailer.key, name: trailer.name },
    providers: offers
      ? {
        link: offers.link,
        stream: uniqueProviders([...(offers.flatrate ?? []), ...(offers.free ?? []), ...(offers.ads ?? [])]),
        rent: uniqueProviders([...(offers.rent ?? []), ...(offers.buy ?? [])]),
      }
      : null,
    related: related.slice(0, 18).map((r) => normalize(r, r.media_type ?? type, english.get(r.id))),
  };
};

/** Kayda eklenecek süre ve bölüm bilgileri. Alınamazsa ekleme yine de yapılır. */
export const fetchEntryDetails = async (type, id) => {
  try {
    const d = await tmdb(`/${type}/${id}`);
    return {
      runtime: d.runtime || null,
      episodeCount: d.number_of_episodes || null,
      seasonCount: d.number_of_seasons || null,
      episodeRuntime: d.episode_run_time?.[0] || d.last_episode_to_air?.runtime || null,
      genres: d.genres?.map((g) => g.id) ?? null,
    };
  } catch {
    return null;
  }
};

export const fetchSeason = (id, season, signal) => tmdb(`/tv/${id}/season/${season}`, {}, signal);

export const fetchPerson = async (id, signal) => {
  const [tr, en] = await Promise.all([
    tmdb(`/person/${id}`, { append_to_response: 'combined_credits' }, signal),
    tmdb(`/person/${id}`, { append_to_response: 'combined_credits', language: 'en-US' }, signal),
  ]);
  const english = new Map(
    [...en.combined_credits.cast, ...en.combined_credits.crew].map((c) => [`${c.media_type}:${c.id}`, c]),
  );
  const isActor = tr.known_for_department === 'Acting';
  const source = isActor ? tr.combined_credits.cast : tr.combined_credits.crew;
  const seen = new Map();
  for (const c of source) {
    const key = `${c.media_type}:${c.id}`;
    // Talk show ve haber konukluklarını filmografiye katma.
    if (c.genre_ids?.some((g) => g === 10767 || g === 10763)) continue;
    if (!seen.has(key)) {
      seen.set(key, {
        ...normalize(c, c.media_type, english.get(key)),
        role: isActor ? c.character : c.job,
      });
    }
  }
  return {
    id: tr.id,
    name: tr.name,
    photo: tr.profile_path,
    biography: tr.biography || en.biography || '',
    birthday: tr.birthday,
    deathday: tr.deathday,
    birthplace: tr.place_of_birth,
    isActor,
    credits: [...seen.values()].sort((a, b) => b.votes - a.votes),
  };
};

/** Türkiye'de abonelikle izlenebilen platformlar, öncelik sırasıyla. */
export const fetchPlatforms = async (type, signal) => {
  const data = await tmdb(`/watch/providers/${type}`, { watch_region: TR }, signal);
  return data.results
    .map((p) => ({ id: p.provider_id, name: p.provider_name, logo: p.logo_path, order: p.display_priorities?.[TR] ?? 999 }))
    .sort((a, b) => a.order - b.order)
    .slice(0, 12);
};
