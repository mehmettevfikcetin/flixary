import { Link, useNavigate, useParams } from 'react-router-dom';
import { LuArrowLeft } from 'react-icons/lu';
import { LoadError, Loading, Notice } from '../components/Basics';
import { Post } from '../components/Post';
import { fetchPost } from '../lib/community';
import { useAsync } from '../lib/useAsync';
import { usePageTitle } from '../lib/usePage';

const PostPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, loading, retry } = useAsync(async () => ({ post: await fetchPost(id) }), `post:${id}`);
  usePageTitle('Gönderi');
  if (error) return <LoadError what="Gönderi" onRetry={retry} />;
  if (loading) return <Loading />;
  if (!data.post) {
    return <Notice title="Gönderi bulunamadı" action={<Link className="button" to="/users">Topluluğa git</Link>}>Yazan kişi silmiş olabilir.</Notice>;
  }
  return (
    <div className="page post-page">
      <Link className="back-link" to="/users"><LuArrowLeft aria-hidden="true" /> Topluluk</Link>
      <Post key={id} posts={[data.post]} expanded onRemoved={() => navigate('/users')} />
    </div>
  );
};

export default PostPage;
