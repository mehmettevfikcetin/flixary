import { genreName } from './genres';
import { episodesWatched } from './stats';
import { yearSummary } from './yearCard';

const PERSONAS = {
  Dram: ['Duygu dalgıcı', 'Hafif bir akşam ararken bile derine iniyorsun.'],
  Komedi: ['Kahkaha koleksiyoncusu', 'Zor günlerin çaresini çoktan bulmuşsun.'],
  Korku: ['Işığı açık uyuyan', 'Koridordaki sese bakmaya giden kişi sensin.'],
  Gerilim: ['Koltuk kenarı sakini', 'Arkana yaslandığın görülmemiş.'],
  Suç: ['Masa başı dedektifi', 'Katili herkesten on dakika önce biliyorsun.'],
  Gizem: ['İpucu toplayıcısı', 'Hiçbir ayrıntı gözünden kaçmıyor.'],
  Aksiyon: ['Patlama uzmanı', 'Yavaş sahne senin için yalnızca nefes molası.'],
  'Aksiyon ve macera': ['Patlama uzmanı', 'Yavaş sahne senin için yalnızca nefes molası.'],
  Macera: ['Harita dışı gezgin', 'En iyi yol hiç gidilmemiş olandır.'],
  'Bilim kurgu': ['Yıldız haritacısı', 'Bugün sana biraz dar geliyor.'],
  'Bilim kurgu ve fantastik': ['Başka evrenler vatandaşı', 'Pasaportunda dünyadan damga az.'],
  Fantastik: ['Başka evrenler vatandaşı', 'Pasaportunda dünyadan damga az.'],
  Animasyon: ['Çizgilerin içinde yaşayan', 'Bazı duygular ancak çizilerek anlatılır.'],
  Romantik: ['İflah olmaz romantik', 'Yağmurda koşan biri varsa sen oradasın.'],
  Belgesel: ['Meraklı masa arkadaşı', 'Sohbetler seninle "biliyor musun" diye başlıyor.'],
  Aile: ['Salonun gönüllü programcısı', 'Herkesin seveceği filmi bulmak bir yetenek.'],
  Tarih: ['Zaman yolcusu', 'Geçmiş, senin için bitmiş bir şey değil.'],
  Savaş: ['Cephe gerisi gözlemcisi', 'Büyük hikâyelerdeki küçük insanlara bakıyorsun.'],
};

const DAYS = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'];
const top = (counts) => [...counts].sort((a, b) => b[1] - a[1]);
const tally = (values) => values.reduce((map, v) => map.set(v, (map.get(v) ?? 0) + 1), new Map());

/** Özet çıkarılabilecek yıllar, yeniden eskiye. */
export const storyYears = (entries, minimum = 3) => {
  const counts = tally(entries.filter((e) => e.status === 'completed' && e.endDate).map((e) => Number(e.endDate.slice(0, 4))));
  return [...counts].filter(([, n]) => n >= minimum).map(([year]) => year).sort((a, b) => b - a);
};

export const yearStory = (entries, year) => {
  const summary = yearSummary(entries, year);
  const finished = entries
    .filter((e) => e.status === 'completed' && e.endDate?.startsWith(String(year)))
    .sort((a, b) => a.endDate.localeCompare(b.endDate));

  const months = Array.from({ length: 12 }, () => 0);
  for (const e of finished) months[Number(e.endDate.slice(5, 7)) - 1] += 1;
  const busiest = months.indexOf(Math.max(...months));

  const genres = top(tally(finished.flatMap((e) => (e.genres ?? []).map(genreName).filter(Boolean))))
    .slice(0, 3).map(([name, count]) => ({ name, count }));

  const weekday = top(tally(finished.map((e) => new Date(`${e.endDate}T12:00:00`).getDay())))[0];
  const rated = finished.filter((e) => e.userRating > 0);
  const oldest = finished.filter((e) => e.releaseDate).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate))[0];
  const longest = finished.filter((e) => e.mediaType === 'tv').sort((a, b) => episodesWatched(b) - episodesWatched(a))[0];
  const [title, line] = PERSONAS[genres[0]?.name] ?? ['Her telden seyirci', 'Tek bir türe sığmıyorsun.'];

  return {
    ...summary,
    finished,
    change: yearSummary(entries, year - 1).count ? summary.count - yearSummary(entries, year - 1).count : null,
    months,
    busiest,
    genres,
    weekday: weekday && weekday[1] >= 2 ? DAYS[weekday[0]] : null,
    average: rated.length >= 3 ? rated.reduce((n, e) => n + e.userRating, 0) / rated.length : null,
    oldest: oldest && Number(oldest.releaseDate.slice(0, 4)) <= year - 15 ? oldest : null,
    longest: longest && episodesWatched(longest) >= 10 ? { entry: longest, episodes: episodesWatched(longest) } : null,
    first: finished[0] ?? null,
    last: finished.at(-1) ?? null,
    persona: { title, line },
  };
};
