/** Profil görünümünün seçenekleri. Kurallardaki alan adlarıyla aynıdır. */

export const HUES = [
  { value: 25, name: 'Kızıl' },
  { value: 48, name: 'Bakır' },
  { value: 85, name: 'Hardal' },
  { value: 125, name: 'Zeytin' },
  { value: 155, name: 'Çam' },
  { value: 195, name: 'Petrol' },
  { value: 235, name: 'Okyanus' },
  { value: 270, name: 'Gece mavisi' },
  { value: 305, name: 'Mürdüm' },
  { value: 350, name: 'Vişne' },
];

export const SCENES = [
  { value: 'image', name: 'Sahne ya da GIF' },
  { value: 'posters', name: 'Afiş duvarı' },
  { value: 'plain', name: 'Düz renk' },
];

export const EFFECTS = [
  { value: '', name: 'Efektsiz' },
  { value: 'projector', name: 'Projektör ışığı' },
  { value: 'popcorn', name: 'Patlamış mısır' },
  { value: 'rain', name: 'Yağmur' },
  { value: 'snow', name: 'Kar' },
  { value: 'embers', name: 'Köz' },
  { value: 'stars', name: 'Yıldızlar' },
  { value: 'film', name: 'Eski film' },
];

export const FRAMES = [
  { value: '', name: 'Çerçevesiz' },
  { value: 'reel', name: 'Makara' },
  { value: 'bulbs', name: 'Sinema tabelası' },
  { value: 'neon', name: 'Neon' },
  { value: 'gold', name: 'Altın' },
  { value: 'orbit', name: 'Yörünge' },
];

const one = (options, value) => (options.some((o) => o.value === value) ? value : options[0].value);
const CHROMA = 0.115;

/** Bozuk ya da eksik kayıtlarda da güvenle kullanılabilecek görünüm. */
export const readStyle = (profile) => {
  const style = profile?.style ?? {};
  return {
    hue: Number.isFinite(style.hue) ? ((style.hue % 360) + 360) % 360 : null,
    scene: one(SCENES, style.scene),
    effect: one(EFFECTS, style.effect),
    frame: one(FRAMES, style.frame),
    position: Number.isFinite(style.position) ? Math.min(100, Math.max(0, style.position)) : 28,
  };
};

export const hueColor = (hue) => (hue === null ? null : { h: hue, c: CHROMA });

export const SHOWCASE_SIZE = 5;

/** Seçilmemişse favoriler ve en yüksek puanlılar sergilenir. */
export const showcaseOf = (profile, entries = []) => {
  if (profile?.showcase?.length) return profile.showcase.slice(0, SHOWCASE_SIZE);
  return entries
    .filter((e) => e.poster && (e.favorite || e.userRating >= 8))
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || (b.userRating ?? 0) - (a.userRating ?? 0))
    .slice(0, SHOWCASE_SIZE)
    .map((e) => ({ id: Number(e.tmdbId), type: e.mediaType, title: e.title, poster: e.poster }));
};
