import { useFeed } from '../lib/feed';
import { useMuted } from '../lib/muted';
import { usePerson } from '../lib/people';
import { useNear } from '../lib/useNear';
import { useAuth } from '../state/contexts';
import { useFollowing } from '../state/useFollowing';
import { Shelf, TitleCard } from './Titles';

const VERBS = { completed: 'izledi', rated: 'puanladı', watching: 'izliyor', progress: 'izliyor', planned: 'listesine ekledi' };

const Who = ({ post }) => {
  const person = usePerson(post.uid);
  return <span>{person.displayName?.split(' ')[0] ?? ' '} {VERBS[post.action] ?? 'yazdı'}</span>;
};

/** Ana sayfada takip edilenlerin son izledikleri; kimse yoksa topluluğunki. */
export const FriendsShelf = () => {
  const { user } = useAuth();
  const { ids } = useFollowing();
  const [ref, near] = useNear();
  const muted = useMuted();
  const friends = ids?.size > 0;
  const waiting = user && !ids;
  const feed = useFeed(
    near && !waiting ? (friends ? `following:${user.uid}:${ids.size}` : 'all') : null,
    friends ? { uids: [...ids] } : {},
  );
  const titles = new Map();
  for (const post of feed.posts ?? []) {
    const own = post.uid === user?.uid;
    if (post.title && !own && !muted.has(post.uid) && !titles.has(post.titleKey)) titles.set(post.titleKey, post);
  }
  return (
    <div ref={ref} className="friends-shelf">
      {titles.size >= 4 && (
        <Shelf heading={friends ? 'Takip ettiklerin ne izliyor?' : 'Toplulukta neler izleniyor?'} link="/users" linkLabel="Akışı aç">
          {[...titles.values()].map((p) => <TitleCard key={p.id} title={p.title} caption={<Who post={p} />} />)}
        </Shelf>
      )}
    </div>
  );
};
