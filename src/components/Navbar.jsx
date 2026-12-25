import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { LuBell, LuClapperboard, LuCompass, LuDices, LuHouse, LuSearch, LuUsersRound } from 'react-icons/lu';
import { auth } from '../firebase';
import { watchUnread } from '../lib/community';
import { useAuth, useLibrary, useUi } from '../state/contexts';
import { Avatar } from './Basics';
import { Logo } from './Logo';

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

const Bell = ({ uid }) => {
  const [count, setCount] = useState(0);
  useEffect(() => watchUnread(uid, setCount), [uid]);
  return (
    <NavLink className="icon-button bell" to="/inbox" aria-label={count ? `Bildirimler, ${count} yeni` : 'Bildirimler'}>
      <LuBell aria-hidden="true" />
      {count > 0 && <b key={count}>{count > 9 ? '9+' : count}</b>}
    </NavLink>
  );
};

const AccountMenu = ({ user }) => {
  const { profile } = useLibrary();
  const me = { displayName: user.displayName, photoURL: user.photoURL, ...profile };
  const menu = useRef(null);
  const close = () => menu.current.hidePopover();
  return (
    <>
      <button type="button" className="account-button" popoverTarget="account-menu" aria-label="Hesap menüsü">
        <Avatar user={me} size={34} />
      </button>
      <div id="account-menu" ref={menu} popover="auto" className="account-menu">
        <strong>{me.displayName || 'Hesabım'}</strong>
        <Link to="/profile" onClick={close}>Arşivim</Link>
        <Link to="/lists" onClick={close}>Listelerim</Link>
        <Link to="/stats" onClick={close}>İstatistiklerim</Link>
        <Link to="/calendar" onClick={close}>Takvim</Link>
        <Link to="/customize" onClick={close}>Profilini özelleştir</Link>
        <Link to="/settings" onClick={close}>Ayarlar</Link>
        <button type="button" onClick={() => { close(); signOut(auth); }}>Çıkış yap</button>
      </div>
    </>
  );
};

export const Navbar = () => {
  const { user, ready } = useAuth();
  const { search } = useUi();
  const location = useLocation();
  return (
    <header className="topbar">
      <a className="skip" href="#main">İçeriğe geç</a>
      <Link className="brand" to="/" aria-label="Flixary ana sayfa"><Logo /><span>Flixary</span></Link>
      <nav className="topnav" aria-label="Ana menü">
        <NavLink to="/movies">Filmler</NavLink>
        <NavLink to="/series">Diziler</NavLink>
        <NavLink to="/calendar">Takvim</NavLink>
        <NavLink to="/users">Topluluk</NavLink>
      </nav>
      <button type="button" className="search-trigger" aria-label="Film, dizi veya kişi ara" onClick={search}>
        <LuSearch aria-hidden="true" /> <span>Film, dizi veya kişi ara</span> <kbd>{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>
      <NavLink className="pick-link" to="/pick"><LuDices aria-hidden="true" /> Ne izlesem?</NavLink>
      {ready && (user
        ? <div className="topbar-user"><Bell key={user.uid} uid={user.uid} /><AccountMenu user={user} /></div>
        : location.pathname !== '/login' && <Link className="button button-primary login-link" to="/login" state={{ from: location }}>Giriş yap</Link>)}
    </header>
  );
};

export const TabBar = () => {
  const { search } = useUi();
  const { pathname } = useLocation();
  const on = (...paths) => (paths.some((p) => pathname === p) ? 'page' : undefined);
  return (
    <nav className="tabbar" aria-label="Alt menü">
      <Link to="/" aria-current={on('/')}><LuHouse aria-hidden="true" />Ana sayfa</Link>
      <Link to="/movies" aria-current={on('/movies', '/series')}><LuCompass aria-hidden="true" />Keşfet</Link>
      <button type="button" onClick={search}><LuSearch aria-hidden="true" />Ara</button>
      <Link to="/users" aria-current={on('/users', '/inbox')}><LuUsersRound aria-hidden="true" />Topluluk</Link>
      <Link to="/profile" aria-current={on('/profile', '/lists', '/stats', '/my-posts', '/notes')}><LuClapperboard aria-hidden="true" />Arşivim</Link>
    </nav>
  );
};
