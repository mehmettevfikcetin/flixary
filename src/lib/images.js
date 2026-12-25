const HOSTS = [
  /^image\.tmdb\.org$/,
  /^images\.unsplash\.com$/,
  /^(i|media\d*)\.giphy\.com$/,
  /^i\.imgur\.com$/,
  /^(media\d*|c)\.tenor\.com$/,
];

const parse = (url) => {
  try { return new URL(String(url).trim()); } catch { return null; }
};

/** Profil görselleri yalnızca bilinen görsel sunucularından yüklenir. */
export const safeImage = (url) => {
  const link = typeof url === 'string' ? parse(url) : null;
  const known = link?.protocol === 'https:' && !link.username && HOSTS.some((h) => h.test(link.hostname));
  return known ? link.href : null;
};
export const safeBanner = safeImage;

/**
 * Yapıştırılan bağlantıyı doğrudan görsel adresine çevirir. Giphy ve Imgur
 * sayfa bağlantıları da olur. Desteklenmeyen adreste null döner.
 */
export const toImageLink = (text) => {
  const link = parse(text);
  if (!link) return null;
  link.protocol = 'https:';
  const host = link.hostname.replace(/^www\./, '');
  if (host === 'giphy.com') {
    const id = /(?:gifs|embed|stickers|clips)\/(?:[\w%-]*-)?([A-Za-z0-9]{8,})/.exec(link.pathname)?.[1];
    return id ? `https://i.giphy.com/media/${id}/giphy.webp` : null;
  }
  if (host === 'imgur.com') {
    const id = /^\/([A-Za-z0-9]{5,8})$/.exec(link.pathname)?.[1];
    return id ? `https://i.imgur.com/${id}.gif` : null;
  }
  // Video uzantıları img içinde oynamaz; aynı dosyanın GIF hâli vardır.
  link.pathname = link.pathname.replace(/\.(gifv|mp4|webm)$/i, '.gif');
  return safeImage(link.href);
};

export const isAnimated = (url) => /giphy|tenor|\.gif|\.webp/i.test(url ?? '');
