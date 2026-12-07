import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

const BOOTSTRAPPED_ADMIN_EMAIL = 'mdfaysalvibecoder@gmail.com';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  idToken: string | null;
  userRole: 'Admin' | 'Editor' | 'Researcher' | 'AI Admin';
  signInWithGoogleSSO: () => Promise<boolean>;
  signOutSSO: () => Promise<void>;
  refreshSsoToken: () => Promise<string | null>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function syncUserProfileToFirestore(user: User): Promise<'Admin' | 'Editor' | 'Researcher' | 'AI Admin'> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const safeDisplayName = (user.displayName || user.email?.split('@')[0] || 'Editorial User').slice(0, 120);
  const safeEmail = (user.email || '').slice(0, 254);
  const safePhoto = (user.photoURL || '').slice(0, 512);
  const defaultRole: 'Admin' | 'Editor' =
    user.emailVerified && safeEmail.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL ? 'Admin' : 'Editor';

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        email: safeEmail,
        displayName: safeDisplayName,
        role: defaultRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safePhoto) {
        payload.photoURL = safePhoto;
      }
      await setDoc(userRef, payload);
      return defaultRole;
    }

    const existingData = snap.data() as { role?: 'Admin' | 'Editor' | 'Researcher' | 'AI Admin' };
    const updatePayload: Record<string, unknown> = {
      displayName: safeDisplayName,
      updatedAt: serverTimestamp(),
    };
    if (safePhoto) {
      updatePayload.photoURL = safePhoto;
    }
    await updateDoc(userRef, updatePayload);
    return existingData.role || defaultRole;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  // Keep ID token strictly in React memory (never persisted to localStorage)
  const [idToken, setIdToken] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<'Admin' | 'Editor' | 'Researcher' | 'AI Admin'>('Editor');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const token = await nextUser.getIdToken();
          setIdToken(token);
        } catch {
          setIdToken(null);
        }

        if (nextUser.emailVerified && nextUser.email) {
          try {
            const syncedRole = await syncUserProfileToFirestore(nextUser);
            setUserRole(syncedRole);
          } catch (err) {
            console.warn('User profile sync skipped:', err);
          }
        }
      } else {
        setIdToken(null);
        setUserRole('Editor');
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogleSSO = async (): Promise<boolean> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const token = await result.user.getIdToken();
      setIdToken(token);
      return true;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        setAuthError('Browser blocked the Google SSO popup. Please allow popups for this site and try again.');
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Google SSO sign-in was cancelled before completion.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('This domain is not authorized in Firebase Authentication settings yet.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google SSO sign-in failed.');
      }
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const signOutSSO = async (): Promise<void> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setIdToken(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out right now.');
    } finally {
      setAuthLoading(false);
    }
  };

  const refreshSsoToken = async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    try {
      const freshToken = await auth.currentUser.getIdToken(true);
      setIdToken(freshToken);
      return freshToken;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to refresh SSO session.');
      return null;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authLoading,
        authError,
        idToken,
        userRole,
        signInWithGoogleSSO,
        signOutSSO,
        refreshSsoToken,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
