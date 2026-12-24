import { createContext, useContext } from 'react';

/** { user, ready } — ready, oturum bilgisi gelene kadar false. */
export const AuthContext = createContext({ user: null, ready: false });
export const useAuth = () => useContext(AuthContext);

/** Giriş yapan kullanıcının listesi ve listeyi değiştiren işlemler. */
export const LibraryContext = createContext(null);
export const useLibrary = () => useContext(LibraryContext);

/** Her sayfadan açılabilen pencereler. */
export const UiContext = createContext(null);
export const useUi = () => useContext(UiContext);
