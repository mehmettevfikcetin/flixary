const KEY = 'flixary-motion';
const HINT = 'flixary-motion-hint';

export const MOTIONS = [
  { value: 'system', label: 'Cihazla aynı', hint: 'Cihazında animasyonlar kapalıysa burada da kapalı olur.' },
  { value: 'on', label: 'Açık', hint: 'Cihazının ayarı ne olursa olsun animasyonlar çalışır.' },
  { value: 'off', label: 'Kapalı', hint: 'Geçişler ve hareketli arka planlar durur.' },
];

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* özel pencerede kaydedilemeyebilir */ } };

export const getMotion = () => read(KEY) ?? 'system';

/** Süsleme amaçlı hareketler çalışsın mı? */
export const motionOn = () => document.documentElement.dataset.motion === 'on';

/** Kullanıcının kendi başlattığı hareketler; yalnızca açıkça kapatılırsa durur. */
export const motionAllowed = () => getMotion() !== 'off';

export const applyMotion = (motion = getMotion()) => {
  // calm: süslemeler durur, kullanıcının başlattığı hareketler (.essential) çalışır.
  document.documentElement.dataset.motion = motion === 'system' ? (reduced.matches ? 'calm' : 'on') : motion;
};

export const setMotion = (motion) => {
  write(KEY, motion);
  applyMotion(motion);
  dispatchEvent(new Event('motionchange'));
};

/** Cihazında animasyonları kapatmış kişiye bir kez sorulur. */
export const shouldOfferMotion = () => getMotion() === 'system' && reduced.matches && !read(HINT);
export const motionOffered = () => write(HINT, '1');

reduced.addEventListener('change', () => { applyMotion(); dispatchEvent(new Event('motionchange')); });
