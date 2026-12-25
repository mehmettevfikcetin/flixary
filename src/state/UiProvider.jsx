import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/Dialog';
import { EntryDialog } from '../components/EntryDialog';
import { ListsDialog } from '../components/ListDialogs';
import { SearchPalette } from '../components/SearchPalette';
import { ShareDialog } from '../components/ShareDialog';
import { motionOffered, setMotion, shouldOfferMotion } from '../lib/motion';
import { showToast } from '../lib/toast';
import { UiContext, useAuth } from './contexts';

const isTyping = (target) => target.closest?.('input, textarea, select, [contenteditable]');

export const UiProvider = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(null);
  const close = useCallback(() => setOpen(null), []);

  const needUser = useCallback((show) => (...args) => {
    if (user) show(...args);
    else navigate('/login', { state: { from: location } });
  }, [user, navigate, location]);

  const value = useMemo(() => ({
    /** Yapımı listeye ekler ya da listedeki kaydı düzenler. */
    editEntry: needUser((title) => setOpen({ kind: 'entry', title })),
    editLists: needUser((title) => setOpen({ kind: 'lists', title })),
    /** Giriş yapılmışsa işi çalıştırır, yapılmamışsa giriş sayfasına götürür. */
    asUser: (run) => needUser(run)(),
    share: (title) => setOpen({ kind: 'share', title }),
    search: () => setOpen({ kind: 'search' }),
    /** { title, message, confirmLabel, onConfirm } */
    confirm: (options) => setOpen({ kind: 'confirm', ...options }),
  }), [needUser]);

  useEffect(() => {
    if (!shouldOfferMotion()) return undefined;
    const timer = setTimeout(() => {
      motionOffered();
      showToast('Cihazında animasyonlar kapalı, burada da azaltıldı.', 'info', { label: 'Aç', run: () => setMotion('on') });
    }, 4000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      const shortcut = (event.key === 'k' && (event.ctrlKey || event.metaKey))
        || (event.key === '/' && !isTyping(event.target));
      if (!shortcut || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      setOpen({ kind: 'search' });
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  return (
    <UiContext value={value}>
      {children}
      {open?.kind === 'entry' && user && <EntryDialog title={open.title} onClose={close} />}
      {open?.kind === 'lists' && user && <ListsDialog title={open.title} onClose={close} />}
      {open?.kind === 'share' && <ShareDialog title={open.title} onClose={close} />}
      {open?.kind === 'search' && <SearchPalette onClose={close} />}
      {open?.kind === 'confirm' && <ConfirmDialog {...open} onClose={close} />}
    </UiContext>
  );
};
