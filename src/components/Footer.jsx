import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export const Footer = () => (
  <footer className="footer">
    <div className="footer-brand"><Logo size={26} /> Flixary</div>
    <nav aria-label="Alt bağlantılar">
      <Link to="/movies">Filmler</Link>
      <Link to="/series">Diziler</Link>
      <Link to="/calendar">Takvim</Link>
      <Link to="/pick">Ne izlesem?</Link>
      <Link to="/users">Topluluk</Link>
      <Link to="/terms">Kullanım ve gizlilik</Link>
    </nav>
    <p>
      Mehmet Tevfik Çetin yaptı.{' '}
      <a href="https://github.com/mehmettevfikcetin" target="_blank" rel="noreferrer">GitHub</a>,{' '}
      <a href="https://linkedin.com/in/mehmettevfikcetin" target="_blank" rel="noreferrer">LinkedIn</a>,{' '}
      <a href="https://twitter.com/mehmettevfikcetin" target="_blank" rel="noreferrer">Twitter</a>
    </p>
    <p className="attribution">
      Film ve dizi bilgileri <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">TMDB</a>’den alınır.
      Bu ürün TMDB API’sini kullanır ancak TMDB tarafından onaylanmamış ya da sertifikalandırılmamıştır.
    </p>
  </footer>
);
