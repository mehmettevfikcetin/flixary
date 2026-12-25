/** Akışla ilgili saf mantık; ağ ya da React bilmez. */

const LAST = 9999999999999;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

/** Ada göre sıralanınca en yeni gönderi başa gelir; ek dizin gerekmez. */
export const newPostId = (now = Date.now()) => {
  const random = Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => LETTERS[n % LETTERS.length]);
  return `${String(LAST - now).padStart(13, '0')}_${random.join('')}`;
};

export const titleKey = (title) => `${title.type}_${title.id}`;

/** Gönderide saklanan kısa künye. */
export const slimTitle = (title) => (title
  ? { id: Number(title.id), type: title.type, title: String(title.title).slice(0, 200), poster: title.poster ?? null }
  : null);

const OLD_DAYS = 21;

/**
 * Kayıttaki değişiklikten akışa düşecek hareketi çıkarır; anlatmaya
 * değmeyen değişikliklerde null döner. before: yeni kayıtta null.
 */
export const activityFrom = (before, after, now = new Date()) => {
  const rating = after.userRating || null;
  const none = { rating, progress: null };
  if (after.status === 'completed' && before?.status !== 'completed') {
    // Yıllar önce izlenmiş yapımları arşive işlemek haber değildir.
    const ended = after.endDate ? new Date(`${after.endDate}T12:00:00`) : null;
    if (ended && (now - ended) / 86400000 > OLD_DAYS) return null;
    return { action: 'completed', ...none };
  }
  if (rating && before && rating !== before.userRating) return { action: 'rated', ...none };
  const from = before?.progress ?? 0;
  const to = after.progress ?? 0;
  if (after.status === 'watching' && to > from) return { action: 'progress', rating: null, progress: [from + 1, to] };
  if (after.status === 'watching' && before?.status !== 'watching') return { action: 'watching', rating: null, progress: null };
  if (after.status === 'planned' && !before) return { action: 'planned', rating: null, progress: null };
  return null;
};

/** Aynı yapım için art arda gelen iki hareketi birleştirir. */
export const mergeActivity = (previous, next) => {
  if (!previous) return next;
  if (previous.action === 'progress' && next.action === 'progress') {
    return { ...next, progress: [Math.min(previous.progress[0], next.progress[0]), next.progress[1]] };
  }
  if (previous.action === 'completed' && next.action === 'rated') return { ...next, action: 'completed' };
  return next;
};

/** "Dune: Part Two filmini bitirdi" cümlesinin yapımdan sonraki kısmı. */
export const actionPhrase = ({ action, progress, title }) => {
  const film = title?.type === 'movie';
  if (action === 'completed') return film ? 'filmini izledi' : 'dizisini bitirdi';
  if (action === 'watching') return film ? 'filmini izlemeye başladı' : 'dizisine başladı';
  if (action === 'planned') return 'yapımını izleme listesine ekledi';
  if (action === 'rated') return film ? 'filmine puan verdi' : 'dizisine puan verdi';
  if (action === 'progress' && progress) {
    const [from, to] = progress;
    return from === to ? `dizisinin ${to}. bölümünü izledi` : `dizisinin ${from}\u2060–\u2060${to}. bölümlerini izledi`;
  }
  return '';
};

/** Aynı kişinin art arda listesine eklediği yapımları tek satırda toplar. */
export const groupFeed = (posts) => posts.reduce((groups, post) => {
  const last = groups.at(-1);
  const joins = post.kind === 'activity' && post.action === 'planned'
    && last?.[0].action === 'planned' && last[0].uid === post.uid
    && !post.replyCount && !last[0].replyCount;
  if (joins) last.push(post);
  else groups.push([post]);
  return groups;
}, []);
