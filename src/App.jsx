import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { Loading } from './components/Basics';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar, TabBar } from './components/Navbar';
import { Toaster } from './components/Toaster';
import Home from './pages/Home';
import { AuthProvider } from './state/AuthProvider';
import { useAuth } from './state/contexts';
import { LibraryProvider } from './state/LibraryProvider';
import { UiProvider } from './state/UiProvider';

const Calendar = lazy(() => import('./pages/Calendar'));
const Community = lazy(() => import('./pages/Community'));
const Customize = lazy(() => import('./pages/Customize'));
const Detail = lazy(() => import('./pages/Detail'));
const Discover = lazy(() => import('./pages/Discover'));
const Inbox = lazy(() => import('./pages/Inbox'));
const ListDetail = lazy(() => import('./pages/ListDetail'));
const Login = lazy(() => import('./pages/Login'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Person = lazy(() => import('./pages/Person'));
const Pick = lazy(() => import('./pages/Pick'));
const PostPage = lazy(() => import('./pages/PostPage'));
const MyProfile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.MyProfile })));
const UserProfile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.UserProfile })));
const Search = lazy(() => import('./pages/Search'));
const Settings = lazy(() => import('./pages/Settings'));
const Terms = lazy(() => import('./pages/Terms'));

const positions = new Map();
history.scrollRestoration = 'manual';

/** Yeni sayfada başa, geri tuşunda kalınan yere döner. */
const ScrollKeeper = () => {
  const { pathname, key, state } = useLocation();
  const action = useNavigationType();
  const previous = useRef(null);

  // Sayfa kısalınca tarayıcı konumu değiştirir; dinleyici ondan önce ayrılmalı.
  useLayoutEffect(() => {
    const remember = () => positions.set(key, window.scrollY);
    addEventListener('scroll', remember, { passive: true });
    return () => removeEventListener('scroll', remember);
  }, [key]);

  useEffect(() => {
    const samePage = previous.current === pathname;
    previous.current = pathname;
    if (action !== 'POP') {
      if (!samePage && !state?.keepScroll) window.scrollTo(0, 0);
      return undefined;
    }
    const target = positions.get(key) ?? 0;
    // İçerik yüklenip sayfa yeterince uzayana kadar bekle.
    let tries = 0;
    let frame = 0;
    const restore = () => {
      const reachable = document.documentElement.scrollHeight - innerHeight >= target;
      if (reachable || tries > 90) { window.scrollTo(0, target); return; }
      tries += 1;
      frame = requestAnimationFrame(restore);
    };
    restore();
    return () => cancelAnimationFrame(frame);
  }, [key, pathname, action, state]);

  return null;
};

const SignedIn = () => {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading />;
  return user ? <Outlet /> : <Navigate to="/login" state={{ from: location }} replace />;
};

const Pages = () => {
  const { pathname } = useLocation();
  return (
    <main id="main">
      <ErrorBoundary path={pathname}>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/search" element={<Search />} />
            <Route path="/movies" element={<Discover key="movie" type="movie" />} />
            <Route path="/series" element={<Discover key="tv" type="tv" />} />
            <Route path="/discover" element={<Navigate to="/movies" replace />} />
            <Route path="/movie/:id" element={<Detail key="movie" type="movie" />} />
            <Route path="/tv/:id" element={<Detail key="tv" type="tv" />} />
            <Route path="/person/:id" element={<Person />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/pick" element={<Pick />} />
            <Route path="/users" element={<Community />} />
            <Route path="/post/:id" element={<PostPage />} />
            <Route path="/user/:userId" element={<UserProfile />} />
            <Route path="/u/:username" element={<UserProfile />} />
            <Route path="/list/:listId" element={<ListDetail />} />
            <Route path="/terms" element={<Terms />} />
            <Route element={<SignedIn />}>
              <Route path="/profile" element={<MyProfile tab="archive" />} />
              <Route path="/lists" element={<MyProfile tab="lists" />} />
              <Route path="/my-posts" element={<MyProfile tab="posts" />} />
              <Route path="/notes" element={<MyProfile tab="notes" />} />
              <Route path="/inbox" element={<Inbox />} />
              <Route path="/stats" element={<MyProfile tab="stats" />} />
              <Route path="/customize" element={<Customize />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </main>
  );
};

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <LibraryProvider>
        <UiProvider>
          <ScrollKeeper />
          <Navbar />
          <Pages />
          <Footer />
          <TabBar />
          <Toaster />
        </UiProvider>
      </LibraryProvider>
    </AuthProvider>
  </BrowserRouter>
);

export default App;
