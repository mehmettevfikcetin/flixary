/** Her hafta herkese aynı soru sorulur; cevaplar akışta birikir. */
const QUESTIONS = [
  'Sonunu bildiğin hâlde tekrar tekrar izlediğin film hangisi?',
  'İlk bölümünde bırakıp sonra çok sevdiğin bir dizi var mı?',
  'Müziği filmin kendisinden daha akılda kalan yapım hangisi?',
  'Bir dizinin finalini değiştirebilsen hangisini seçerdin?',
  'Sinemada izlediğin için şanslı hissettiğin film hangisi?',
  'Herkesin sevdiği ama sana hiç geçmeyen yapım ne?',
  'Yağmurlu bir pazar için tek film öner.',
  'Kitabından daha iyi olduğunu düşündüğün uyarlama var mı?',
  'En iyi kötü karakter kim, neden?',
  'Seni en çok korkutan sahneyi anlat, adını söyleme; bakalım kim bilecek.',
  'Çocukken izleyip bugün hâlâ sevdiğin yapım hangisi?',
  'Bir dizinin tek bir bölümünü önerecek olsan hangisi olurdu?',
  'Hiç konuşmadan çok şey anlatan bir sahne geliyor mu aklına?',
  'Bu yıl izlediğin en büyük sürpriz neydi?',
  'Hangi filmin evreninde bir hafta geçirmek isterdin?',
  'Sekiz saatlik yolculukta ne izlersin?',
  'Türkçe yapımlardan yabancı bir arkadaşına ne önerirsin?',
  'İkinci sezonu birinciden iyi olan dizi hangisi?',
  'En sevdiğin açılış sahnesi hangi filmde?',
  'İptal edilmesine hâlâ üzüldüğün dizi ne?',
  'Bir filmi yalnızca görüntüleri için önerecek olsan?',
  'Güldürürken hüzünlendiren bir yapım söyle.',
  'Hangi oyuncuyu görünce konuya bakmadan izliyorsun?',
  'Tek mekânda geçen en iyi film hangisi?',
  'Zaman yolculuğunu en iyi işleyen yapım hangisi?',
  'Yarım bıraktığın için içten içe pişman olduğun dizi var mı?',
  'En iyi arkadaşlık hangi dizide?',
  'Jeneriğini hiç atlamadığın dizi hangisi?',
  'Bir gecede bitirdiğin son dizi neydi?',
  'Sence hak ettiği ilgiyi görmemiş film hangisi?',
  'Ters köşesi seni gerçekten şaşırtan yapım ne?',
  'Hangi filmi ilk kez izliyormuş gibi yeniden izlemek isterdin?',
  'Animasyon sevmeyen birine hangisini izletirdin?',
  'En çok alıntı yaptığın replik hangi filmden?',
  'Ailece izlenince tuhaf kaçan bir film hatırlıyor musun?',
  'Siyah beyaz bir film öner; ilk kez izleyecek biri için.',
  'Hangi dizinin şehrinde yaşamak isterdin?',
  'Süresi üç saati geçse de su gibi akan film hangisi?',
  'Bu ara herkese önerdiğin yapım ne?',
  'Belgesel sevmeyene sevdirecek belgesel hangisi?',
];

const DAY = 86400000;

export const questionOf = (week) => ({ topic: `soru-${week}`, text: QUESTIONS[week % QUESTIONS.length] });

/** 1 Ocak 1970 perşembeydi; hafta pazartesi başlasın diye üç gün eklenir. */
export const weeklyQuestion = (now = Date.now()) => questionOf(Math.floor((now / DAY + 3) / 7));

export const questionFor = (topic) => {
  const week = Number(/^soru-(\d+)$/.exec(topic ?? '')?.[1]);
  return Number.isFinite(week) ? questionOf(week) : null;
};
