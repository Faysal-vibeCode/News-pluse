import React, { useEffect, useMemo, useState } from 'react';
import { SsoLogLevel, useAuth } from '../context/AuthContext';
import { firebaseSsoConfig } from '../lib/firebase';

type LogFilter = 'all' | SsoLogLevel;

function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

function formatCountdown(targetIso: string | undefined, nowMs: number): string {
  if (!targetIso) return 'No active token';
  const diffSec = Math.floor((new Date(targetIso).getTime() - nowMs) / 1000);
  if (Number.isNaN(diffSec)) return 'Unknown';
  if (diffSec <= 0) return 'Expired (auto-refreshing)';
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s remaining`;
}

function formatRelativeSeconds(iso: string | undefined, nowMs: number): string {
  if (!iso) return 'Pending';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (Number.isNaN(diffSec)) return 'Just now';
  if (diffSec < 3) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  return `${mins}m ago`;
}

export const GoogleSsoMonitorView: React.FC = () => {
  const {
    user,
    authReady,
    authLoading,
    authError,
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
    clearAuthError,
  } = useAuth();

  const [autoMonitor, setAutoMonitor] = useState(true);
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Local 1-second clock for live token countdown and relative timestamps (no network calls)
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Periodic lightweight backend config probe when live monitoring is active (zero Firestore reads)
  useEffect(() => {
    void runSsoDiagnostics({ silent: true, checkFirestore: false });
    if (!autoMonitor) return;
    const interval = window.setInterval(() => {
      void runSsoDiagnostics({ silent: true, checkFirestore: false });
    }, 15000);
    return () => window.clearInterval(interval);
  }, [autoMonitor, runSsoDiagnostics]);

  const errorCount = useMemo(
    () => configIssues.filter((item) => item.severity === 'error').length,
    [configIssues]
  );
  const warningCount = useMemo(
    () => configIssues.filter((item) => item.severity === 'warning').length,
    [configIssues]
  );

  const sortedIssues = useMemo(
    () =>
      [...configIssues].sort((a, b) => {
        if (a.severity === b.severity) return 0;
        return a.severity === 'error' ? -1 : 1;
      }),
    [configIssues]
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ssoLogs.filter((entry) => {
      if (logFilter !== 'all' && entry.level !== logFilter) return false;
      if (!q) return true;
      return (
        entry.message.toLowerCase().includes(q) ||
        entry.event.toLowerCase().includes(q) ||
        (entry.code || '').toLowerCase().includes(q) ||
        (entry.actorEmail || '').toLowerCase().includes(q) ||
        (entry.detail || '').toLowerCase().includes(q)
      );
    });
  }, [logFilter, searchQuery, ssoLogs]);

  const handleExportLogs = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      authState: user
        ? {
            authenticated: true,
            email: user.email,
            emailVerified: user.emailVerified,
            role: userRole,
            provider: tokenMeta?.signInProvider || 'google.com',
            tokenExpiration: tokenMeta?.expirationTime || null,
          }
        : { authenticated: false },
      configuration: {
        projectId: firebaseSsoConfig.projectId,
        authDomain: firebaseSsoConfig.authDomain,
        firestoreDatabaseId: firebaseSsoConfig.firestoreDatabaseId,
        oAuthClientConfigured: Boolean(firebaseSsoConfig.oAuthClientId),
        backendReachable: Boolean(backendSsoStatus?.ok),
        allowedDomains: backendSsoStatus?.ssoAllowedDomains || [],
      },
      configIssues,
      logs: ssoLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `newspulse-google-sso-diagnostics-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setActionNotice('Exported sanitized Google SSO diagnostic report.');
  };

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'Unknown';
  const isSecureOrigin =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  const verificationChecks = [
    {
      id: 'auth-domain',
      label: 'Firebase Auth Domain',
      value: firebaseSsoConfig.authDomain || 'Missing',
      ok: Boolean(firebaseSsoConfig.authDomain && firebaseSsoConfig.authDomain.includes('.')),
    },
    {
      id: 'oauth-client',
      label: 'Google OAuth Client ID',
      value: firebaseSsoConfig.oAuthClientId || 'Missing',
      ok: Boolean(
        firebaseSsoConfig.oAuthClientId &&
          firebaseSsoConfig.oAuthClientId.includes('.apps.googleusercontent.com')
      ),
    },
    {
      id: 'firestore-db',
      label: 'Firestore Profile Sync',
      value: `${firebaseSsoConfig.firestoreDatabaseId || 'Unset'} (${firestoreConnection.status})`,
      ok: firestoreConnection.status === 'connected',
    },
    {
      id: 'backend-status',
      label: 'Backend Config Probe',
      value: backendSsoStatus?.ok
        ? `Online · ${backendSsoStatus.latencyMs}ms · ${formatRelativeSeconds(
            backendSsoStatus.checkedAt,
            nowMs
          )}`
        : backendSsoStatus?.error || 'Checking...',
      ok: Boolean(backendSsoStatus?.ok && backendSsoStatus?.ssoConfigured),
    },
    {
      id: 'origin-security',
      label: 'Runtime Origin',
      value: currentOrigin,
      ok: isSecureOrigin,
    },
    {
      id: 'domain-policy',
      label: 'Allowed Workspace Domains',
      value:
        backendSsoStatus?.ssoAllowedDomains && backendSsoStatus.ssoAllowedDomains.length > 0
          ? backendSsoStatus.ssoAllowedDomains.join(', ')
          : 'Any verified Google account',
      ok: true,
    },
  ];

  const levelBadgeClass = (level: SsoLogLevel) => {
    switch (level) {
      case 'error':
        return 'bg-light-error-container text-light-on-error-container border border-light-error/30';
      case 'warning':
        return 'bg-warning-container text-on-warning-container border border-warning/30';
      case 'success':
        return 'bg-success-container text-on-success-container border border-success/30';
      default:
        return 'bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant/50';
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Real-Time Status Strip (4 KPI Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        {/* Card 1: Authentication Status */}
        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-md shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block font-label text-label-md text-light-on-surface-variant">
                Google SSO State
              </span>
              <span className="font-headline text-headline-md text-light-on-surface block mt-0.5">
                {!authReady ? 'Initializing' : user ? 'Authenticated' : 'Signed Out'}
              </span>
            </div>
            <span
              className={`w-9 h-9 rounded-md inline-flex items-center justify-center shrink-0 ${
                user
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-light-secondary-container text-light-primary'
              }`}
            >
              <i
                className={`fa-solid ${user ? 'fa-shield-check' : 'fa-user-lock'}`}
                aria-hidden="true"
              />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-light-outline-variant/40">
            <span className="font-mono text-mono-sm text-light-on-surface-variant truncate">
              {user ? `${user.email} (${userRole})` : 'No active Google session'}
            </span>
            {user ? (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signOutSSO()}
                className="px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={async () => {
                  const ok = await signInWithGoogleSSO();
                  if (ok) setActionNotice('Google SSO sign-in verified in real time.');
                }}
                className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {authLoading ? 'Signing in...' : 'Sign In'}
              </button>
            )}
          </div>
        </article>

        {/* Card 2: Session Token Health */}
        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-md shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block font-label text-label-md text-light-on-surface-variant">
                ID Token Lifecycle
              </span>
              <span className="font-headline text-headline-md text-light-on-surface tabular-nums block mt-0.5 truncate">
                {user ? formatCountdown(tokenMeta?.expirationTime, nowMs) : 'Idle'}
              </span>
            </div>
            <span className="w-9 h-9 rounded-md bg-light-surface-container text-light-primary inline-flex items-center justify-center shrink-0">
              <i className="fa-solid fa-key" aria-hidden="true" />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-light-outline-variant/40">
            <span className="font-body text-body-sm text-light-on-surface-variant truncate">
              {user
                ? `${tokenMeta?.emailVerified ? 'Email verified' : 'Unverified'} · Memory-only`
                : 'Sign in to inspect token claims'}
            </span>
            {user ? (
              <button
                type="button"
                disabled={authLoading}
                onClick={async () => {
                  const fresh = await refreshSsoToken();
                  if (fresh) setActionNotice('Google SSO ID token force-refreshed and verified.');
                }}
                className="px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-secondary-container whitespace-nowrap shrink-0"
              >
                Refresh
              </button>
            ) : null}
          </div>
        </article>

        {/* Card 3: Configuration Health */}
        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-md shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block font-label text-label-md text-light-on-surface-variant">
                Config Health
              </span>
              <span className="font-headline text-headline-md text-light-on-surface block mt-0.5">
                {errorCount > 0
                  ? `${errorCount} Error${errorCount > 1 ? 's' : ''}`
                  : warningCount > 0
                  ? `${warningCount} Warning${warningCount > 1 ? 's' : ''}`
                  : 'Healthy'}
              </span>
            </div>
            <span
              className={`w-9 h-9 rounded-md inline-flex items-center justify-center shrink-0 ${
                errorCount > 0
                  ? 'bg-light-error-container text-light-error'
                  : warningCount > 0
                  ? 'bg-warning-container text-on-warning-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              <i
                className={`fa-solid ${
                  errorCount > 0
                    ? 'fa-triangle-exclamation'
                    : warningCount > 0
                    ? 'fa-circle-exclamation'
                    : 'fa-circle-check'
                }`}
                aria-hidden="true"
              />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-light-outline-variant/40">
            <span className="font-body text-body-sm text-light-on-surface-variant truncate">
              {backendSsoStatus?.ok
                ? `Backend ${backendSsoStatus.latencyMs}ms · Firestore ${firestoreConnection.status}`
                : 'Awaiting backend status probe'}
            </span>
          </div>
        </article>

        {/* Card 4: Real-Time Stream Controls */}
        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-md shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block font-label text-label-md text-light-on-surface-variant">
                Real-Time Monitor
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full ${
                    autoMonitor ? 'bg-success animate-pulse' : 'bg-light-outline'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {ssoLogs.length} Events
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoMonitor((v) => !v)}
              className={`px-2.5 py-1 rounded font-label text-label-sm border whitespace-nowrap shrink-0 ${
                autoMonitor
                  ? 'bg-success-container text-on-success-container border-success/30'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
              }`}
            >
              {autoMonitor ? 'Live ON' : 'Paused'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-light-outline-variant/40">
            <span className="font-body text-body-sm text-light-on-surface-variant truncate">
              Checked {formatRelativeSeconds(backendSsoStatus?.checkedAt, nowMs)}
            </span>
            <button
              type="button"
              disabled={checkingDiagnostics}
              onClick={async () => {
                await runSsoDiagnostics({ silent: false, checkFirestore: true });
                setActionNotice('Completed live Google SSO & Firestore diagnostic check.');
              }}
              className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {checkingDiagnostics ? 'Checking...' : 'Run Check'}
            </button>
          </div>
        </article>
      </div>

      {actionNotice ? (
        <div className="px-4 py-2.5 rounded-lg bg-success-container/70 border border-success/30 text-on-success-container font-body text-body-sm flex items-center justify-between gap-2">
          <span>
            <i className="fa-solid fa-circle-check mr-2" aria-hidden="true" />
            {actionNotice}
          </span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="font-label text-label-sm hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Main Split: Configuration Errors & Checklist (5 cols) + Real-Time Auth Logs (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        {/* Left: Configuration Errors & Live Verification Matrix */}
        <article className="lg:col-span-5 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Configuration &amp; Error Diagnostics
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Live validation of Firebase Auth, OAuth client, domain policy, and active auth errors.
              </p>
            </div>
            {authError ? (
              <button
                type="button"
                onClick={clearAuthError}
                className="px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary whitespace-nowrap"
              >
                Clear Auth Error
              </button>
            ) : null}
          </header>

          {/* Active Configuration Errors / Warnings */}
          {sortedIssues.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {sortedIssues.map((issue) => (
                <div
                  key={issue.id}
                  className={`p-3 rounded-lg border flex flex-col gap-1.5 ${
                    issue.severity === 'error'
                      ? 'bg-light-error-container/50 border-light-error/35 text-light-on-error-container'
                      : 'bg-warning-container/60 border-warning/35 text-on-warning-container'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-title text-title-sm flex items-center gap-1.5">
                      <i
                        className={`fa-solid ${
                          issue.severity === 'error'
                            ? 'fa-circle-xmark'
                            : 'fa-triangle-exclamation'
                        }`}
                        aria-hidden="true"
                      />
                      {issue.title}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-light-surface-container-lowest/80 font-mono text-mono-sm text-light-on-surface border border-light-outline-variant/50">
                      {issue.code}
                    </span>
                  </div>
                  <p className="font-body text-body-sm opacity-95">{issue.detail}</p>
                  <p className="font-label text-label-sm pt-1 border-t border-current/15">
                    Fix: {issue.remediation}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3.5 rounded-lg bg-success-container/60 border border-success/30 text-on-success-container flex items-start gap-2.5">
              <i className="fa-solid fa-shield-check mt-0.5 shrink-0" aria-hidden="true" />
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-sm">
                  Zero Google SSO configuration errors detected
                </span>
                <span className="font-body text-body-sm opacity-90">
                  Client OAuth settings, Firebase Auth domain, Firestore connectivity, and backend
                  configuration checks all passed.
                </span>
              </div>
            </div>
          )}

          {/* Live Verification Checklist */}
          <div className="flex flex-col gap-2 pt-1">
            <span className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide">
              Live Configuration Checks
            </span>
            <div className="divide-y divide-light-outline-variant/40 border border-light-outline-variant/50 rounded-lg overflow-hidden">
              {verificationChecks.map((check) => (
                <div
                  key={check.id}
                  className="px-3 py-2.5 bg-light-surface-container-low/50 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="block font-label text-label-md text-light-on-surface">
                      {check.label}
                    </span>
                    <span className="block font-mono text-mono-sm text-light-on-surface-variant break-all">
                      {check.value}
                    </span>
                  </div>
                  <span
                    className={`mt-0.5 px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                      check.ok
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-light-error-container text-light-error'
                    }`}
                  >
                    {check.ok ? 'OK' : 'Issue'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Active Session Claims Summary (No Raw Token Exposed) */}
          {user && tokenMeta ? (
            <div className="flex flex-col gap-1.5 p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50">
              <span className="font-label text-label-md text-light-on-surface">
                Active Session Claims (Sanitized)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 font-mono text-mono-sm text-light-on-surface-variant">
                <span>Provider: {tokenMeta.signInProvider || 'google.com'}</span>
                <span>Role: {userRole}</span>
                <span>Auth Time: {formatClockTime(tokenMeta.authTime)}</span>
                <span>Issued: {formatClockTime(tokenMeta.issuedAtTime)}</span>
                <span className="sm:col-span-2 truncate">UID: {tokenMeta.uid}</span>
              </div>
            </div>
          ) : null}
        </article>

        {/* Right: Real-Time Authentication Logs Stream */}
        <article className="lg:col-span-7 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Real-Time Authentication Logs
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Live stream of Google SSO sign-in attempts, token refreshes, profile syncs, and errors.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportLogs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary whitespace-nowrap"
              >
                <i className="fa-solid fa-download" aria-hidden="true" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={clearSsoLogs}
                className="px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant hover:text-light-error hover:border-light-error/40 whitespace-nowrap"
              >
                Clear
              </button>
            </div>
          </header>

          {/* Filter & Search Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'error', 'warning', 'success', 'info'] as LogFilter[]).map((lvl) => {
                const active = logFilter === lvl;
                const count =
                  lvl === 'all'
                    ? ssoLogs.length
                    : ssoLogs.filter((item) => item.level === lvl).length;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLogFilter(lvl)}
                    className={`px-2.5 py-1 rounded font-label text-label-sm border transition-colors capitalize ${
                      active
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
                    }`}
                  >
                    {lvl} ({count})
                  </button>
                );
              })}
            </div>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by event, email, or code..."
              aria-label="Filter authentication logs"
              className="w-full sm:w-56 px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          {/* Live Log Entries */}
          <div className="border border-light-outline-variant/50 rounded-lg divide-y divide-light-outline-variant/40 max-h-[500px] overflow-y-auto bg-light-surface-container-low/30">
            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center font-body text-body-md text-light-on-surface-variant">
                No authentication events match the current filter.
              </div>
            ) : (
              filteredLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 flex flex-col gap-1 hover:bg-light-surface-container-low/70 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded font-label text-label-sm uppercase ${levelBadgeClass(
                          entry.level
                        )}`}
                      >
                        {entry.level}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 font-mono text-mono-sm text-light-on-surface">
                        {entry.event}
                      </span>
                      {entry.code ? (
                        <span className="px-2 py-0.5 rounded bg-light-error-container/60 text-light-error font-mono text-mono-sm">
                          {entry.code}
                        </span>
                      ) : null}
                      {entry.actorEmail ? (
                        <span className="font-mono text-mono-sm text-light-on-surface-variant truncate max-w-[220px]">
                          {entry.actorEmail}
                        </span>
                      ) : null}
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                      {formatClockTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface">{entry.message}</p>
                  {entry.detail ? (
                    <p className="font-mono text-mono-sm text-light-on-surface-variant break-all">
                      {entry.detail}
                    </p>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </article>
      </div>
    </div>
  );
};
