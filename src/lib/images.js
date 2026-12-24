const TRUSTED = /^https:\/\/(image\.tmdb\.org|images\.unsplash\.com)\//;

/** Profil kapağı yalnızca bilinen görsel sunucularından yüklenir. */
export const safeBanner = (url) => (typeof url === 'string' && TRUSTED.test(url) ? url : null);
