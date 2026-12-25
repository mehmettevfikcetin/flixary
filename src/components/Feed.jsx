import { groupFeed } from '../lib/activity';
import { useFeed } from '../lib/feed';
import { useMuted } from '../lib/muted';
import { LoadError } from './Basics';
import { Post } from './Post';
import { LoadMore } from './Titles';

const Skeleton = () => (
  <div aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <div key={i} className="post post-skeleton"><span className="avatar skeleton" /><div><span className="skeleton" /><span className="skeleton" /></div></div>
    ))}
  </div>
);

export const Feed = ({ feedKey, source, empty, hideTitle }) => {
  const feed = useFeed(feedKey, source);
  const muted = useMuted();
  if (feed.error && !feed.posts) return <LoadError what="Akış" onRetry={feed.retry} />;
  if (!feed.posts) return <Skeleton />;
  const groups = groupFeed(feed.posts.filter((p) => !muted.has(p.uid)));
  if (!groups.length && feed.done) return empty;
  return (
    <>
      <div className="feed">{groups.map((posts) => <Post key={posts[0].id} posts={posts} hideTitle={hideTitle} />)}</div>
      <LoadMore pages={feed} />
    </>
  );
};
