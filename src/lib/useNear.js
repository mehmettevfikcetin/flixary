import { useEffect, useRef, useState } from 'react';

/** Bölüm ekrana yaklaşınca true olur ve öyle kalır; veri ancak o zaman istenir. */
export const useNear = (margin = '500px') => {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return undefined;
    const observer = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: margin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near, margin]);
  return [ref, near];
};
