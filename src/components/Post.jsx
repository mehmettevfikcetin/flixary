import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LuEyeOff, LuFlag, LuHeart, LuLink, LuMessageCircle, LuTrash2, LuUserX } from 'react-icons/lu';
import { actionPhrase } from '../lib/activity';
import { addReply, deletePost, deleteReply, fetchReplies, reportPost, setLike } from '../lib/community';
import { dropPost, updatePost } from '../lib/feed';
import { formatAgo, formatRating, toDate } from '../lib/format';
import { mute, unmute } from '../lib/muted';
import { profilePath, usePerson } from '../lib/people';
import { questionFor } from '../lib/questions';
import { showToast } from '../lib/toast';
import { useAsync } from '../lib/useAsync';
import { useAuth, useLibrary, useUi } from '../state/contexts';
import { Avatar, Loading, Poster } from './Basics';
import { Menu } from './Menu';

const failed = (message, error) => {
  console.error(message, error);
  showToast(`${message} Bağlantını kontrol edip tekrar dene.`, 'error');
};

export const PersonName = ({ person }) => (person.loading
  ? <span className="name-loading" />
  : <Link className="person-name" to={profilePath(person)}>{person.displayName || 'Kullanıcı'}</Link>);

const Face = ({ person, size }) => (person.loading
  ? <span className="avatar skeleton" style={{ width: size, height: size }} />
  : <Link className="face" to={profilePath(person)} tabIndex="-1" aria-hidden="true"><Avatar user={person} size={size} /></Link>);

const When = ({ post }) => {
  const date = toDate(post.createdAt);
  return <Link className="when" to={`/post/${post.id}`} title={date?.toLocaleString('tr-TR')}>{formatAgo(date)}</Link>;
};

export const SpoilerText = ({ text, spoiler, className = '' }) => {
  const [shown, setShown] = useState(false);
  if (!spoiler || shown) return <p className={`post-text ${className}`}>{text}</p>;
  return (
    <button type="button" className={`post-text spoiler ${className}`} onClick={() => setShown(true)}>
      <span aria-hidden="true">{text}</span>
      <b><LuEyeOff aria-hidden="true" /> Spoiler var. Okumak için dokun.</b>
    </button>
  );
};

const Reply = ({ reply, post, onRemoved }) => {
  const { user } = useAuth();
  const person = usePerson(reply.uid);
  const mine = user && (user.uid === reply.uid || user.uid === post.uid);
  const remove = async () => {
    try {
      await deleteReply(post.id, reply.id);
      onRemoved(reply.id);
    } catch (error) { failed('Yanıt silinemedi.', error); }
  };
  return (
    <li className="reply">
      <Face person={person} size={32} />
      <div>
        <p className="post-head"><PersonName person={person} /><span className="when">{formatAgo(toDate(reply.createdAt))}</span></p>
        <p className="post-text">{reply.text}</p>
      </div>
      {mine && <button type="button" className="icon-button" aria-label="Yanıtı sil" onClick={remove}><LuTrash2 /></button>}
    </li>
  );
};

const Replies = ({ post }) => {
  const { user } = useAuth();
  const { profile, ensureProfile } = useLibrary();
  const { asUser } = useUi();
  const [added, setAdded] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const { data, error, retry } = useAsync(() => (post.replyCount ? fetchReplies(post.id) : Promise.resolve([])), `replies:${post.id}`);
  const seen = new Set(data?.map((r) => r.id));
  const all = [...(data ?? []), ...added.filter((r) => !seen.has(r.id))].filter((r) => !removed.includes(r.id));

  const submit = async (event) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await ensureProfile();
      const reply = await addReply(post, user.uid, text);
      setAdded((list) => [...list, reply]);
      updatePost(post.id, { replyCount: post.replyCount + 1 });
      setText('');
    } catch (e) { failed('Yanıt gönderilemedi.', e); }
    setSending(false);
  };

  return (
    <div className="replies">
      {error && <p>Yanıtlar yüklenemedi. <button type="button" className="text-button" onClick={retry}>Tekrar dene</button></p>}
      {!data && !error && <Loading />}
      {all.length > 0 && (
        <ul>
          {all.map((r) => (
            <Reply
              key={r.id}
              reply={r}
              post={post}
              onRemoved={(id) => { setRemoved((list) => [...list, id]); updatePost(post.id, { replyCount: Math.max(0, post.replyCount - 1) }); }}
            />
          ))}
        </ul>
      )}
      {user ? (
        <form className="reply-form" onSubmit={submit}>
          <Avatar user={{ displayName: user.displayName, photoURL: user.photoURL, ...profile }} size={32} />
          <input value={text} maxLength="1000" placeholder="Yanıt yaz" aria-label="Yanıt yaz" onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="button button-small button-primary" disabled={!text.trim() || sending}>Gönder</button>
        </form>
      ) : <button type="button" className="text-button" onClick={() => asUser(() => {})}>Yanıtlamak için giriş yap</button>}
    </div>
  );
};

const Bar = ({ post, open, onToggle }) => {
  const { user } = useAuth();
  const { asUser } = useUi();
  const { ensureProfile } = useLibrary();
  const liked = !!user && post.likedBy.includes(user.uid);
  const like = () => asUser(async () => {
    const before = post.likedBy;
    updatePost(post.id, { likedBy: liked ? before.filter((id) => id !== user.uid) : [...before, user.uid] });
    try {
      await ensureProfile();
      await setLike(post, user.uid, !liked);
    } catch (error) {
      updatePost(post.id, { likedBy: before });
      failed('Beğeni kaydedilemedi.', error);
    }
  });
  return (
    <div className="post-bar">
      <button type="button" className={`like ${liked ? 'liked' : ''}`} aria-pressed={liked} aria-label={`Beğen, ${post.likedBy.length} beğeni`} onClick={like}>
        <span className="essential"><LuHeart aria-hidden="true" />{liked && <i aria-hidden="true" />}</span>
        {post.likedBy.length > 0 && post.likedBy.length}
      </button>
      <button type="button" aria-expanded={open} aria-label={`Yanıtlar, ${post.replyCount}`} onClick={onToggle}>
        <LuMessageCircle aria-hidden="true" /> {post.replyCount > 0 ? post.replyCount : 'Yanıtla'}
      </button>
    </div>
  );
};

const PostMenu = ({ post, person, onRemoved }) => {
  const { user } = useAuth();
  const { confirm, asUser } = useUi();
  const own = user?.uid === post.uid;
  const remove = async () => {
    try {
      await deletePost(post);
      dropPost(post.id);
      showToast('Gönderi silindi.');
      onRemoved?.();
    } catch (error) { failed('Gönderi silinemedi.', error); }
  };
  const report = async () => {
    try {
      await reportPost(user.uid, post.id);
    } catch (error) {
      // Aynı gönderiyi ikinci kez bildirmek kurallara takılır; kullanıcı için sonuç aynıdır.
      if (error.code !== 'permission-denied') { failed('Bildirim gönderilemedi.', error); return; }
    }
    showToast('Bildirdin. Gönderi incelenecek.');
  };
  return (
    <Menu
      label="Gönderi seçenekleri"
      items={[
        {
          label: 'Bağlantıyı kopyala', icon: LuLink,
          run: () => navigator.clipboard.writeText(`${location.origin}/post/${post.id}`).then(() => showToast('Bağlantı kopyalandı.')),
        },
        !own && {
          label: 'Bu kişiyi akışta gizle', icon: LuUserX,
          run: () => {
            mute(post.uid);
            showToast(`${person.displayName ?? 'Bu kişi'} akışında görünmeyecek.`, 'info', { label: 'Geri al', run: () => unmute(post.uid) });
          },
        },
        !own && {
          label: 'Bildir', icon: LuFlag, danger: true,
          run: () => asUser(() => confirm({
            title: 'Gönderi bildirilsin mi?', message: 'Hakaret, spam ya da işaretlenmemiş spoiler gibi durumlarda bildir.', confirmLabel: 'Bildir', onConfirm: report,
          })),
        },
        own && {
          label: 'Sil', icon: LuTrash2, danger: true,
          run: () => confirm({ title: 'Gönderi silinsin mi?', message: 'Yanıtlarıyla birlikte silinir. Geri alınamaz.', confirmLabel: 'Sil', onConfirm: remove }),
        },
      ]}
    />
  );
};

const TitleStrip = ({ title, rating }) => (
  <Link className="post-title" to={`/${title.type}/${title.id}`}>
    <Poster path={title.poster} title="" size="w92" />
    <span><strong>{title.title}</strong><span className="muted">{title.type === 'movie' ? 'Film' : 'Dizi'}</span></span>
    {rating > 0 && <b className="rate">{formatRating(rating)}</b>}
  </Link>
);

/** Arşiv hareketi: tek cümle ve afiş. Birden çok ekleme tek satırda toplanır. */
const Activity = ({ posts, person }) => {
  const [post] = posts;
  if (posts.length > 1) {
    return (
      <>
        <p className="post-line"><PersonName person={person} /> izleme listesine {posts.length} yapım ekledi. <When post={post} /></p>
        <div className="post-posters">
          {posts.slice(0, 8).map((p) => (
            <Link key={p.id} to={`/${p.title.type}/${p.title.id}`} aria-label={p.title.title} title={p.title.title}><Poster path={p.title.poster} title={p.title.title} size="w185" /></Link>
          ))}
        </div>
      </>
    );
  }
  return (
    <p className="post-line">
      <PersonName person={person} />,{' '}
      <Link to={`/${post.title.type}/${post.title.id}`}>{post.title.title}</Link>{' '}
      {actionPhrase(post)}{post.rating > 0 && post.action === 'completed' && <>, <strong>{formatRating(post.rating)}</strong> verdi</>}
      {post.rating > 0 && post.action === 'rated' && <>: <strong>{formatRating(post.rating)}</strong></>}. <When post={post} />
    </p>
  );
};

/** posts: aynı satırda toplanan gönderiler; çoğunlukla tek öğelidir. */
export const Post = ({ posts, expanded = false, onRemoved, hideTitle = false }) => {
  const [post] = posts;
  const person = usePerson(post.uid);
  const [open, setOpen] = useState(expanded);
  const activity = post.kind === 'activity';
  const question = questionFor(post.topic);
  return (
    <article className={`post ${activity ? 'activity' : ''} ${posts.length > 1 ? 'many' : ''}`}>
      <Face person={person} size={activity ? 36 : 44} />
      <div className="post-body">
        {activity ? <Activity posts={posts} person={person} /> : (
          <>
            <p className="post-head"><PersonName person={person} /><When post={post} /></p>
            {question && !hideTitle && <Link className="post-question" to="/users?tab=question">{question.text}</Link>}
            <SpoilerText text={post.text} spoiler={post.spoiler} className={post.text.length < 90 ? 'short' : ''} />
            {post.title && !hideTitle && <TitleStrip title={post.title} rating={post.rating} />}
            {hideTitle && post.rating > 0 && <b className="rate">{formatRating(post.rating)}</b>}
          </>
        )}
        {posts.length === 1 && <Bar post={post} open={open} onToggle={() => setOpen(!open)} />}
        {open && <Replies post={post} />}
      </div>
      {activity && posts.length === 1 && post.title && (
        <Link className="post-poster" to={`/${post.title.type}/${post.title.id}`} tabIndex="-1" aria-hidden="true"><Poster path={post.title.poster} title="" size="w185" /></Link>
      )}
      {posts.length === 1 && <PostMenu post={post} person={person} onRemoved={onRemoved} />}
    </article>
  );
};
