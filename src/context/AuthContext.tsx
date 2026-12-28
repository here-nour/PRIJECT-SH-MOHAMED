import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { isAuthorizedAdminEmail } from '../config/admin';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  checkingAdmin: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void Promise.all([
      import('firebase/auth'),
      import('../lib/firebase'),
      import('../services/contentService'),
    ])
      .then(([{ onAuthStateChanged }, { auth }, { checkIsRegisteredAdmin }]) => {
        if (!active) return;
        unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
          if (!active) return;
          setUser(nextUser);
          setAuthError(null);

          if (!nextUser) {
            setIsAdmin(false);
            setCheckingAdmin(false);
            setAuthReady(true);
            return;
          }

          if (isAuthorizedAdminEmail(nextUser.email, nextUser.emailVerified)) {
            setIsAdmin(true);
            setCheckingAdmin(false);
            setAuthReady(true);
            return;
          }

          setCheckingAdmin(true);
          try {
            const registered = await checkIsRegisteredAdmin(nextUser.uid);
            if (!active) return;
            setIsAdmin(Boolean(registered && nextUser.emailVerified));
          } catch {
            if (!active) return;
            setIsAdmin(false);
          } finally {
            if (active) {
              setCheckingAdmin(false);
              setAuthReady(true);
            }
          }
        });
      })
      .catch(() => {
        if (active) {
          setIsAdmin(false);
          setCheckingAdmin(false);
          setAuthReady(true);
        }
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      const [{ signInWithPopup }, { auth, googleProvider }] = await Promise.all([
        import('firebase/auth'),
        import('../lib/firebase'),
      ]);
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.includes('popup-closed-by-user')) {
        return;
      }
      if (message.includes('popup-blocked')) {
        setAuthError('حظر المتصفح نافذة تسجيل الدخول. يرجى السماح بالنوافذ المنبثقة لهذا الموقع والمحاولة مجددًا.');
        return;
      }
      setAuthError('تعذّر إتمام تسجيل الدخول بحساب Google. يرجى المحاولة مرة أخرى.');
    }
  };

  const logout = async () => {
    setAuthError(null);
    try {
      const [{ signOut }, { auth }] = await Promise.all([
        import('firebase/auth'),
        import('../lib/firebase'),
      ]);
      await signOut(auth);
    } catch {
      setAuthError('تعذّر تسجيل الخروج حاليًا. يرجى المحاولة مرة أخرى.');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        checkingAdmin,
        authError,
        signInWithGoogle,
        logout,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
