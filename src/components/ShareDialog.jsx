import { useState } from 'react';
import { LuCheck, LuLink, LuSend, LuShare2 } from 'react-icons/lu';
import { recommend } from '../lib/community';
import { showToast } from '../lib/toast';
import { useAsync } from '../lib/useAsync';
import { fetchFollowList } from '../lib/users';
import { useAuth, useLibrary } from '../state/contexts';
import { Loading, Poster, UserRow } from './Basics';
import { Composer } from './Composer';
import { Dialog } from './Dialog';

const Recommend = ({ title }) => {
  const { user } = useAuth();
  const { ensureProfile } = useLibrary();
  const { data, error } = useAsync(() => fetchFollowList(user.uid, 'followers'), `followers:${user.uid}`);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState({});
  if (error) return <p className="hint">Takipçilerin yüklenemedi.</p>;
  if (!data) return <Loading />;
  if (!data.length) return <p className="hint">Yalnızca seni takip edenlere öneri gönderebilirsin. Henüz takipçin yok.</p>;

  const send = async (person) => {
    setSent((all) => ({ ...all, [person.id]: true }));
    try {
      await ensureProfile();
      await recommend(user.uid, person.id, title, note);
      showToast(`${person.displayName} kişisine önerdin.`);
    } catch (e) {
      // Aynı yapım aynı kişiye ikinci kez önerilemez.
      if (e.code === 'permission-denied') showToast('Bu yapımı ona daha önce önermişsin.', 'info');
      else {
        setSent((all) => ({ ...all, [person.id]: false }));
        showToast('Öneri gönderilemedi. Bağlantını kontrol edip tekrar dene.', 'error');
      }
    }
  };
  return (
    <>
      <label className="field"><span>Not ekle (isteğe bağlı)</span><input value={note} maxLength="200" onChange={(e) => setNote(e.target.value)} /></label>
      <div className="share-people">
        {data.map((person) => (
          <UserRow key={person.id} user={person}>
            <button type="button" className="button button-small" disabled={sent[person.id]} onClick={() => send(person)}>
              {sent[person.id] ? <><LuCheck /> Önerildi</> : <><LuSend /> Öner</>}
            </button>
          </UserRow>
        ))}
      </div>
    </>
  );
};

export const ShareDialog = ({ title, onClose }) => {
  const { user } = useAuth();
  const url = `${location.origin}/${title.type}/${title.id}`;
  const copy = async () => {
    await navigator.clipboard.writeText(url);
    showToast('Bağlantı kopyalandı.');
    onClose();
  };
  return (
    <Dialog title="Paylaş" onClose={onClose} className="share-dialog">
      <div className="share-title">
        <Poster path={title.poster} title="" size="w185" eager />
        <div>
          <strong>{title.title}</strong>
          <div className="actions">
            <button type="button" className="button button-small" onClick={copy}><LuLink /> Bağlantıyı kopyala</button>
            {navigator.share && (
              <button type="button" className="button button-small" onClick={() => navigator.share({ title: title.title, url }).catch(() => {})}><LuShare2 /> Başka uygulamada</button>
            )}
          </div>
        </div>
      </div>
      <h3>Akışta paylaş</h3>
      <Composer title={title} placeholder={`${title.title} hakkında yaz`} onPosted={onClose} />
      {user && <><h3>Takipçilerine öner</h3><Recommend title={title} /></>}
    </Dialog>
  );
};
