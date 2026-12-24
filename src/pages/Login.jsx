import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { GoogleAuthProvider, signInWithCredential, signInWithPopup } from 'firebase/auth';
import { FcGoogle } from 'react-icons/fc';
import { Loading } from '../components/Basics';
import { auth, googleProvider } from '../firebase';
import { fetchTitles, imageUrl } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { usePageTitle } from '../lib/usePage';
import { useAuth } from '../state/contexts';

// Yayın derlemesinde bu değer sabit null olur, test girişi pakete girmez.
const TEST_USER = import.meta.env.MODE === 'emulator'
  ? JSON.stringify({ sub: 'test-kullanici', email: 'test@example.com', email_verified: true, name: 'Deniz Test' })
  : null;

const ERRORS = {
  'auth/popup-blocked': 'Tarayıcın giriş penceresini engelledi. Açılır pencerelere izin verip tekrar dene.',
  'auth/network-request-failed': 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.',
  'auth/unauthorized-domain': 'Bu adresten giriş yapılamıyor. Siteyi flixary.vercel.app adresinden aç.',
};
const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

const Login = () => {
  usePageTitle('Giriş yap');
  const { user, ready } = useAuth();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { data } = useAsync((signal) => fetchTitles('/movie/popular', {}, 'movie', signal), 'login-posters');

  if (!ready) return <Loading />;
  // Giriş isteyen sayfaya geri dön.
  if (user) return <Navigate to={location.state?.from ?? '/'} replace />;

  const signIn = async (method) => {
    setBusy(true);
    setError('');
    try {
      await method();
    } catch (e) {
      if (!CANCELLED.includes(e.code)) {
        console.error('Giriş hatası:', e);
        setError(ERRORS[e.code] ?? 'Giriş yapılamadı. Biraz sonra tekrar dene.');
      }
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-wall" aria-hidden="true">
        {data?.items.filter((t) => t.poster).slice(0, 20).map((t) => <img key={t.id} src={imageUrl(t.poster, 'w342')} alt="" />)}
      </div>
      <div className="login-panel">
        <h1>Kaldığın yer burada duruyor.</h1>
        <p>İzlediklerini, izleyeceklerini ve hangi bölümde kaldığını kaydet. Telefonunda da bilgisayarında da aynı arşiv.</p>
        <button type="button" className="button button-google" disabled={busy} onClick={() => signIn(() => signInWithPopup(auth, googleProvider))}>
          <FcGoogle aria-hidden="true" /> {busy ? 'Giriş yapılıyor' : 'Google ile giriş yap'}
        </button>
        {TEST_USER && (
          <button type="button" className="button" disabled={busy} onClick={() => signIn(() => signInWithCredential(auth, GoogleAuthProvider.credential(TEST_USER)))}>
            Test hesabıyla gir
          </button>
        )}
        {error && <p className="field-error" role="alert">{error}</p>}
        <p className="hint">Giriş yaparak <Link to="/terms">kullanım ve gizlilik koşullarını</Link> kabul edersin.</p>
      </div>
    </div>
  );
};

export default Login;
