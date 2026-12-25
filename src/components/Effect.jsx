import { useEffect, useRef } from 'react';
import { motionOn } from '../lib/motion';

const random = (max, min = 0) => min + Math.random() * (max - min);
const TAU = Math.PI * 2;

/** Patlamış mısır bir kez çizilir, sonra yalnızca kopyalanır. */
const popcornSprite = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const c = canvas.getContext('2d');
  const puff = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  puff(25, 27, 13, '#d9a441');
  puff(16, 20, 11, '#fff3d0');
  puff(31, 17, 12, '#fffaf0');
  puff(35, 30, 10, '#fbe6b2');
  puff(20, 33, 11, '#fff6dd');
  puff(26, 25, 5, '#e9bd62');
  return canvas;
};
let popcorn = null;

/** Her efekt: tane sayısı, tanenin doğuşu, her karede hareketi ve çizimi. */
const KINDS = {
  snow: {
    per: 6500,
    make: (w, h) => ({ x: random(w), y: random(h), r: random(3.4, 1), v: random(46, 18), s: random(TAU), a: random(0.95, 0.35) }),
    move: (p, dt, t, w, h) => { p.y += p.v * dt; p.x += Math.sin(t + p.s) * 14 * dt; if (p.y > h + 4) { p.y = -4; p.x = random(w); } },
    draw: (c, p) => { c.globalAlpha = p.a; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); },
  },
  rain: {
    per: 5200,
    make: (w, h) => ({ x: random(w * 1.15), y: random(h), l: random(26, 12), v: random(900, 560), a: random(0.5, 0.16) }),
    move: (p, dt, t, w, h) => { p.y += p.v * dt; p.x -= p.v * 0.17 * dt; if (p.y > h + 20) { p.y = -30; p.x = random(w * 1.15); } },
    draw: (c, p) => { c.globalAlpha = p.a; c.strokeStyle = '#dcecff'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + p.l * 0.17, p.y - p.l); c.stroke(); },
  },
  embers: {
    per: 9500,
    make: (w, h) => ({ x: random(w), y: random(h), r: random(2.6, 0.8), v: random(74, 24), s: random(TAU), life: random(1) }),
    move: (p, dt, t, w, h) => { p.y -= p.v * dt; p.x += Math.sin(t * 1.4 + p.s) * 22 * dt; if (p.y < -6) { p.y = h + 6; p.x = random(w); } },
    draw: (c, p, t, w, h) => {
      c.globalAlpha = Math.max(0, (p.y / h) * (0.6 + 0.4 * Math.sin(t * 5 + p.s)));
      c.fillStyle = '#ff8a3c';
      c.beginPath(); c.arc(p.x, p.y, p.r * 2.6, 0, TAU); c.globalAlpha *= 0.28; c.fill();
      c.globalAlpha = Math.min(1, c.globalAlpha * 3.6); c.fillStyle = '#ffd9a0'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill();
    },
  },
  stars: {
    per: 5200,
    make: (w, h) => ({ x: random(w), y: random(h * 0.94), r: random(1.7, 0.5), s: random(TAU), f: random(2.4, 0.6) }),
    move: () => {},
    draw: (c, p, t) => { c.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * p.f + p.s)); c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); },
    over: (c, t, w, h) => {
      // Ara sıra kayan bir yıldız
      const phase = (t % 6.5) / 0.9;
      if (phase > 1) return;
      const seed = Math.floor(t / 6.5) * 137.5;
      const x = (seed % (w * 0.6)) + w * 0.3 - phase * w * 0.26;
      const y = (seed % (h * 0.3)) + phase * h * 0.5;
      c.globalAlpha = Math.sin(phase * Math.PI);
      const line = c.createLinearGradient(x, y, x + 90, y - 54);
      line.addColorStop(0, '#fff'); line.addColorStop(1, 'rgb(255 255 255 / 0)');
      c.strokeStyle = line; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 90, y - 54); c.stroke();
    },
  },
  popcorn: {
    per: 17000,
    make: (w, h) => ({ x: random(w), y: random(h), r: random(25, 13), v: random(105, 55), turn: random(TAU), spin: random(2.2, -2.2) }),
    move: (p, dt, t, w, h) => { p.y += p.v * dt; p.turn += p.spin * dt; if (p.y > h + 30) { p.y = -30; p.x = random(w); } },
    draw: (c, p) => {
      popcorn ??= popcornSprite();
      c.globalAlpha = 0.95;
      c.save(); c.translate(p.x, p.y); c.rotate(p.turn); c.drawImage(popcorn, -p.r / 2, -p.r / 2, p.r, p.r); c.restore();
    },
  },
  projector: {
    per: 8500,
    make: (w, h) => ({ x: random(w), y: random(h), r: random(1.8, 0.5), v: random(12, 3), s: random(TAU) }),
    move: (p, dt, t, w, h) => { p.x += Math.cos(t * 0.3 + p.s) * p.v * dt; p.y += Math.sin(t * 0.4 + p.s) * p.v * dt; if (p.y < 0) p.y = h; if (p.y > h) p.y = 0; },
    under: (c, t, w, h) => {
      const flicker = 0.27 + 0.03 * Math.sin(t * 21) + 0.02 * Math.sin(t * 47);
      const beam = c.createLinearGradient(w, 0, w * 0.1, h);
      beam.addColorStop(0, `rgb(255 247 222 / ${flicker * 2})`);
      beam.addColorStop(0.55, `rgb(255 244 214 / ${flicker * 0.6})`);
      beam.addColorStop(1, 'rgb(255 244 214 / 0)');
      c.fillStyle = beam;
      for (let i = 0; i < 7; i += 1) {
        const s = i * 0.035;
        c.globalAlpha = 0.2;
        c.beginPath(); c.moveTo(w + 4, -h * 0.02); c.lineTo(-w * 0.1, h * (0.02 + s * 2)); c.lineTo(w * (0.36 - s), h * 1.4); c.lineTo(w + 4, h * 0.05); c.fill();
      }
    },
    draw: (c, p, t) => { c.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t + p.s)); c.fillStyle = '#fff6da'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); },
  },
  film: {
    per: 90000,
    make: (w, h) => ({ x: random(w), y: random(h), r: random(3, 1), s: random(TAU) }),
    // Gerçek film gibi saniyede birkaç kez yer değiştirir.
    move: (p, dt, t, w, h) => { if (Math.random() < 0.16) { p.x = random(w); p.y = random(h); } },
    under: (c, t, w, h) => {
      c.globalAlpha = 0.05 + 0.05 * Math.abs(Math.sin(t * 13) * Math.sin(t * 7));
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 3; i += 1) {
        const step = Math.floor(t * 9) + i * 71;
        c.globalAlpha = 0.16;
        c.fillRect((Math.abs(Math.sin(step * 12.9898) * 43758.5453) % 1) * w, 0, 1.2, h);
      }
    },
    draw: (c, p) => { c.globalAlpha = 0.6; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); },
  },
};

/** Kapağın üstüne çizilen hareketli efekt. Ekranda değilken durur. */
export const Effect = ({ kind }) => {
  const ref = useRef(null);
  useEffect(() => {
    const effect = KINDS[kind];
    const canvas = ref.current;
    if (!effect || !canvas) return undefined;
    const context = canvas.getContext('2d');
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    let [width, height, parts, frame, last, visible] = [0, 0, [], 0, 0, true];

    const paint = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      const t = now / 1000;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      effect.under?.(context, t, width, height);
      for (const p of parts) { effect.move(p, dt, t, width, height); effect.draw(context, p, t, width, height); }
      effect.over?.(context, t, width, height);
    };
    const loop = (now) => { paint(now); frame = requestAnimationFrame(loop); };
    const run = () => {
      cancelAnimationFrame(frame);
      if (!visible) return;
      if (motionOn()) frame = requestAnimationFrame(loop);
      else paint(1000);
    };
    const resize = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width;
      height = entry.contentRect.height;
      canvas.width = width * scale;
      canvas.height = height * scale;
      const count = Math.max(6, Math.min(160, Math.round((width * height) / effect.per)));
      parts = Array.from({ length: count }, () => effect.make(width, height));
      run();
    });
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); });
    resize.observe(canvas);
    seen.observe(canvas);
    addEventListener('motionchange', run);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      removeEventListener('motionchange', run);
    };
  }, [kind]);
  return KINDS[kind] ? <canvas ref={ref} className="effect" aria-hidden="true" /> : null;
};
