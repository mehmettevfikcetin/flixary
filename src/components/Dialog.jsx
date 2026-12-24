import { useEffect, useRef } from 'react';
import { LuX } from 'react-icons/lu';

/** Masaüstünde ortada, telefonda alttan açılan pencere. */
export const Dialog = ({ title, onClose, children, footer, size = 'medium', className = '' }) => {
  const ref = useRef(null);
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog dialog-${size} ${className}`}
      aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onPointerDown={(event) => { pressedOutside.current = event.target === ref.current; }}
      onClick={(event) => {
        if (event.target === ref.current && pressedOutside.current) onClose();
      }}
    >
      <div className="dialog-body">
        <header className="dialog-head">
          <h2>{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Kapat"><LuX /></button>
        </header>
        <div className="dialog-content">{children}</div>
        {footer && <footer className="dialog-foot">{footer}</footer>}
      </div>
    </dialog>
  );
};

export const ConfirmDialog = ({ title, message, confirmLabel, onConfirm, onClose }) => (
  <Dialog
    title={title}
    size="small"
    onClose={onClose}
    footer={(
      <>
        <button type="button" className="button button-quiet" onClick={onClose}>Vazgeç</button>
        <button type="button" className="button button-danger" onClick={() => { onClose(); onConfirm(); }}>
          {confirmLabel}
        </button>
      </>
    )}
  >
    <p>{message}</p>
  </Dialog>
);
