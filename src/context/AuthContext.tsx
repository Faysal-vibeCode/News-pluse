import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, clearLegacyFirebaseCache, firebaseSsoConfig, googleAuthProvider, type FirestoreConnectionState } from '../lib/firebase';
import { SESSION_CHANGE_EVENT, sessionFetch } from '../lib/sessionApi';
import type { NewsroomRole, SessionInfo, SessionUser } from '../types/session';

export type SsoLogLevel = 'info' | 'success' | 'warning' | 'error';
export type SsoLogEvent = 'INIT' | 'AUTH_STATE' | 'SIGN_IN_ATTEMPT' | 'SIGN_IN_SUCCESS' | 'SIGN_IN_ERROR' |
  'SESSION_CHECK' | 'PROFILE_SYNC' | 'SIGN_OUT' | 'CONFIG_CHECK';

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

export interface BackendSsoStatus {
  ok: boolean;
  ssoConfigured: boolean;
  databaseConfigured: boolean;
  appUrlConfigured: boolean;
  geminiConfigured: boolean;
  ssoAllowedDomains: string[];
  configIssues: Array<Omit<SsoConfigIssue, 'id' | 'source'>>;
  checkedAt: string;
  latencyMs: number;
  error?: string;
}

interface AuthContextValue {
  user: SessionUser | null;
  userRole: NewsroomRole;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  lastAuthErrorCode: string | null;
  tokenMeta: (Pick<SessionInfo, 'authTime' | 'issuedAtTime' | 'expirationTime'> & {
    signInProvider: string;
    emailVerified: boolean;
    uid: string;
  }) | null;
  ssoLogs: SsoAuthLogEntry[];
  configIssues: SsoConfigIssue[];
  firestoreConnection: FirestoreConnectionState;
  backendSsoStatus: BackendSsoStatus | null;
  checkingDiagnostics: boolean;
  signInWithGoogleSSO: () => Promise<boolean>;
  signOutSSO: () => Promise<boolean>;
  verifySsoSession: () => Promise<boolean>;
  runSsoDiagnostics: (options?: { silent?: boolean; checkFirestore?: boolean }) => Promise<void>;
  clearSsoLogs: () => void;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const SIGN_IN_ERROR = 'Sign-in failed. Sign in with an authorized Google account and try again.';
const CHANNEL_NAME = 'newspulse-session-v2';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [lastAuthErrorCode, setLastAuthErrorCode] = useState<string | null>(null);
  const [ssoLogs, setSsoLogs] = useState<SsoAuthLogEntry[]>([]);
  const [backendSsoStatus, setBackendSsoStatus] = useState<BackendSsoStatus | null>(null);
  const [checkingDiagnostics, setCheckingDiagnostics] = useState(false);
  const [firestoreConnection, setFirestoreConnection] = useState<FirestoreConnectionState>({
    status: 'checking', error: null, checkedAt: null,
  });

  const sessionRef = useRef<SessionInfo | null>(null);
  const requestEpoch = useRef(0);
  const logCounter = useRef(0);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const appendLog = useCallback((entry: Omit<SsoAuthLogEntry, 'id' | 'timestamp'>) => {
    const log = { ...entry, id: String(++logCounter.current), timestamp: new Date().toISOString() };
    setSsoLogs((previous) => [log, ...previous].slice(0, 100));
  }, []);

  const applySession = useCallback((next: SessionInfo | null) => {
    const previous = sessionRef.current;
    if (previous?.user.uid !== next?.user.uid || previous?.role !== next?.role) {
      setSsoLogs([]);
      setBackendSsoStatus(null);
      setAuthError(null);
      setLastAuthErrorCode(null);
    }
    sessionRef.current = next;
    setSession(next);
  }, []);

  const readSession = useCallback(async (): Promise<boolean> => {
    const epoch = ++requestEpoch.current;
    try {
      const response = await sessionFetch('/api/session', { notifyExpiry: false });
      const next = response.ok ? await response.json() as SessionInfo : null;
      if (epoch !== requestEpoch.current) return false;
      if (response.ok || response.status === 401) applySession(next);
      if (next) {
        setFirestoreConnection({ status: 'connected', error: null, checkedAt: new Date().toISOString() });
        return true;
      }
      setFirestoreConnection({
        status: response.status === 401 ? 'checking' : 'error',
        error: response.status === 401 ? null : 'The session service is unavailable.',
        checkedAt: new Date().toISOString(),
      });
    } catch {
      if (epoch === requestEpoch.current) {
        setFirestoreConnection({ status: 'offline', error: 'Unable to reach the session service.', checkedAt: new Date().toISOString() });
      }
    } finally {
      if (epoch === requestEpoch.current) setAuthReady(true);
    }
    return false;
  }, [applySession]);

  useEffect(() => {
    clearLegacyFirebaseCache();
    void readSession();
    const syncSession = () => { void readSession(); };
    if (typeof BroadcastChannel !== 'undefined') {
      channelRef.current = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current.onmessage = syncSession;
    }
    window.addEventListener(SESSION_CHANGE_EVENT, syncSession);
    window.addEventListener('focus', syncSession);
    return () => {
      requestEpoch.current++;
      channelRef.current?.close();
      channelRef.current = null;
      window.removeEventListener(SESSION_CHANGE_EVENT, syncSession);
      window.removeEventListener('focus', syncSession);
    };
  }, [readSession]);

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => applySession(null), Math.max(0, Date.parse(session.expirationTime) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [applySession, session?.expirationTime]);

  const runSsoDiagnostics = useCallback(async (options?: { silent?: boolean; checkFirestore?: boolean }) => {
    const started = performance.now();
    if (!options?.silent) setCheckingDiagnostics(true);
    const actor = sessionRef.current;
    try {
      if (options?.checkFirestore) await readSession();
      const active = sessionRef.current;
      const path = active?.adminApiPrefix ? active.adminApiPrefix + '/config/status' : '/api/config/status';
      const response = await sessionFetch(path, { notifyExpiry: false });
      const data = response.ok ? await response.json() as Partial<BackendSsoStatus> : {};
      if (sessionRef.current?.user.uid !== active?.user.uid || sessionRef.current?.role !== active?.role) return;
      setBackendSsoStatus({
        ok: response.ok && Boolean(data.ok),
        geminiConfigured: Boolean(data.geminiConfigured),
        ssoConfigured: Boolean(data.ssoConfigured),
        databaseConfigured: Boolean(data.databaseConfigured),
        appUrlConfigured: Boolean(data.appUrlConfigured),
        ssoAllowedDomains: data.ssoAllowedDomains ?? [],
        configIssues: data.configIssues ?? [],
        checkedAt: new Date().toISOString(),
        latencyMs: Math.round(performance.now() - started),
        error: response.ok ? undefined : 'Diagnostics unavailable.',
      });
      if (!options?.silent && actor?.user.uid === active?.user.uid) {
        appendLog({
          level: response.ok ? 'info' : 'warning',
          event: 'CONFIG_CHECK',
          message: response.ok ? 'Newsroom configuration checked.' : 'Unable to check newsroom configuration.',
        });
      }
    } catch {
      if (sessionRef.current?.user.uid === actor?.user.uid) {
        setBackendSsoStatus(null);
        if (!options?.silent) appendLog({ level: 'warning', event: 'CONFIG_CHECK', message: 'Unable to reach the diagnostics service.' });
      }
    } finally {
      if (!options?.silent) setCheckingDiagnostics(false);
    }
  }, [appendLog, readSession]);

  useEffect(() => { void runSsoDiagnostics({ silent: true }); }, [runSsoDiagnostics, session?.user.uid, session?.role]);

  const signInWithGoogleSSO = async (): Promise<boolean> => {
    setAuthLoading(true);
    setAuthError(null);
    setLastAuthErrorCode(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      const response = await sessionFetch('/api/session/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }), notifyExpiry: false,
      });
      if (!response.ok) throw new Error(SIGN_IN_ERROR);
      const next = await response.json() as SessionInfo;
      requestEpoch.current++;
      applySession(next);
      setAuthReady(true);
      setFirestoreConnection({ status: 'connected', error: null, checkedAt: new Date().toISOString() });
      appendLog({ level: 'success', event: 'SIGN_IN_SUCCESS', message: 'Google sign-in verified. Newsroom session established.' });
      channelRef.current?.postMessage('changed');
      return true;
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      const browserCode = code === 'auth/popup-blocked' || code === 'auth/popup-closed-by-user' ? code : 'sign-in-failed';
      const message = browserCode === 'auth/popup-blocked' ? 'Allow popups for this site and try again.'
        : browserCode === 'auth/popup-closed-by-user' ? 'Sign-in was cancelled.' : SIGN_IN_ERROR;
      setLastAuthErrorCode(browserCode);
      setAuthError(message);
      appendLog({ level: 'warning', event: 'SIGN_IN_ERROR', message, code: browserCode });
      return false;
    } finally {
      await signOut(auth).catch(() => undefined);
      setAuthLoading(false);
    }
  };

  const signOutSSO = async (): Promise<boolean> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const response = await sessionFetch('/api/session/logout', { method: 'POST', notifyExpiry: false });
      if (!response.ok) throw new Error('Logout unavailable');
      requestEpoch.current++;
      applySession(null);
      setFirestoreConnection({ status: 'checking', error: null, checkedAt: null });
      channelRef.current?.postMessage('changed');
      return true;
    } catch {
      setAuthError('Unable to sign out. Try again.');
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const verifySsoSession = async () => {
    const active = await readSession();
    if (active) appendLog({ level: 'success', event: 'SESSION_CHECK', message: 'Active newsroom session verified.' });
    return active;
  };

  const configIssues = useMemo<SsoConfigIssue[]>(() => {
    const issues: SsoConfigIssue[] = [];
    if (!firebaseSsoConfig.projectId || !firebaseSsoConfig.authDomain) {
      issues.push({
        id: 'client-firebase', severity: 'error', code: 'FIREBASE_CONFIG', source: 'client',
        title: 'Firebase Web configuration is incomplete',
        detail: 'Google sign-in requires a Firebase project ID and authentication domain.',
        remediation: 'Verify the Firebase web app configuration.',
      });
    }
    if (firestoreConnection.error) {
      issues.push({
        id: 'session-storage', severity: 'error', code: 'SESSION_STORAGE', source: 'firestore',
        title: 'Newsroom session service unavailable',
        detail: firestoreConnection.error, remediation: 'Check Express and server-side Firebase connectivity.',
      });
    }
    for (const issue of backendSsoStatus?.configIssues ?? []) {
      issues.push({ ...issue, id: issue.code, source: 'server' });
    }
    return issues;
  }, [backendSsoStatus, firestoreConnection.error]);

  const tokenMeta = session && {
    authTime: session.authTime, issuedAtTime: session.issuedAtTime, expirationTime: session.expirationTime,
    signInProvider: 'google.com', emailVerified: session.user.emailVerified, uid: session.user.uid,
  };

  return (
    <AuthContext.Provider value={{
      user: session?.user ?? null, userRole: session?.role ?? 'Editor',
      authReady, authLoading, authError, lastAuthErrorCode, tokenMeta, ssoLogs, configIssues,
      firestoreConnection, backendSsoStatus, checkingDiagnostics, signInWithGoogleSSO, signOutSSO,
      verifySsoSession, runSsoDiagnostics, clearSsoLogs: () => setSsoLogs([]),
      clearAuthError: () => { setAuthError(null); setLastAuthErrorCode(null); },
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
