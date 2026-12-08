import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, isLocalMode } from '../firebase';

export interface AppUser {
  uid: string;
  email: string;
  name: string;
}

/**
 * loading   — перевіряємо, чи є збережений вхід
 * signedOut — потрібно увійти
 * checking  — увійшли, перевіряємо дозвіл у списку
 * denied    — обліковий запис не внесено до списку дозволених
 * ready     — усе гаразд
 * unconfigured — у проєкті не вставлено налаштування Firebase
 */
export type AuthStatus = 'loading' | 'signedOut' | 'checking' | 'denied' | 'ready' | 'unconfigured';

interface AuthContextType {
  status: AuthStatus;
  user: AppUser | null;
  error: string;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const LOCAL_USER: AppUser = { uid: 'local', email: 'local@example.com', name: 'Локальний користувач' };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(
    isLocalMode ? 'ready' : isFirebaseConfigured ? 'loading' : 'unconfigured'
  );
  const [user, setUser] = useState<AppUser | null>(isLocalMode ? LOCAL_USER : null);
  const [error, setError] = useState('');

  useEffect(() => {
    const fbAuth = auth, fbDb = db;
    if (!fbAuth || !fbDb) return;
    return onAuthStateChanged(fbAuth, async fbUser => {
      if (!fbUser || !fbUser.email) {
        setUser(null);
        setStatus('signedOut');
        return;
      }
      const email = fbUser.email.toLowerCase();
      setStatus('checking');
      try {
        // Дозвіл: у базі має існувати документ allowed/<ваша пошта малими літерами>
        const snap = await getDoc(doc(fbDb, 'allowed', email));
        if (!snap.exists()) {
          setUser({ uid: fbUser.uid, email, name: fbUser.displayName ?? email });
          setStatus('denied');
          return;
        }
      } catch (e: any) {
        // Правила бази відмовили — доступу немає. Помилки мережі не блокують вхід:
        // без мережі дані й так не прочитати, а на сервері правила діють завжди.
        if (e?.code === 'permission-denied') {
          setUser({ uid: fbUser.uid, email, name: fbUser.displayName ?? email });
          setStatus('denied');
          return;
        }
      }
      setUser({ uid: fbUser.uid, email, name: fbUser.displayName ?? email });
      setStatus('ready');
    });
  }, []);

  const signIn = useCallback(async () => {
    if (!auth) return;
    setError('');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e: any) {
      if (e?.code === 'auth/popup-closed-by-user' || e?.code === 'auth/cancelled-popup-request') return;
      if (e?.code === 'auth/popup-blocked') setError('Браузер заблокував вікно входу. Дозвольте спливні вікна для цього сайту.');
      else if (e?.code === 'auth/unauthorized-domain') setError('Цю адресу сайту не додано до дозволених доменів у Firebase (Authentication → Налаштування → Авторизовані домени).');
      else setError('Не вдалося увійти. Спробуйте ще раз.');
    }
  }, []);

  const signOut = useCallback(async () => {
    if (auth) await fbSignOut(auth);
  }, []);

  const value = useMemo(() => ({ status, user, error, signIn, signOut }), [status, user, error, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
