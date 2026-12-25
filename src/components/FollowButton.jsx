import { useState } from 'react';
import { showToast } from '../lib/toast';
import { useAuth, useLibrary } from '../state/contexts';
import { useFollowing } from '../state/useFollowing';

export const FollowButton = ({ uid, onChange, small = false }) => {
  const { user } = useAuth();
  const { ensureProfile } = useLibrary();
  const { ids, toggle } = useFollowing();
  const [busy, setBusy] = useState(false);
  if (!user || user.uid === uid || !ids) return null;
  const following = ids.has(uid);

  const press = async () => {
    setBusy(true);
    try {
      await ensureProfile();
      onChange?.(await toggle(uid) ? 1 : -1);
    } catch (e) {
      console.error('Takip hatası:', e);
      showToast('Takip durumu değiştirilemedi. Bağlantını kontrol edip tekrar dene.', 'error');
    }
    setBusy(false);
  };
  return (
    <button
      type="button"
      className={`button ${small ? 'button-small' : ''} ${following ? '' : 'button-primary'}`}
      onClick={press}
      disabled={busy}
    >
      {following ? 'Takibi bırak' : 'Takip et'}
    </button>
  );
};
