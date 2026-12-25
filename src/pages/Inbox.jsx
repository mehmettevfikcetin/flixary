import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuTrash2 } from 'react-icons/lu';
import { Avatar, LoadError, Loading, Notice, Poster } from '../components/Basics';
import { PersonName } from '../components/Post';
import { clearInbox, fetchInbox, markRead } from '../lib/community';
import { formatAgo, toDate } from '../lib/format';
import { profilePath, usePerson } from '../lib/people';
import { showToast } from '../lib/toast';
import { useAsync } from '../lib/useAsync';
import { usePageTitle } from '../lib/usePage';
import { useAuth } from '../state/contexts';

const LINES = {
  like: 'gönderini beğendi',
  reply: 'gönderine yanıt verdi',
  follow: 'seni takip etmeye başladı',
  recommend: 'sana bir yapım önerdi',
};

const Item = ({ item }) => {
  const person = usePerson(item.from);
  const to = item.type === 'follow' ? profilePath(person)
    : item.type === 'recommend' ? `/${item.title.type}/${item.title.id}` : `/post/${item.postId}`;
  return (
    <li className={item.read ? '' : 'unread'}>
      <Avatar user={person} size={44} />
      <div>
        <p><PersonName person={person} /> <Link className="inbox-link" to={to}>{LINES[item.type]}</Link> <span className="when">{formatAgo(toDate(item.createdAt))}</span></p>
        {item.title && item.type === 'recommend' && <strong>{item.title.title}</strong>}
        {item.text && <p className="inbox-text">{item.text}</p>}
      </div>
      {item.title && <Link to={`/${item.title.type}/${item.title.id}`} aria-label={item.title.title}><Poster path={item.title.poster} title="" size="w92" /></Link>}
    </li>
  );
};

const Inbox = () => {
  usePageTitle('Bildirimler');
  const { user } = useAuth();
  const { data, error, retry } = useAsync(() => fetchInbox(user.uid), `inbox:${user.uid}`);
  const [cleared, setCleared] = useState(false);
  useEffect(() => {
    const unread = data?.filter((i) => !i.read).map((i) => i.id) ?? [];
    markRead(user.uid, unread).catch((e) => console.error('Bildirimler okundu işaretlenemedi:', e));
  }, [data, user.uid]);
  if (error) return <LoadError what="Bildirimler" onRetry={retry} />;
  if (!data) return <Loading />;
  const items = cleared ? [] : data;
  const clear = async () => {
    try {
      await clearInbox(user.uid, data.map((i) => i.id));
      setCleared(true);
    } catch (e) {
      console.error('Bildirimler silinemedi:', e);
      showToast('Silinemedi. Bağlantını kontrol edip tekrar dene.', 'error');
    }
  };
  return (
    <div className="page inbox">
      <header className="section-head">
        <h1>Bildirimler</h1>
        {items.length > 0 && <button type="button" className="button button-small" onClick={clear}><LuTrash2 /> Temizle</button>}
      </header>
      {items.length === 0
        ? <Notice title="Yeni bir şey yok" action={<Link className="button" to="/users">Topluluğa göz at</Link>}>Beğeniler, yanıtlar, yeni takipçiler ve öneriler burada birikir.</Notice>
        : <ul className="inbox-list">{items.map((i) => <Item key={i.id} item={i} />)}</ul>}
    </div>
  );
};

export default Inbox;
