import { useDeferredValue, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LoadError, Loading, Notice, UserRow } from '../components/Basics';
import { useAsync } from '../lib/useAsync';
import { usePageTitle } from '../lib/usePage';
import { fetchFollowList, fetchProfile, searchUsers } from '../lib/users';
import { useAuth } from '../state/contexts';

const Following = ({ uid }) => {
  const { data, error, retry } = useAsync(async () => {
    const [people, profile] = await Promise.all([fetchFollowList(uid, 'following'), fetchProfile(uid)]);
    return { people, listed: !!profile?.username };
  }, `community:${uid}`);
  if (error) return <LoadError what="Takip ettiklerin" onRetry={retry} />;
  if (!data) return <Loading />;
  return (
    <>
      {!data.listed && (
        <div className="hint-band">
          <p>Kullanıcı adın olmadığı için arkadaşların seni aramada bulamaz.</p>
          <Link className="button" to="/settings">Kullanıcı adı seç</Link>
        </div>
      )}
      <h2>Takip ettiklerin</h2>
      {data.people.length === 0
        ? <p className="muted">Birini takip edince burada görünür ve arşivine tek dokunuşla ulaşırsın.</p>
        : <div className="user-list">{data.people.map((u) => <UserRow key={u.id} user={u} />)}</div>}
    </>
  );
};

const Community = () => {
  usePageTitle('Topluluk');
  const { user, ready } = useAuth();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const term = useDeferredValue(text.trim());
  const { data, loading, error, retry } = useAsync(async (signal) => {
    await new Promise((resolve) => { setTimeout(resolve, 300); });
    if (signal.aborted) return [];
    return searchUsers(term);
  }, term.length > 1 ? `users:${term}` : null);

  return (
    <div className="page community">
      <h1>Topluluk</h1>
      <p className="lead">Arkadaşlarının ne izlediğine bak, listelerini kopyala, zevkinizin ne kadar uyuştuğunu gör.</p>
      <label className="field community-search">
        <span>Kullanıcı adı ya da ad</span>
        <input
          type="search"
          value={text}
          autoComplete="off"
          onChange={(e) => {
            setText(e.target.value);
            setParams(e.target.value.trim() ? { q: e.target.value.trim() } : {}, { replace: true });
          }}
        />
      </label>
      {error && <LoadError what="Kullanıcılar" onRetry={retry} />}
      {loading && <Loading label="Aranıyor" />}
      {data?.length === 0 && (
        <Notice title={`“${term}” ile başlayan kimse yok`}>Arama, adın ya da kullanıcı adının başından yapılır.</Notice>
      )}
      {data?.length > 0 && <div className="user-list">{data.map((u) => <UserRow key={u.id} user={u} />)}</div>}
      {term.length < 2 && ready && user && <Following uid={user.uid} />}
      {term.length < 2 && ready && !user && (
        <Notice title="Takip etmek için giriş yap" action={<Link className="button button-primary" to="/login" state={{ from: { pathname: '/users' } }}>Giriş yap</Link>}>
          Profillere giriş yapmadan da bakabilirsin.
        </Notice>
      )}
    </div>
  );
};

export default Community;
