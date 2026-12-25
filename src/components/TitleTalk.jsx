import { actionPhrase, titleKey } from '../lib/activity';
import { fetchNotesOn } from '../lib/community';
import { useFeed } from '../lib/feed';
import { formatAgo, formatRating, toDate } from '../lib/format';
import { useMuted } from '../lib/muted';
import { usePerson } from '../lib/people';
import { useAsync } from '../lib/useAsync';
import { useNear } from '../lib/useNear';
import { Avatar } from './Basics';
import { Composer } from './Composer';
import { PersonName, Post, SpoilerText } from './Post';
import { LoadMore } from './Titles';

const Note = ({ note }) => {
  const person = usePerson(note.uid);
  return (
    <article className="post note">
      <Avatar user={person} size={44} />
      <div className="post-body">
        <p className="post-head"><PersonName person={person} /><span className="when">notu, {formatAgo(toDate(note.updatedAt))}</span></p>
        <SpoilerText text={note.text} spoiler={note.spoiler} />
        {note.rating > 0 && <b className="rate">{formatRating(note.rating)}</b>}
      </div>
    </article>
  );
};

const Viewer = ({ post }) => {
  const person = usePerson(post.uid);
  return (
    <li title={`${person.displayName ?? ''} ${actionPhrase(post)}`}>
      <Avatar user={person} size={40} />
      <span><PersonName person={person} /><span className="muted">{post.rating > 0 ? `${formatRating(post.rating)} verdi` : formatAgo(toDate(post.createdAt))}</span></span>
    </li>
  );
};

/** Yapım sayfasındaki sohbet: gönderiler, herkese açık notlar ve izleyenler. */
export const TitleTalk = ({ title }) => {
  const [ref, near] = useNear();
  const key = titleKey(title);
  const muted = useMuted();
  const feed = useFeed(near ? `title:${key}` : null, { titleKey: key });
  const { data: notes } = useAsync(() => fetchNotesOn(title), near ? `notes:${key}` : null);
  const posts = (feed.posts ?? []).filter((p) => !muted.has(p.uid));
  const talk = posts.filter((p) => p.kind === 'post').map((post) => ({ id: post.id, at: toDate(post.createdAt), post }));
  const shared = (notes ?? []).filter((n) => !muted.has(n.uid) && n.text).map((note) => ({ id: note.id, at: toDate(note.updatedAt), note }));
  const all = [...talk, ...shared].sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const viewers = [...new Map(posts.filter((p) => p.kind === 'activity').toReversed().map((p) => [p.uid, p])).values()].toReversed();

  return (
    <section className="talk" ref={ref} id="sohbet">
      <h2>Ne diyorlar?</h2>
      <div className="talk-grid">
        <div>
          <Composer title={title} placeholder={`${title.title} hakkında ne düşünüyorsun?`} />
          {feed.posts && !all.length && <p className="muted">Henüz kimse yazmadı. İlk yorum senin olsun.</p>}
          <div className="feed">
            {all.map((item) => (item.post ? <Post key={item.id} posts={[item.post]} hideTitle /> : <Note key={item.id} note={item.note} />))}
          </div>
          {feed.hasMore && <LoadMore pages={feed} />}
        </div>
        {viewers.length > 0 && (
          <aside>
            <h3>Son izleyenler</h3>
            <ul className="viewers">{viewers.slice(0, 8).map((p) => <Viewer key={p.uid} post={p} />)}</ul>
          </aside>
        )}
      </div>
    </section>
  );
};
