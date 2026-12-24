import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import { AuthContext } from './contexts';

export const AuthProvider = ({ children }) => {
  const [state, setState] = useState({ user: null, ready: false });

  useEffect(() => onAuthStateChanged(
    auth,
    (user) => setState({ user, ready: true }),
    () => setState({ user: null, ready: true }),
  ), []);

  return <AuthContext value={state}>{children}</AuthContext>;
};
