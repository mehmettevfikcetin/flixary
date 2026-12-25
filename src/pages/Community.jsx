import { useDeferredValue, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { LuPenLine } from 'react-icons/lu';
import { LoadError, Loading, Notice, Poster, UserRow } from '../components/Basics';
import { Composer } from '../components/Composer';
import { Feed } from '../components/Feed';
import { FollowButton } from '../components/FollowButton';
import { Tabs } from '../components/Tabs';
import { useFeed } from '../lib/feed';
import { weeklyQuestion } from '../lib/questions';
import { imageUrl } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { filmStyle, useFilmColor } from '../lib/useFilmColor';
import { useFlood, usePageTitle } from '../lib/usePage';
import { fetchFollowList, fetchRecentPeople, searchUsers } from '../lib/users';
import { useAuth, useLibrary } from '../state/contexts';
import { useFollowing } from '../state/useFollowing';

const Question = ({ question, onAnswer }) => {
  const { posts } = useFeed(`topic:${question.topic}`, { topic: question.topic });
  const answers = [...new Map((posts ?? []).filter((p) => p.title?.poster).map((p) => [p.titleKey, p.title])).values()].slice(0, 7);
  const color = useFilmColor(answers[0]?.poster);
  useFlood(color);
  return (
    <section className="question-band" style={filmStyle(color)}>
      <div>
        <p>Haftanın sorusu</p>
        <h1>{question.text}</h1>
        <div className="actions">
          <button type="button" className="button button-primary" onClick={onAnswer}><LuPenLine /> Cevapla</button>
          {posts?.length > 0 && <Link className="button" to="/users?tab=question" state={{ keepScroll: true }}>{posts.length >= 20 ? 'Cevapları' : `${posts.length} cevabı`} oku</Link>}
        </div>
      </div>
      {answers.length > 0 && (
        <div className="question-posters" aria-hidden="true">
          {answers.map((t, i) => <img key={`${t.type}${t.id}`} src={imageUrl(t.poster, 'w185')} alt="" style={{ '--i': i }} />)}
        </div>
      )}
    </section>
  );
};

/** Yüklenmiş akışta birden çok kişinin andığı yapımlar. */
const Trending = () => {
  const { posts } = useFeed('all', {});
  const counts = new Map();
  for (const p of posts ?? []) {
    if (!p.title) continue;
    const row = counts.get(p.titleKey) ?? { title: p.title, people: new Set() };
    row.people.add(p.uid);
    counts.set(p.titleKey, row);
  }
  const top = [...counts.values()].sort((a, b) => b.people.size - a.people.size).slice(0, 6);
  if (top.length < 3) return null;
  return (
    <section>
      <h2>Şu sıralar konuşulanlar</h2>
      <div className="trending">
        {top.map(({ title }) => (
          <Link key={`${title.type}${title.id}`} to={`/${title.type}/${title.id}`} aria-label={title.title} title={title.title}><Poster path={title.poster} title={title.title} size="w185" /></Link>
        ))}
      </div>
    </section>
  );
};

const NewFaces = ({ limit = 5 }) => {
  const { user } = useAuth();
  const { ids } = useFollowing();
  const { data } = useAsync(fetchRecentPeople, 'recent-people');
  // Takip edince satır kaybolmasın diye takip edilenler sonradan elenmez.
  const [known, setKnown] = useState(null);
  if (ids && !known) setKnown(ids);
  if (user && !known) return null;
  const people = data?.filter((p) => p.displayName && p.id !== user?.uid && !known?.has(p.id)).slice(0, limit) ?? [];
  if (!people.length) return null;
  return (
    <section>
      <h2>Tanışabileceklerin</h2>
      {people.map((p) => <UserRow key={p.id} user={p}><FollowButton uid={p.id} small /></UserRow>)}
    </section>
  );
};

const People = () => {
  const { user } = useAuth();
  const { profile } = useLibrary();
  const { ids } = useFollowing();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const term = useDeferredValue(text.trim());
  const search = useAsync(async (signal) => {
    await new Promise((resolve) => { setTimeout(resolve, 300); });
    return signal.aborted ? [] : searchUsers(term);
  }, term.length > 1 ? `users:${term}` : null);
  const following = useAsync(() => fetchFollowList(user.uid, 'following'), ids?.size ? `community:${user.uid}` : null);

  return (
    <>
      <label className="field community-search">
        <span>Kullanıcı adı ya da ad</span>
        <input
          type="search"
          value={text}
          autoComplete="off"
          onChange={(e) => {
            setText(e.target.value);
            setParams({ tab: 'people', ...(e.target.value.trim() && { q: e.target.value.trim() }) }, { replace: true, state: { keepScroll: true } });
          }}
        />
      </label>
      {search.error && <LoadError what="Kullanıcılar" onRetry={search.retry} />}
      {search.loading && <Loading label="Aranıyor" />}
      {search.data?.length === 0 && <Notice title={`“${term}” ile başlayan kimse yok`}>Arama, adın ya da kullanıcı adının başından yapılır.</Notice>}
      {search.data?.length > 0 && (
        <div className="user-list">{search.data.map((u) => <UserRow key={u.id} user={u}><FollowButton uid={u.id} small /></UserRow>)}</div>
      )}
      {term.length < 2 && (
        <>
          {user && profile?.saved && !profile.username && (
            <div className="hint-band">
              <p>Kullanıcı adın olmadığı için arkadaşların seni aramada zor bulur.</p>
              <Link className="button" to="/settings">Kullanıcı adı seç</Link>
            </div>
          )}
          {following.data?.length > 0 && (
            <section>
              <h2>Takip ettiklerin</h2>
              <div className="user-list">{following.data.map((u) => <UserRow key={u.id} user={u}><FollowButton uid={u.id} small /></UserRow>)}</div>
            </section>
          )}
          <NewFaces limit={12} />
        </>
      )}
    </>
  );
};

const TABS = [['all', 'Akış'], ['following', 'Takip ettiklerin'], ['question', 'Haftanın sorusu'], ['people', 'Kişiler']];

const Community = () => {
  usePageTitle('Topluluk');
  const { user, ready } = useAuth();
  const { ids } = useFollowing();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const writer = useRef(null);
  const question = weeklyQuestion();
  const wanted = params.get('tab') ?? (params.has('q') ? 'people' : 'all');
  const tab = TABS.some(([id]) => id === wanted) ? wanted : 'all';
  const answer = () => {
    if (tab === 'question') writer.current?.focus();
    else setParams({ tab: 'question' }, { state: { keepScroll: true, answer: true } });
  };

  return (
    <div className="commons">
      <Question question={question} onAnswer={answer} />
      <div className="page commons-grid">
        <div className="commons-main">
          <Tabs
            label="Topluluk bölümleri"
            tabs={TABS.map(([id, label]) => ({ to: id === 'all' ? '/users' : `/users?tab=${id}`, label, active: tab === id }))}
          />
          {tab === 'people' ? <People /> : (
            <Composer
              key={tab === 'question' ? 'question' : 'free'}
              inputRef={writer}
              autoFocus={tab === 'question' && !!state?.answer}
              topic={tab === 'question' ? question.topic : ''}
              placeholder={tab === 'question' ? 'Cevabını yaz' : 'Ne izledin, ne düşünüyorsun?'}
            />
          )}
          {tab === 'all' && (
            <Feed feedKey="all" source={{}} empty={<Notice title="Akış henüz boş">İlk gönderiyi sen yaz ya da arşivine bir yapım ekle.</Notice>} />
          )}
          {tab === 'question' && (
            <Feed feedKey={`topic:${question.topic}`} source={{ topic: question.topic }} empty={<Notice title="Henüz cevap yok">İlk cevap senin olsun.</Notice>} />
          )}
          {tab === 'following' && ready && !user && <Notice title="Takip etmek için giriş yap">Takip ettiğin kişilerin izledikleri ve yazdıkları burada birikir.</Notice>}
          {tab === 'following' && user && ids && (
            <Feed
              key={ids.size}
              feedKey={`following:${user.uid}:${ids.size}`}
              source={{ uids: [...ids] }}
              empty={(
                <Notice title={ids.size ? 'Takip ettiklerinden henüz ses yok' : 'Henüz kimseyi takip etmiyorsun'} action={<Link className="button" to="/users?tab=people" state={{ keepScroll: true }}>Kişilere göz at</Link>}>
                  Takip ettiğin kişilerin izledikleri ve yazdıkları burada birikir.
                </Notice>
              )}
            />
          )}
        </div>
        <aside className="commons-side">
          <Trending />
          {tab !== 'people' && <NewFaces />}
        </aside>
      </div>
    </div>
  );
};

export default Community;
