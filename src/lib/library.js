import { today } from './format';

/** Firestore kayıtlarıyla ilgili saf mantık; ağ ya da React bilmez. */

export const isSameTitle = (a, b) =>
  Number(a.tmdbId) === Number(b.tmdbId) && a.mediaType === b.mediaType;

export const findEntries = (entries, tmdbId, mediaType) =>
  entries.filter((e) => isSameTitle(e, { tmdbId, mediaType }));

export const findEntry = (entries, tmdbId, mediaType) =>
  findEntries(entries, tmdbId, mediaType)[0] ?? null;

export const entryId = (uid, tmdbId, mediaType) => `${uid}_${mediaType}_${tmdbId}`;

export const dateError = (startDate, endDate) =>
  startDate && endDate && endDate < startDate
    ? 'Bitiş tarihi başlangıçtan önce olamaz.'
    : null;

const clampProgress = (progress, total) => {
  const value = Math.max(0, Math.floor(Number(progress) || 0));
  return total ? Math.min(value, total) : value;
};

/** Formdan gelen değerleri kayda yazılacak alanlara çevirir. */
export const entryFields = (form, { mediaType, episodeCount }) => {
  const progress = mediaType !== 'tv'
    ? 0
    : form.status === 'completed' && episodeCount
      ? episodeCount
      : clampProgress(form.progress, episodeCount);
  return {
    status: form.status,
    userRating: form.userRating || null,
    progress,
    startDate: form.startDate || null,
    endDate: form.endDate || null,
    favorite: !!form.favorite,
  };
};

export const buildEntry = ({ uid, title, details, form, now }) => ({
  uid,
  tmdbId: title.id,
  mediaType: title.type,
  title: title.title,
  poster: title.poster ?? null,
  backdrop: title.backdrop ?? null,
  rating: title.rating ?? null,
  releaseDate: title.date || null,
  genres: title.genres ?? [],
  runtime: details?.runtime ?? null,
  episodeCount: details?.episodeCount ?? null,
  seasonCount: details?.seasonCount ?? null,
  episodeRuntime: details?.episodeRuntime ?? null,
  rewatchCount: 0,
  ...entryFields(form, { mediaType: title.type, episodeCount: details?.episodeCount }),
  createdAt: now,
  updatedAt: now,
});

/**
 * İzlenen bölüm sayısını değiştirir ve durumu buna uydurur:
 * ilk bölümde "izliyorum", son bölümde "izledim" olur.
 */
export const progressUpdate = (entry, nextProgress, day = today()) => {
  const total = entry.episodeCount || null;
  const progress = clampProgress(nextProgress, total);
  const update = { progress };
  if (total && progress === total) {
    update.status = 'completed';
    if (!entry.endDate) update.endDate = day;
  } else if (progress > 0 && entry.status !== 'watching') {
    update.status = 'watching';
    if (entry.status === 'completed') update.endDate = null;
  }
  if (progress > 0 && !entry.startDate) update.startDate = day;
  return update;
};

/** Özel sezonlar (0) sayılmadan, sıradaki bölümün sezon ve numarası. */
export const locateEpisode = (watched, seasons) => {
  let left = watched;
  for (const season of regularSeasons(seasons)) {
    if (left < season.episode_count) {
      return { season: season.season_number, episode: left + 1 };
    }
    left -= season.episode_count;
  }
  return null;
};

export const regularSeasons = (seasons) =>
  (seasons ?? []).filter((s) => s.season_number > 0 && s.episode_count > 0);

/** Verilen sezondan önceki bölümlerin toplamı. */
export const episodesBefore = (seasonNumber, seasons) =>
  regularSeasons(seasons)
    .filter((s) => s.season_number < seasonNumber)
    .reduce((sum, s) => sum + s.episode_count, 0);

/**
 * İki kişinin birlikte izleyebileceği yapımlar. Önce ikisinin de planladıkları;
 * hiç yoksa birinin planlayıp ikisinin de henüz izlemedikleri.
 */
export const sharedPlans = (mine, theirs) => {
  const key = (e) => `${e.mediaType}:${e.tmdbId}`;
  const index = (entries) => new Map(entries.map((e) => [key(e), e.status]));
  const [ours, others] = [index(mine), index(theirs)];
  const planned = [...new Map([...mine, ...theirs].filter((e) => e.status === 'planned').map((e) => [key(e), e])).values()];
  const both = planned.filter((e) => ours.get(key(e)) === 'planned' && others.get(key(e)) === 'planned');
  if (both.length) return { shared: true, items: both };
  const open = (status) => status === undefined || status === 'planned';
  return { shared: false, items: planned.filter((e) => open(ours.get(key(e))) && open(others.get(key(e)))) };
};

/* Özel listeler */

export const listItem = (title, addedAt) => ({
  tmdbId: title.id,
  mediaType: title.type,
  title: title.title,
  poster: title.poster ?? null,
  releaseDate: title.date || null,
  addedAt,
});

/** Eski sürümde aynı yapım bir listeye iki kez girebiliyordu. */
export const uniqueItems = (items = []) =>
  [...new Map(items.map((i) => [`${i.mediaType}:${i.tmdbId}`, i])).values()];

export const listHas = (list, tmdbId, mediaType) =>
  !!list.items?.some((i) => isSameTitle(i, { tmdbId, mediaType }));

export const withItem = (items = [], item) =>
  items.some((i) => isSameTitle(i, item)) ? items : [...items, item];

/** Aynı yapım listede birden fazla kez varsa hepsini kaldırır. */
export const withoutItem = (items = [], tmdbId, mediaType) =>
  items.filter((i) => !isSameTitle(i, { tmdbId, mediaType }));

/** Kayıt ya da liste öğesini arayüzün kullandığı ortak biçime çevirir. */
export const toTitle = (record) => ({
  id: Number(record.tmdbId),
  type: record.mediaType,
  title: record.title || 'İsimsiz yapım',
  poster: record.poster ?? null,
  backdrop: record.backdrop ?? null,
  date: record.releaseDate ?? '',
  rating: record.rating ?? null,
  genres: record.genres ?? [],
});
