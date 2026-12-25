import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { LuDices, LuPalette, LuSettings, LuShare2 } from 'react-icons/lu';
import { Archive } from '../components/Archive';
import { Composer } from '../components/Composer';
import { LoadError, Loading, Notice, UserRow } from '../components/Basics';
import { Dialog } from '../components/Dialog';
import { Feed } from '../components/Feed';
import { FollowButton } from '../components/FollowButton';
import { ListCards } from '../components/ListCards';
import { ProfileHeader } from '../components/ProfileHeader';
import { ProfileNotes } from '../components/ProfileNotes';
import { Stats } from '../components/Stats';
import { compareTaste } from '../lib/stats';
import { showToast } from '../lib/toast';
import { useAsync } from '../lib/useAsync';
import { share, usePageTitle } from '../lib/usePage';
import {
  countFollows, fetchEntriesOf, fetchFollowList, fetchListsOf, fetchProfile, findByUsername,
} from '../lib/users';
import { useAuth, useLibrary } from '../state/contexts';

const FollowDialog = ({ uid, side, onClose }) => {
  const { data, error, retry } = useAsync(() => fetchFollowList(uid, side), `${side}:${uid}`);
  return (
    <Dialog title={side === 'followers' ? 'Takipçiler' : 'Takip edilenler'} size="small" onClose={onClose}>
      {error && <LoadError what="Liste" onRetry={retry} />}
      {!data && !error && <Loading />}
      {data?.length === 0 && <p>Burada henüz kimse yok.</p>}
      {data?.map((u) => <UserRow key={u.id} user={u} onClick={onClose} />)}
    </Dialog>
  );
};

const Header = ({ profile, entries, own, taste }) => {
  const { user } = useAuth();
  const { data, retry } = useAsync(() => countFollows(profile.id), `counts:${profile.id}`);
  const [delta, setDelta] = useState(0);
  const [open, setOpen] = useState(null);
  const path = profile.username ? `/u/${profile.username}` : `/user/${profile.id}`;

  return (
    <>
      <ProfileHeader
        profile={profile}
        entries={entries}
        own={own}
        counts={data && (
          <>
            <button type="button" className="text-button" onClick={() => setOpen('followers')}><strong>{data.followers + delta}</strong> takipçi</button>
            <button type="button" className="text-button" onClick={() => setOpen('following')}><strong>{data.following}</strong> takip</button>
          </>
        )}
        taste={taste?.shared > 0 && (
          <p className="taste">
            {taste.match !== null
              ? <><strong>%{taste.match}</strong> zevk uyumu, {taste.shared} ortak yapım</>
              : `${taste.shared} ortak yapımınız var`}
          </p>
        )}
        actions={(
          <>
            {own && <Link className="button button-primary" to="/customize"><LuPalette /> Özelleştir</Link>}
            {own && <Link className="button" to="/settings"><LuSettings /> Ayarlar</Link>}
            {!own && user && <FollowButton key={profile.id} uid={profile.id} onChange={(n) => setDelta((d) => d + n)} />}
            {!own && user && entries?.length > 0 && <Link className="button" to={`/pick?with=${profile.id}`}><LuDices /> Birlikte ne izlesek?</Link>}
            <button
              type="button"
              className="button"
              onClick={() => share({ title: profile.displayName, url: `${location.origin}${path}` }, () => showToast('Profil bağlantısı kopyalandı.'))}
            >
              <LuShare2 /> Paylaş
            </button>
          </>
        )}
      />
      {open && <FollowDialog uid={profile.id} side={open} onClose={() => { setOpen(null); retry(); setDelta(0); }} />}
    </>
  );
};

const View = ({ tab, uid, entries, lists, own, name }) => {
  if (tab === 'posts') {
    return (
      <div className="profile-feed">
        {own && <Composer />}
        <Feed feedKey={`user:${uid}`} source={{ uid }} empty={<Notice title={own ? 'Henüz bir şey paylaşmadın' : 'Henüz bir şey paylaşmadı'} />} />
      </div>
    );
  }
  if (tab === 'notes') return <ProfileNotes uid={uid} entries={entries} own={own} />;
  if (tab === 'lists') return <ListCards lists={lists} own={own} />;
  if (tab === 'stats') return <Stats entries={entries} own={own} name={name} />;
  return <Archive entries={entries} own={own} />;
};

const Tabs = ({ tabs }) => (
  <nav className="tabs" aria-label="Profil bölümleri">
    {tabs.map((t) => (
      <Link key={t.to} to={t.to} aria-current={t.active ? 'page' : undefined} state={{ keepScroll: true }}>
        {t.label}{t.count !== undefined && <span className="count">{t.count}</span>}
      </Link>
    ))}
  </nav>
);

/** Giriş yapan kullanıcının canlı verisi: /profile, /lists, /stats */
export const MyProfile = ({ tab = 'archive' }) => {
  const { user } = useAuth();
  const { entries, lists, ready, failed, profile: saved } = useLibrary();
  usePageTitle({ archive: 'Arşivim', posts: 'Akışım', notes: 'Notlarım', lists: 'Listelerim', stats: 'İstatistiklerim' }[tab]);
  if (!saved || !ready) return <Loading />;
  const profile = { displayName: user.displayName, photoURL: user.photoURL, ...saved, id: user.uid };

  return (
    <>
      <Header profile={profile} entries={entries} own />
      <div className="page profile-page">
        <Tabs
          tabs={[
            { to: '/profile', label: 'Arşiv', count: entries.length, active: tab === 'archive' },
            { to: '/lists', label: 'Listeler', count: lists.length, active: tab === 'lists' },
            { to: '/my-posts', label: 'Akış', active: tab === 'posts' },
            { to: '/notes', label: 'Notlar', active: tab === 'notes' },
            { to: '/stats', label: 'İstatistikler', active: tab === 'stats' },
          ]}
        />
        {failed
          ? <LoadError what="Arşivin" onRetry={() => location.reload()} />
          : <View tab={tab} uid={user.uid} entries={entries} lists={lists} own name={profile.displayName || 'Ben'} />}
      </div>
    </>
  );
};

/** Bir kullanıcının herkese açık sayfası: /u/:username, /user/:userId */
export const UserProfile = () => {
  const { username, userId } = useParams();
  const [params] = useSearchParams();
  const { user, ready } = useAuth();
  const library = useLibrary();
  const tab = params.get('tab') ?? 'archive';
  const viewer = user?.uid ?? 'guest';
  const { data, loading, error, retry } = useAsync(async () => {
    const profile = username ? await findByUsername(username) : await fetchProfile(userId);
    // Profil kartı oluşturmamış kullanıcıların arşivi yine de açılabilir.
    const id = profile?.id ?? userId;
    if (!id) return { profile: null };
    try {
      const [entries, lists] = await Promise.all([fetchEntriesOf(id), fetchListsOf(id)]);
      if (!profile && !entries.length && !lists.length) return { profile: null };
      return { profile: profile ?? { id, displayName: 'Kullanıcı' }, entries, lists };
    } catch (e) {
      if (e.code === 'permission-denied') return { profile: profile ?? { id, displayName: 'Kullanıcı' }, hidden: true };
      throw e;
    }
  }, ready ? `user:${username ?? userId}:${viewer}` : null);
  usePageTitle(data?.profile?.displayName);

  if (error) return <LoadError what="Profil" onRetry={retry} />;
  if (loading || !data) return <Loading />;
  if (!data.profile) {
    return (
      <Notice title="Kullanıcı bulunamadı" action={<Link className="button" to="/users">Kullanıcı ara</Link>}>
        Kullanıcı adı değişmiş olabilir.
      </Notice>
    );
  }

  const { profile, hidden } = data;
  const own = profile.id === user?.uid;
  const entries = own && library.ready ? library.entries : data.entries;
  const lists = own && library.ready ? library.lists : data.lists;
  const taste = !own && user && library.ready && !hidden ? compareTaste(library.entries, entries) : null;
  const base = username ? `/u/${username}` : `/user/${userId}`;

  return (
    <>
      <Header key={profile.id} profile={profile} entries={entries} own={own} taste={taste} />
      <div className="page profile-page">
        {hidden ? (
          <Notice title="Bu profil gizli">Arşivini ve listelerini yalnızca kendisi görebilir.</Notice>
        ) : (
          <>
            <Tabs
              tabs={[
                { to: base, label: 'Arşiv', count: entries.length, active: tab === 'archive' },
                { to: `${base}?tab=lists`, label: 'Listeler', count: lists.length, active: tab === 'lists' },
                { to: `${base}?tab=posts`, label: 'Akış', active: tab === 'posts' },
                { to: `${base}?tab=notes`, label: 'Notlar', active: tab === 'notes' },
                { to: `${base}?tab=stats`, label: 'İstatistikler', active: tab === 'stats' },
              ]}
            />
            <View tab={tab} uid={profile.id} entries={entries} lists={lists} own={own} name={profile.displayName} />
          </>
        )}
      </div>
    </>
  );
};
