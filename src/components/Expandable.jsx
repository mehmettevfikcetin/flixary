import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LuChevronDown } from 'react-icons/lu';
import { motionAllowed } from '../lib/motion';

/** Uzun metnin birkaç satırını gösterir; dokununca yumuşakça açılır. */
export const Expandable = ({ text, lines = 3, lang }) => {
  const box = useRef(null);
  const before = useRef(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);

  useEffect(() => {
    if (open) return undefined;
    const el = box.current;
    const observer = new ResizeObserver(() => setLong(el.scrollHeight > el.clientHeight + 4));
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, text]);

  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (from === null || !motionAllowed()) return;
    const el = box.current;
    el.animate([{ height: `${from}px` }, { height: `${el.clientHeight}px` }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, [open]);

  const toggle = () => {
    before.current = box.current.clientHeight;
    setOpen(!open);
  };

  return (
    <div className={`expandable ${open ? 'open' : ''} ${long ? 'long' : ''}`}>
      <p
        ref={box}
        className="overview"
        lang={lang}
        style={{ '--lines': lines }}
        onClick={() => { if (long && !getSelection()?.toString()) toggle(); }}
      >
        {text}
      </p>
      {long && (
        <button type="button" className="text-button" aria-expanded={open} onClick={toggle}>
          {open ? 'Kısalt' : 'Devamını oku'} <LuChevronDown aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
