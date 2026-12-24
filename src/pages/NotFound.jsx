import { Link } from 'react-router-dom';
import { Notice } from '../components/Basics';
import { usePageTitle } from '../lib/usePage';

const NotFound = () => {
  usePageTitle('Sayfa bulunamadı');
  return (
    <Notice title="Bu sahne kurguda kalmış" action={<Link className="button button-primary" to="/">Ana sayfaya dön</Link>}>
      Aradığın sayfa yok ya da adresi değişmiş.
    </Notice>
  );
};

export default NotFound;
