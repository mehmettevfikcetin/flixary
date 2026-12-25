import { useEffect, useRef, useState } from 'react';
import { LuEllipsis } from 'react-icons/lu';

/** items: [{ label, icon, run, danger }] */
export const Menu = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => { if (!box.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === 'Escape') setOpen(false); };
    addEventListener('pointerdown', outside);
    addEventListener('keydown', escape);
    return () => { removeEventListener('pointerdown', outside); removeEventListener('keydown', escape); };
  }, [open]);
  return (
    <div className="menu" ref={box}>
      <button type="button" className="icon-button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}><LuEllipsis /></button>
      {open && (
        <div className="menu-items">
          {items.filter(Boolean).map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.label} type="button" className={item.danger ? 'danger' : ''} onClick={() => { setOpen(false); item.run(); }}>
                <Icon aria-hidden="true" /> {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
