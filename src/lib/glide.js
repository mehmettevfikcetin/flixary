import { motionAllowed } from './motion';

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2);

/**
 * Sayfayı yumuşakça kaydırır. Tarayıcının kendi yumuşak kaydırması, cihazda
 * animasyonlar kapalıyken çalışmadığı için elle yapılır. Kullanıcı tekerleğe
 * ya da ekrana dokunursa bırakır.
 */
export const glideTo = (top, duration = 750) => {
  const start = window.scrollY;
  const limit = document.documentElement.scrollHeight - innerHeight;
  const target = Math.max(0, Math.min(top, limit));
  if (!motionAllowed() || Math.abs(target - start) < 4) {
    window.scrollTo(0, target);
    return;
  }
  let stopped = false;
  const stop = () => { stopped = true; };
  const events = ['wheel', 'touchstart', 'keydown'];
  const detach = () => events.forEach((name) => removeEventListener(name, stop));
  events.forEach((name) => addEventListener(name, stop, { passive: true, once: true }));
  const began = performance.now();
  const step = (now) => {
    if (stopped) { detach(); return; }
    const t = Math.min(1, (now - began) / duration);
    window.scrollTo(0, start + (target - start) * ease(t));
    if (t < 1) requestAnimationFrame(step);
    else detach();
  };
  requestAnimationFrame(step);
};

/** Öğeyi, üst menünün altında verilen boşlukla görünür yapar. */
export const glideToElement = (element, gap = 16, duration) => {
  if (!element) return;
  const bar = document.querySelector('.topbar')?.offsetHeight ?? 0;
  glideTo(element.getBoundingClientRect().top + window.scrollY - bar - gap, duration);
};
