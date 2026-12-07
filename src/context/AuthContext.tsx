import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  onIdTokenChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  firebaseSsoConfig,
  FirestoreConnectionState,
  getFirestoreConnectionState,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
  subscribeFirestoreConnection,
  testConnection,
} from '../lib/firebase';

const BOOTSTRAPPED_ADMIN_EMAIL = 'mdfaysalvibecoder@gmail.com';
const MAX_SSO_LOGS = 100;

export type SsoLogLevel = 'info' | 'success' | 'warning' | 'error';

export type SsoLogEvent =
  | 'INIT'
  | 'AUTH_STATE'
  | 'SIGN_IN_ATTEMPT'
  | 'SIGN_IN_SUCCESS'
  | 'SIGN_IN_ERROR'
  | 'TOKEN_REFRESH'
  | 'PROFILE_SYNC'
  | 'SIGN_OUT'
  | 'CONFIG_CHECK';

export interface SsoAuthLogEntry {
  id: string;
  timestamp: string;
  level: SsoLogLevel;
  event: SsoLogEvent;
  message: string;
  code?: string;
  actorEmail?: string | null;
  detail?: string;
}

export interface SsoConfigIssue {
  id: string;
  severity: 'error' | 'warning';
  code: string;
  source: 'client' | 'server' | 'auth' | 'firestore';
  title: string;
  detail: string;
  remediation: string;
}

export interface SsoTokenMetadata {
  authTime: string;
  issuedAtTime: string;
  expirationTime: string;
  signInProvider: string | null;
  emailVerified: boolean;
  uid: string;
}

export interface BackendSsoStatus {
  ok: boolean;
  ssoConfigured: boolean;
  databaseConfigured: boolean;
  appUrlConfigured: boolean;
  geminiConfigured: boolean;
  ssoAllowedDomains: string[];
  configIssues: Array<{
    code: string;
    severity: 'error' | 'warning';
    title: string;
    detail: string;
    remediation: string;
  }>;
  checkedAt: string;
  latencyMs: number;
  error?: string;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  lastAuthErrorCode: string | null;
  idToken: string | null;
  tokenMeta: SsoTokenMetadata | null;
  userRole: 'Admin' | 'Editor' | 'Researcher' | 'AI Admin';
  ssoLogs: SsoAuthLogEntry[];
  configIssues: SsoConfigIssue[];
  firestoreConnection: FirestoreConnectionState;
  backendSsoStatus: BackendSsoStatus | null;
  checkingDiagnostics: boolean;
  signInWithGoogleSSO: () => Promise<boolean>;
  signOutSSO: () => Promise<void>;
  refreshSsoToken: () => Promise<string | null>;
  runSsoDiagnostics: (options?: { silent?: boolean; checkFirestore?: boolean }) => Promise<void>;
  clearSsoLogs: () => void;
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
  const [lastAuthErrorCode, setLastAuthErrorCode] = useState<string | null>(null);
  // Keep ID token strictly in React memory (never persisted to localStorage)
  const [idToken, setIdToken] = useState<string | null>(null);
  const [tokenMeta, setTokenMeta] = useState<SsoTokenMetadata | null>(null);
  const [userRole, setUserRole] = useState<'Admin' | 'Editor' | 'Researcher' | 'AI Admin'>('Editor');
  const [firestoreConnection, setFirestoreConnection] = useState<FirestoreConnectionState>(
    getFirestoreConnectionState()
  );
  const [backendSsoStatus, setBackendSsoStatus] = useState<BackendSsoStatus | null>(null);
  const [checkingDiagnostics, setCheckingDiagnostics] = useState(false);

  const logCounterRef = useRef(1);
  const [ssoLogs, setSsoLogs] = useState<SsoAuthLogEntry[]>(() => [
    {
      id: `sso-log-init-${Date.now()}`,
      timestamp: new Date().toISOString(),
      level: 'info',
      event: 'INIT',
      message: 'Google SSO authentication monitor initialized.',
      detail: `Auth domain: ${firebaseSsoConfig.authDomain || 'Unconfigured'}`,
    },
  ]);

  const appendLog = useCallback(
    (entry: Omit<SsoAuthLogEntry, 'id' | 'timestamp'>) => {
      const nextEntry: SsoAuthLogEntry = {
        ...entry,
        id: `sso-log-${Date.now()}-${logCounterRef.current++}`,
        timestamp: new Date().toISOString(),
      };
      setSsoLogs((prev) => [nextEntry, ...prev].slice(0, MAX_SSO_LOGS));
    },
    []
  );

  const readTokenMetadata = useCallback(async (targetUser: User): Promise<void> => {
    try {
      const [token, result] = await Promise.all([
        targetUser.getIdToken(),
        targetUser.getIdTokenResult(),
      ]);
      setIdToken(token);
      setTokenMeta({
        authTime: result.authTime,
        issuedAtTime: result.issuedAtTime,
        expirationTime: result.expirationTime,
        signInProvider: result.signInProvider,
        emailVerified: targetUser.emailVerified,
        uid: targetUser.uid,
      });
    } catch (err) {
      setIdToken(null);
      setTokenMeta(null);
      appendLog({
        level: 'error',
        event: 'TOKEN_REFRESH',
        message: 'Failed to inspect Google SSO ID token claims.',
        code: (err as { code?: string })?.code,
        actorEmail: targetUser.email,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }, [appendLog]);

  const runSsoDiagnostics = useCallback(
    async (options?: { silent?: boolean; checkFirestore?: boolean }) => {
      const silent = Boolean(options?.silent);
      const checkFirestore = Boolean(options?.checkFirestore);
      if (!silent) {
        setCheckingDiagnostics(true);
      }

      const start = performance.now();
      try {
        const res = await fetch('/api/config/status', { cache: 'no-store' });
        const latencyMs = Math.round(performance.now() - start);
        if (!res.ok) {
          const errStatus: BackendSsoStatus = {
            ok: false,
            ssoConfigured: false,
            databaseConfigured: false,
            appUrlConfigured: false,
            geminiConfigured: false,
            ssoAllowedDomains: [],
            configIssues: [
              {
                code: `HTTP_${res.status}`,
                severity: 'error',
                title: 'Backend SSO config endpoint returned an error',
                detail: `GET /api/config/status responded with HTTP ${res.status}.`,
                remediation: 'Verify Express server health and inspect server logs.',
              },
            ],
            checkedAt: new Date().toISOString(),
            latencyMs,
            error: `HTTP ${res.status}`,
          };
          setBackendSsoStatus(errStatus);
          if (!silent) {
            appendLog({
              level: 'error',
              event: 'CONFIG_CHECK',
              message: `Backend SSO status check failed (HTTP ${res.status}).`,
              code: `HTTP_${res.status}`,
              detail: `Latency: ${latencyMs}ms`,
            });
          }
        } else {
          const payload = (await res.json()) as {
            ok?: boolean;
            ssoConfigured?: boolean;
            databaseConfigured?: boolean;
            appUrlConfigured?: boolean;
            geminiConfigured?: boolean;
            ssoAllowedDomains?: string[];
            configIssues?: BackendSsoStatus['configIssues'];
          };
          const nextStatus: BackendSsoStatus = {
            ok: Boolean(payload.ok),
            ssoConfigured: Boolean(payload.ssoConfigured),
            databaseConfigured: Boolean(payload.databaseConfigured),
            appUrlConfigured: Boolean(payload.appUrlConfigured),
            geminiConfigured: Boolean(payload.geminiConfigured),
            ssoAllowedDomains: Array.isArray(payload.ssoAllowedDomains) ? payload.ssoAllowedDomains : [],
            configIssues: Array.isArray(payload.configIssues) ? payload.configIssues : [],
            checkedAt: new Date().toISOString(),
            latencyMs,
          };
          setBackendSsoStatus(nextStatus);

          if (checkFirestore) {
            await testConnection();
          }

          if (auth.currentUser) {
            await readTokenMetadata(auth.currentUser);
          }

          if (!silent) {
            const issueCount = nextStatus.configIssues.length;
            appendLog({
              level: issueCount > 0 ? 'warning' : 'success',
              event: 'CONFIG_CHECK',
              message:
                issueCount > 0
                  ? `Live SSO check completed with ${issueCount} configuration notice(s).`
                  : 'Live SSO configuration check passed.',
              actorEmail: auth.currentUser?.email || null,
              detail: `Backend latency ${latencyMs}ms · SSO ${
                nextStatus.ssoConfigured ? 'configured' : 'incomplete'
              } · DB ${nextStatus.databaseConfigured ? 'ready' : 'pending'}`,
            });
          }
        }
      } catch (err) {
        const latencyMs = Math.round(performance.now() - start);
        const msg = err instanceof Error ? err.message : 'Network error';
        setBackendSsoStatus({
          ok: false,
          ssoConfigured: false,
          databaseConfigured: false,
          appUrlConfigured: false,
          geminiConfigured: false,
          ssoAllowedDomains: [],
          configIssues: [
            {
              code: 'BACKEND_UNREACHABLE',
              severity: 'error',
              title: 'Unable to reach /api/config/status',
              detail: msg,
              remediation: 'Confirm the Node/Express server is running on port 3000.',
            },
          ],
          checkedAt: new Date().toISOString(),
          latencyMs,
          error: msg,
        });
        if (!silent) {
          appendLog({
            level: 'error',
            event: 'CONFIG_CHECK',
            message: 'Unable to reach backend SSO status endpoint.',
            code: 'BACKEND_UNREACHABLE',
            detail: msg,
          });
        }
      } finally {
        if (!silent) {
          setCheckingDiagnostics(false);
        }
      }
    },
    [appendLog, readTokenMetadata]
  );

  useEffect(() => {
    const unsubConn = subscribeFirestoreConnection((nextConn) => {
      setFirestoreConnection(nextConn);
      if (nextConn.status === 'offline' || nextConn.status === 'error') {
        appendLog({
          level: 'error',
          event: 'CONFIG_CHECK',
          message: 'Firestore connectivity issue detected during probe.',
          code: nextConn.status === 'offline' ? 'FIRESTORE_OFFLINE' : 'FIRESTORE_ERROR',
          detail: nextConn.error || undefined,
        });
      }
    });
    return () => unsubConn();
  }, [appendLog]);

  useEffect(() => {
    void runSsoDiagnostics({ silent: true });
  }, [runSsoDiagnostics]);

  useEffect(() => {
    let lastUid: string | null = null;
    const unsubscribeAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await readTokenMetadata(nextUser);

        if (lastUid !== nextUser.uid) {
          lastUid = nextUser.uid;
          appendLog({
            level: 'success',
            event: 'AUTH_STATE',
            message: `Google SSO session active for ${nextUser.email || nextUser.uid}.`,
            actorEmail: nextUser.email,
            detail: `Email verified: ${nextUser.emailVerified ? 'Yes' : 'No'} · Provider: ${
              nextUser.providerData[0]?.providerId || 'google.com'
            }`,
          });
        }

        if (nextUser.emailVerified && nextUser.email) {
          try {
            const syncedRole = await syncUserProfileToFirestore(nextUser);
            setUserRole(syncedRole);
            appendLog({
              level: 'info',
              event: 'PROFILE_SYNC',
              message: `Synced verified profile to Firestore (role: ${syncedRole}).`,
              actorEmail: nextUser.email,
              detail: `Document path: users/${nextUser.uid}`,
            });
          } catch (err) {
            const detail = err instanceof Error ? err.message : String(err);
            console.warn('User profile sync skipped:', err);
            appendLog({
              level: 'warning',
              event: 'PROFILE_SYNC',
              message: 'Profile sync to Firestore was skipped or rejected.',
              code: 'FIRESTORE_PROFILE_SYNC',
              actorEmail: nextUser.email,
              detail: detail.slice(0, 260),
            });
          }
        } else {
          appendLog({
            level: 'warning',
            event: 'AUTH_STATE',
            message: 'Signed-in Google account does not have a verified email flag.',
            code: 'EMAIL_UNVERIFIED',
            actorEmail: nextUser.email,
            detail: 'Workspace writes require a verified Google email address.',
          });
        }
      } else {
        if (lastUid !== null) {
          appendLog({
            level: 'info',
            event: 'AUTH_STATE',
            message: 'No active Google SSO session (signed out).',
          });
          lastUid = null;
        }
        setIdToken(null);
        setTokenMeta(null);
        setUserRole('Editor');
      }
      setAuthReady(true);
    });

    const unsubscribeToken = onIdTokenChanged(auth, (nextUser) => {
      if (nextUser) {
        void readTokenMetadata(nextUser);
      } else {
        setIdToken(null);
        setTokenMeta(null);
      }
    });

    return () => {
      unsubscribeAuth();
      unsubscribeToken();
    };
  }, [appendLog, readTokenMetadata]);

  const signInWithGoogleSSO = async (): Promise<boolean> => {
    setAuthLoading(true);
    setAuthError(null);
    setLastAuthErrorCode(null);
    appendLog({
      level: 'info',
      event: 'SIGN_IN_ATTEMPT',
      message: 'Initiated Google SSO popup authentication flow.',
      detail: `Origin: ${typeof window !== 'undefined' ? window.location.origin : 'unknown'}`,
    });
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      await readTokenMetadata(result.user);
      appendLog({
        level: 'success',
        event: 'SIGN_IN_SUCCESS',
        message: `Google SSO sign-in succeeded for ${result.user.email || result.user.uid}.`,
        actorEmail: result.user.email,
        detail: `UID: ${result.user.uid}`,
      });
      return true;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || 'auth/unknown';
      setLastAuthErrorCode(code);
      let friendly = err instanceof Error ? err.message : 'Google SSO sign-in failed.';
      if (code === 'auth/popup-blocked') {
        friendly = 'Browser blocked the Google SSO popup. Please allow popups for this site and try again.';
      } else if (code === 'auth/popup-closed-by-user') {
        friendly = 'Google SSO sign-in was cancelled before completion.';
      } else if (code === 'auth/unauthorized-domain') {
        friendly = 'This domain is not authorized in Firebase Authentication settings yet.';
      }
      setAuthError(friendly);
      appendLog({
        level: code === 'auth/popup-closed-by-user' ? 'warning' : 'error',
        event: 'SIGN_IN_ERROR',
        message: friendly,
        code,
        detail: err instanceof Error ? err.message : String(err),
      });
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const signOutSSO = async (): Promise<void> => {
    const previousEmail = auth.currentUser?.email || null;
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setIdToken(null);
      setTokenMeta(null);
      appendLog({
        level: 'info',
        event: 'SIGN_OUT',
        message: `Signed out from Google SSO${previousEmail ? ` (${previousEmail})` : ''}.`,
        actorEmail: previousEmail,
      });
    } catch (err) {
      const code = (err as { code?: string })?.code || 'auth/sign-out-failed';
      const msg = err instanceof Error ? err.message : 'Unable to sign out right now.';
      setLastAuthErrorCode(code);
      setAuthError(msg);
      appendLog({
        level: 'error',
        event: 'SIGN_OUT',
        message: msg,
        code,
        actorEmail: previousEmail,
      });
    } finally {
      setAuthLoading(false);
    }
  };

  const refreshSsoToken = async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    const actorEmail = auth.currentUser.email;
    try {
      const freshToken = await auth.currentUser.getIdToken(true);
      await readTokenMetadata(auth.currentUser);
      setIdToken(freshToken);
      setAuthError(null);
      setLastAuthErrorCode(null);
      appendLog({
        level: 'success',
        event: 'TOKEN_REFRESH',
        message: 'Force-refreshed Google SSO ID token in memory.',
        actorEmail,
        detail: 'Token verified and stored strictly in React memory.',
      });
      return freshToken;
    } catch (err) {
      const code = (err as { code?: string })?.code || 'auth/token-refresh-failed';
      const msg = err instanceof Error ? err.message : 'Unable to refresh SSO session.';
      setLastAuthErrorCode(code);
      setAuthError(msg);
      appendLog({
        level: 'error',
        event: 'TOKEN_REFRESH',
        message: msg,
        code,
        actorEmail,
      });
      return null;
    }
  };

  const clearSsoLogs = useCallback(() => {
    setSsoLogs([
      {
        id: `sso-log-clear-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: 'info',
        event: 'INIT',
        message: 'Session SSO log buffer cleared.',
      },
    ]);
  }, []);

  const configIssues = useMemo<SsoConfigIssue[]>(() => {
    const issues: SsoConfigIssue[] = [];

    if (!firebaseSsoConfig.projectId || firebaseSsoConfig.projectId === 'remixed-project-id') {
      issues.push({
        id: 'client-project-id',
        severity: 'error',
        code: 'CLIENT_INVALID_PROJECT_ID',
        source: 'client',
        title: 'Firebase Project ID missing in client bundle',
        detail: 'The client SDK loaded an empty or placeholder projectId.',
        remediation: 'Verify firebase-applet-config.json contains a valid projectId.',
      });
    }

    if (!firebaseSsoConfig.authDomain) {
      issues.push({
        id: 'client-auth-domain',
        severity: 'error',
        code: 'CLIENT_MISSING_AUTH_DOMAIN',
        source: 'client',
        title: 'Firebase Auth Domain missing',
        detail: 'Google SSO popups require authDomain to be configured.',
        remediation: 'Verify authDomain in firebase-applet-config.json.',
      });
    }

    if (!firebaseSsoConfig.oAuthClientId) {
      issues.push({
        id: 'client-oauth-client-id',
        severity: 'error',
        code: 'CLIENT_MISSING_OAUTH_CLIENT',
        source: 'client',
        title: 'Google OAuth Client ID missing',
        detail: 'No OAuth client ID was found in firebase-applet-config.json.',
        remediation: 'Check Google Sign-In configuration in Firebase Authentication.',
      });
    }

    if (typeof window !== 'undefined') {
      const isSecureOrigin =
        window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      if (!isSecureOrigin) {
        issues.push({
          id: 'client-insecure-origin',
          severity: 'warning',
          code: 'INSECURE_ORIGIN',
          source: 'client',
          title: 'Non-HTTPS origin detected',
          detail: `Current origin is ${window.location.origin}. Google SSO popups require HTTPS outside localhost.`,
          remediation: 'Serve the application over HTTPS for reliable OAuth popup handshakes.',
        });
      }
    }

    if (firestoreConnection.status === 'offline' || firestoreConnection.status === 'error') {
      issues.push({
        id: 'firestore-conn',
        severity: 'error',
        code: firestoreConnection.status === 'offline' ? 'FIRESTORE_OFFLINE' : 'FIRESTORE_ERROR',
        source: 'firestore',
        title: 'Firestore persistence connectivity error',
        detail: firestoreConnection.error || 'Unable to verify Firestore connection.',
        remediation: 'Confirm firestoreDatabaseId matches the provisioned Firestore instance and network access is open.',
      });
    }

    if (backendSsoStatus?.configIssues?.length) {
      backendSsoStatus.configIssues.forEach((srvIssue, idx) => {
        issues.push({
          id: `server-${srvIssue.code}-${idx}`,
          severity: srvIssue.severity,
          code: srvIssue.code,
          source: 'server',
          title: srvIssue.title,
          detail: srvIssue.detail,
          remediation: srvIssue.remediation,
        });
      });
    }

    if (authError && lastAuthErrorCode && lastAuthErrorCode !== 'auth/popup-closed-by-user') {
      let remediation = 'Review the error details in the live log stream and retry Google SSO sign-in.';
      if (lastAuthErrorCode === 'auth/unauthorized-domain') {
        remediation = `Add "${
          typeof window !== 'undefined' ? window.location.hostname : 'this domain'
        }" to Firebase Console → Authentication → Settings → Authorized domains.`;
      } else if (lastAuthErrorCode === 'auth/popup-blocked') {
        remediation = 'Allow browser popups for this origin so the Google OAuth window can open.';
      }
      issues.push({
        id: `auth-${lastAuthErrorCode}`,
        severity: 'error',
        code: lastAuthErrorCode,
        source: 'auth',
        title: 'Active Google SSO authentication error',
        detail: authError,
        remediation,
      });
    }

    if (user && !user.emailVerified) {
      issues.push({
        id: 'auth-email-unverified',
        severity: 'warning',
        code: 'EMAIL_NOT_VERIFIED',
        source: 'auth',
        title: 'Signed-in Google account email is not verified',
        detail: `${user.email || user.uid} does not have email_verified=true on its ID token.`,
        remediation: 'Use a verified Google account so Firestore profile and workspace rules allow writes.',
      });
    }

    if (
      user?.email &&
      backendSsoStatus?.ssoAllowedDomains &&
      backendSsoStatus.ssoAllowedDomains.length > 0
    ) {
      const domain = user.email.split('@')[1]?.toLowerCase() || '';
      if (domain && !backendSsoStatus.ssoAllowedDomains.includes(domain)) {
        issues.push({
          id: 'sso-domain-policy',
          severity: 'warning',
          code: 'SSO_DOMAIN_NOT_ALLOWLISTED',
          source: 'auth',
          title: 'Signed-in account outside SSO_ALLOWED_DOMAINS',
          detail: `Account domain "${domain}" is not in configured SSO_ALLOWED_DOMAINS (${backendSsoStatus.ssoAllowedDomains.join(', ')}).`,
          remediation: 'Add this domain to SSO_ALLOWED_DOMAINS or sign in with an approved workspace account.',
        });
      }
    }

    return issues;
  }, [authError, backendSsoStatus, firestoreConnection, lastAuthErrorCode, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authLoading,
        authError,
        lastAuthErrorCode,
        idToken,
        tokenMeta,
        userRole,
        ssoLogs,
        configIssues,
        firestoreConnection,
        backendSsoStatus,
        checkingDiagnostics,
        signInWithGoogleSSO,
        signOutSSO,
        refreshSsoToken,
        runSsoDiagnostics,
        clearSsoLogs,
        clearAuthError: () => {
          setAuthError(null);
          setLastAuthErrorCode(null);
        },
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
