import { afterEach, describe, expect, it, vi } from 'vitest';
import handler from '../api/imdb';
import episodesHandler from '../api/imdb-episodes';
import { actionPhrase, activityFrom, groupFeed, mergeActivity, newPostId, slimTitle, titleKey } from '../src/lib/activity';
import { computeBadges } from '../src/lib/badges';
import { extremes, shapeSeasons, tierOf } from '../src/lib/episodeScores';
import { formatAgo } from '../src/lib/format';
import { safeImage, toImageLink } from '../src/lib/images';
import { sharedPlans } from '../src/lib/library';
import { readStyle, showcaseOf } from '../src/lib/profileStyle';
import { questionFor, questionOf, weeklyQuestion } from '../src/lib/questions';
import { storyYears, yearStory } from '../src/lib/yearStory';

const now = new Date(2026, 11, 25, 15);

describe('akış hareketleri', () => {
  it('yeni gönderinin kimliği eskisinden önce sıralanır', () => {
    const older = newPostId(1000000);
    const newer = newPostId(2000000);
    expect([older, newer].sort()[0]).toBe(newer);
    expect(newer).toMatch(/^[0-9]{13}_[A-Za-z0-9]{8,16}$/);
  });

  it('yalnızca anlatmaya değer değişiklikleri paylaşır', () => {
    const watching = { status: 'watching', progress: 2, userRating: 0 };
    expect(activityFrom(watching, { ...watching, progress: 5 }, now)).toMatchObject({ action: 'progress', progress: [3, 5] });
    expect(activityFrom(watching, { ...watching, status: 'completed', endDate: '2026-12-24', userRating: 9 }, now)).toMatchObject({ action: 'completed', rating: 9 });
    expect(activityFrom(watching, { ...watching, status: 'completed', endDate: '2019-03-01' }, now)).toBeNull();
    expect(activityFrom(watching, watching, now)).toBeNull();
    expect(activityFrom(watching, { ...watching, status: 'dropped' }, now)).toBeNull();
    expect(activityFrom(null, { status: 'planned' }, now)).toMatchObject({ action: 'planned' });
  });

  it('art arda bölümleri tek harekette toplar', () => {
    const merged = mergeActivity({ action: 'progress', progress: [3, 3] }, { action: 'progress', progress: [4, 6] });
    expect(merged.progress).toEqual([3, 6]);
    expect(mergeActivity({ action: 'completed' }, { action: 'rated', rating: 8 })).toEqual({ action: 'completed', rating: 8 });
  });

  it('cümleyi türe göre kurar', () => {
    expect(actionPhrase({ action: 'completed', title: { type: 'movie' } })).toBe('filmini izledi');
    expect(actionPhrase({ action: 'progress', progress: [4, 4], title: { type: 'tv' } })).toBe('dizisinin 4. bölümünü izledi');
  });

  it('aynı kişinin listeye eklediklerini gruplar', () => {
    const planned = (id, uid) => ({ id, uid, kind: 'activity', action: 'planned', replyCount: 0 });
    const groups = groupFeed([planned('a', 'x'), planned('b', 'x'), planned('c', 'y'), { id: 'd', uid: 'y', kind: 'post' }]);
    expect(groups.map((g) => g.length)).toEqual([2, 1, 1]);
  });

  it('künyeyi kısaltır', () => {
    expect(titleKey({ type: 'tv', id: 5 })).toBe('tv_5');
    expect(slimTitle({ id: '5', type: 'tv', title: 'X', overview: 'uzun' })).toEqual({ id: 5, type: 'tv', title: 'X', poster: null });
  });
});

describe('haftanın sorusu', () => {
  it('pazartesi değişir, hafta içinde aynı kalır', () => {
    const monday = weeklyQuestion(Date.UTC(2026, 11, 21, 1));
    expect(weeklyQuestion(Date.UTC(2026, 11, 27, 23))).toEqual(monday);
    expect(weeklyQuestion(Date.UTC(2026, 11, 28, 1)).topic).not.toBe(monday.topic);
  });
  it('eski gönderinin sorusunu bulur', () => {
    expect(questionFor('soru-12')).toEqual(questionOf(12));
    expect(questionFor('')).toBeNull();
    expect(questionFor('baska')).toBeNull();
  });
});

describe('görsel bağlantıları', () => {
  it('sayfa bağlantısını görsele çevirir', () => {
    expect(toImageLink('https://giphy.com/gifs/film-dans-3o7TKSjRrfIPjeiVyM')).toBe('https://i.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.webp');
    expect(toImageLink('https://imgur.com/abc1234')).toBe('https://i.imgur.com/abc1234.gif');
    expect(toImageLink('https://i.imgur.com/abc1234.gifv')).toBe('https://i.imgur.com/abc1234.gif');
  });
  it('bilinmeyen sunucuyu ve sahte adresi reddeder', () => {
    for (const url of [
      'https://example.com/a.gif', 'http://i.giphy.com/a.gif', 'javascript:alert(1)', 'https://i.giphy.com.example.com/a.gif',
      'https://kotu@i.giphy.com/a.gif', '', null, 42,
    ]) expect(safeImage(url)).toBeNull();
    expect(toImageLink('merhaba')).toBeNull();
  });
});

describe('profil', () => {
  it('bozuk görünüm kaydını güvenli değere çevirir', () => {
    expect(readStyle({ style: { hue: 'mavi', scene: '<b>', effect: 'yok', frame: 7, position: 900 } }))
      .toEqual({ hue: null, scene: 'image', effect: '', frame: '', position: 100 });
    expect(readStyle(null).hue).toBeNull();
    expect(readStyle({ style: { hue: -10 } }).hue).toBe(350);
  });
  it('vitrin seçilmemişse favorileri gösterir', () => {
    const entries = [
      { tmdbId: 1, mediaType: 'movie', title: 'A', poster: '/a.jpg', userRating: 10 },
      { tmdbId: 2, mediaType: 'tv', title: 'B', poster: '/b.jpg', userRating: 8, favorite: true },
      { tmdbId: 3, mediaType: 'tv', title: 'C', poster: '/c.jpg', userRating: 5 },
    ];
    expect(showcaseOf({}, entries).map((t) => t.id)).toEqual([2, 1]);
    expect(showcaseOf({ showcase: [{ id: 9 }] }, entries)).toEqual([{ id: 9 }]);
  });
  it('rozet kademesini ve sıradaki eşiği hesaplar', () => {
    const films = Array.from({ length: 12 }, (_, i) => ({ status: 'completed', mediaType: 'movie', releaseDate: '1960-01-01', tmdbId: i, genres: [18] }));
    const badges = Object.fromEntries(computeBadges(films).map((b) => [b.id, b]));
    expect(badges.films).toMatchObject({ value: 12, level: 1, next: 50, previous: 10 });
    expect(badges.classics.level).toBe(2);
    expect(badges.series).toMatchObject({ level: 0, next: 3 });
  });
});

describe('ortak seçim', () => {
  const plan = (tmdbId, status = 'planned') => ({ tmdbId, mediaType: 'movie', status });
  const pick = (...lists) => { const { shared, items } = sharedPlans(...lists); return [shared, items.map((e) => e.tmdbId)]; };
  it('iki listede de bekleyenleri verir', () => {
    expect(pick([plan(1), plan(2), plan(3, 'completed')], [plan(2), plan(3), plan(4)])).toEqual([true, [2]]);
  });
  it('ortak yoksa ikisinin de izlemediği planlara düşer', () => {
    expect(pick([plan(1), plan(3, 'completed')], [plan(3), plan(4)])).toEqual([false, [1, 4]]);
  });
});

describe('yıl hikâyesi', () => {
  const entry = (docId, endDate, more = {}) => ({
    docId, endDate, status: 'completed', mediaType: 'movie', title: docId, poster: '/x.jpg', runtime: 120, genres: [18], userRating: 8, releaseDate: '2020-01-01', ...more,
  });
  const entries = [
    entry('a', '2026-03-02'), entry('b', '2026-03-20'), entry('c', '2026-07-01', { releaseDate: '1975-01-01', userRating: 10 }),
    entry('d', '2025-01-01'), entry('e', ''), entry('f', '2026-08-01', { status: 'planned' }),
  ];
  it('yeterli kaydı olan yılları bulur', () => {
    expect(storyYears(entries)).toEqual([2026]);
    expect(storyYears(entries, 1)).toEqual([2026, 2025]);
  });
  it('sahnelerin verisini çıkarır', () => {
    const story = yearStory(entries, 2026);
    expect(story).toMatchObject({ count: 3, change: 2, busiest: 2, first: { docId: 'a' }, last: { docId: 'c' }, oldest: { docId: 'c' } });
    expect(story.months.reduce((n, m) => n + m, 0)).toBe(3);
    expect(story.persona.title).toBeTruthy();
    expect(story.average).toBeCloseTo(26 / 3);
  });
  it('boş yılda hata vermez', () => {
    expect(yearStory([], 2026)).toMatchObject({ count: 0, first: null, last: null, average: null });
  });
});

describe('zaman', () => {
  it('yakın zamanı kısa yazar', () => {
    const ago = (minutes) => formatAgo(new Date(now - minutes * 60000), now);
    expect([ago(0), ago(12), ago(200), ago(1500), ago(4000)]).toEqual(['az önce', '12 dk', '3 sa', 'dün', '2 gün']);
    expect(ago(60 * 24 * 60)).toMatch(/^26 Ekim$/);
    expect(formatAgo(null)).toBe('');
  });
});

describe('bölüm puanları', () => {
  it('ekranda görünen puana göre kademe verir', () => {
    expect([tierOf(9.6), tierOf(8.96), tierOf(8.94), tierOf(4.9), tierOf(null)]).toEqual(['awesome', 'awesome', 'great', 'awful', 'none']);
  });
  it('oyu olmayan bölümü ortalamaya katmaz, en iyi ve en zayıfı bulur', () => {
    const episode = (n, score, votes = 20) => ({ episode_number: n, vote_average: score, vote_count: votes });
    const seasons = shapeSeasons([
      { season_number: 1, episodes: [episode(1, 8), episode(2, 6), episode(3, 0, 0)] },
      { season_number: 2, episodes: [episode(1, 10, 1), episode(2, 9)] },
      { season_number: 3, episodes: [episode(1, 0, 0)] },
    ]);
    expect(seasons.map((s) => s.average)).toEqual([7, 9.5]);
    const { best, worst } = extremes(seasons);
    expect([best.score, worst.score]).toEqual([9, 6]);
  });
});

describe('IMDb işlevi', () => {
  const call = async (query, run = handler) => {
    const result = { headers: {} };
    const response = {
      setHeader: (k, v) => { result.headers[k.toLowerCase()] = v; return response; },
      status: (code) => { result.status = code; return response; },
      json: (body) => { result.body = body; result.status ??= 200; return response; },
    };
    await run({ method: 'GET', query }, response);
    return result;
  };
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it('geçersiz kimlikte dışarı istek yapmaz', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    vi.stubEnv('OMDB_API_KEY', 'x');
    expect((await call({ id: '../x' })).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('anahtar yokken boş döner', async () => {
    vi.stubEnv('OMDB_API_KEY', '');
    expect((await call({ id: 'tt0903747' })).body.rating).toBeNull();
  });
  it('puanı sayıya çevirir, anahtarı yanıta koymaz', async () => {
    vi.stubEnv('OMDB_API_KEY', 'gizli-anahtar');
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ Response: 'True', imdbRating: '9.5', imdbVotes: '2,345,678' }) })));
    const result = await call({ id: 'tt0903747' });
    expect(result.body).toMatchObject({ rating: 9.5, votes: 2345678 });
    expect(JSON.stringify(result)).not.toContain('gizli-anahtar');
  });

  const season = (n, total = 3) => ({
    Response: 'True', Season: String(n), totalSeasons: String(total),
    Episodes: [{ Title: 'Pilot', Released: '2008-01-20', Episode: '1', imdbRating: '9.0', imdbID: 'tt0959621' }, { Title: 'Yeni', Released: 'N/A', Episode: '2', imdbRating: 'N/A', imdbID: 'tt0959622' }],
  });
  const answer = (reply) => vi.fn(async (url) => ({ ok: true, json: async () => reply(Number(new URL(url).searchParams.get('Season'))) }));

  it('bütün sezonların bölüm puanlarını toplar, eksik sezonu atlar', async () => {
    vi.stubEnv('OMDB_API_KEY', 'gizli-anahtar');
    vi.stubGlobal('fetch', answer((n) => (n === 2 ? { Response: 'False', Error: 'Series or season not found!' } : season(n))));
    const { status, body, headers } = await call({ id: 'tt0903747' }, episodesHandler);
    expect(status).toBe(200);
    expect(body.seasons.map((s) => s.number)).toEqual([1, 3]);
    expect(body.seasons[0].episodes).toEqual([
      { id: 'tt0959621', number: 1, title: 'Pilot', date: '2008-01-20', rating: 9 },
      { id: 'tt0959622', number: 2, title: 'Yeni', date: null, rating: null },
    ]);
    expect(headers['cache-control']).toContain('s-maxage=604800');
    expect(JSON.stringify(body)).not.toContain('gizli-anahtar');
  });
  it('günlük sınır dolunca hatayı uzun süre saklamaz', async () => {
    vi.stubEnv('OMDB_API_KEY', 'x');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', answer(() => ({ Response: 'False', Error: 'Request limit reached!' })));
    const { status, headers } = await call({ id: 'tt0903747' }, episodesHandler);
    expect(status).toBe(502);
    expect(headers['cache-control']).toBe('public, s-maxage=60');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect((await call({ id: 'x' }, episodesHandler)).status).toBe(400);
  });
});
