import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

/** Sayfa bölümleri. Dar ekranda açık olan bölüm kendiliğinden görünür yere kayar. */
export const Tabs = ({ label, tabs }) => {
  const nav = useRef(null);
  const active = tabs.findIndex((t) => t.active);
  useEffect(() => {
    const element = nav.current;
    const tab = element.children[active];
    if (tab) element.scrollLeft = tab.offsetLeft - element.offsetLeft - (element.clientWidth - tab.offsetWidth) / 2;
  }, [active]);
  return (
    <nav className="tabs" aria-label={label} ref={nav}>
      {tabs.map((t) => (
        <Link key={t.to} to={t.to} aria-current={t.active ? 'page' : undefined} state={{ keepScroll: true }}>
          {t.label}{t.count !== undefined && <span className="count">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
};
