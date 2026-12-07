import { createHash, randomBytes } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import type { DecodedIdToken } from 'firebase-admin/auth';
import type { z } from 'zod';
import type { NewsroomRole, SessionInfo, SessionUser } from '../src/types/session';
import { normalizeHttpUrl } from '../src/utils/renderUrls';
import type { sessionLoginBody } from './apiSchemas';
import { openFirebaseAdmin } from './firebaseAdmin';
import { logServerFailure, RequestFailure } from './httpErrors';

const COOKIE_NAME = '__Host-newspulse_session';
const COOKIE = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' };
const SESSION_MS = 30 * 60_000;
const LOGIN_FRESHNESS_MS = 5 * 60_000;
const COLLECTION = 'newspulseSessions';
const LOGIN_FAILURE = { error: 'Sign-in failed. Sign in with an authorized Google account and try again.' };
const SESSION_UNAVAILABLE = 'Newsroom session service is unavailable. Try again shortly.';
const storageKey = (token: string) => createHash('sha256').update(token).digest('hex');

interface StoredSession {
  user: SessionUser;
  authTime: Timestamp;
  issuedAt: Timestamp;
  expiresAt: Timestamp;
}

declare global {
  namespace Express {
    interface Request {
      user?: { id: string };
    }
  }
}

function cookieValue(req: Request): string | undefined {
  const cookie = req.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));
  const token = cookie?.slice(COOKIE_NAME.length + 1);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

function projectUser(identity: DecodedIdToken): SessionUser {
  const email = identity.email!.slice(0, 254);
  return {
    uid: identity.uid,
    email,
    displayName: (typeof identity.name === 'string' && identity.name.trim() || email.split('@')[0]).slice(0, 120),
    photoURL: typeof identity.picture === 'string' && /^https:\/\//i.test(identity.picture) && identity.picture.length <= 512
      ? identity.picture : null,
    emailVerified: true,
  };
}

export function createSessionService(configPath: string, isProduction: boolean) {
  const configuredUrl = process.env.APP_URL?.trim();
  let appUrl: URL | undefined;
  try {
    appUrl = configuredUrl && configuredUrl !== 'MY_APP_URL' ? new URL(configuredUrl) : undefined;
  } catch {
    throw new Error('APP_URL must be a valid HTTP(S) app URL.');
  }
  if (appUrl && (appUrl.username || appUrl.password || !['https:', 'http:'].includes(appUrl.protocol) ||
      (isProduction && appUrl.protocol !== 'https:' && !/^(?:localhost|127\.0\.0\.1|\[::1\])$/i.test(appUrl.hostname)))) {
    throw new Error('APP_URL must be an HTTP(S) app URL and use HTTPS for a public production origin.');
  }
  const adminApiPrefix = process.env.ADMIN_API_PREFIX?.trim() || '/api/newsroom-operations';
  if (!/^\/api\/[a-z][a-z0-9-]{2,62}$/.test(adminApiPrefix) ||
      ['/api/admin', '/api/ai', '/api/config', '/api/health', '/api/session', '/api/utils', '/api/workspace', '/api/validate-portal-sync'].includes(adminApiPrefix)) {
    throw new Error('ADMIN_API_PREFIX must be a distinct, non-default /api path.');
  }
  const allowedDomains = new Set((process.env.SSO_ALLOWED_DOMAINS || '').split(',').map((value) => value.trim().toLowerCase()).filter(Boolean));
  let firebase: ReturnType<typeof openFirebaseAdmin> | undefined;
  const services = () => firebase ??= openFirebaseAdmin(configPath);
  const currentSession = (req: Request) => {
    const token = cookieValue(req);
    return token ? services().db.collection(COLLECTION).doc(`session-${storageKey(token)}`) : undefined;
  };

  function allowedEmail(email: string): boolean {
    const domain = email.split('@')[1]?.toLowerCase();
    return Boolean(domain && (allowedDomains.size === 0 || allowedDomains.has(domain)));
  }

  const requireOrigin: RequestHandler = (req, res, next) => {
    const supplied = req.get('Origin');
    if (supplied && supplied !== 'null') {
      const normalized = normalizeHttpUrl(supplied);
      if (!normalized || new URL(normalized).origin !== supplied) {
        res.set('Cache-Control', 'no-store').status(400).json({ error: 'Invalid request origin.' });
        return;
      }
    }
    let origin = appUrl?.origin;
    if (!origin) {
      const host = req.get('Host') ?? '';
      const loopback = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host);
      const url = /^(?:[a-z0-9.-]+|\[[0-9a-f:.]+\])(?::\d{1,5})?$/i.test(host)
        ? normalizeHttpUrl(`${isProduction && !loopback ? 'https' : req.protocol}://${host}`)
        : undefined;
      if (!url) {
        res.set('Cache-Control', 'no-store').status(400).json({ error: 'Invalid request host.' });
        return;
      }
      origin = new URL(url).origin;
    }
    if (supplied !== origin) {
      res.set('Cache-Control', 'no-store').status(403).json({ error: 'Request origin is not allowed.' });
      return;
    }
    next();
  };

  async function resolveSession(req: Request): Promise<StoredSession | undefined> {
    const snapshot = await currentSession(req)?.get();
    const session = snapshot?.data() as StoredSession | undefined;
    if (!session?.user || !session.user.emailVerified || !allowedEmail(session.user.email) || session.expiresAt.toMillis() <= Date.now()) return;
    return session;
  }

  function requireSession(conceal = false): RequestHandler {
    return async (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      try {
        const session = await resolveSession(req);
        if (!session) {
          res.status(conceal ? 404 : 401).json({ error: conceal ? 'Not found.' : 'Sign in to access the newsroom.' });
          return;
        }
        req.user = { id: session.user.uid };
        res.locals.session = session;
        next();
      } catch (error) {
        if (!conceal) throw new RequestFailure(503, 'session.resolve', SESSION_UNAVAILABLE, error);
        logServerFailure('admin.session', error, res, 404);
        res.status(404).json({ error: 'Not found.' });
      }
    };
  }

  async function roleFor(db: Firestore, uid: string): Promise<NewsroomRole> {
    const [admin, profile] = await db.getAll(db.collection('admins').doc(uid), db.collection('users').doc(uid));
    if (admin.exists && admin.get('uid') === uid) return 'Admin';
    const label = profile.get('role');
    return label === 'Researcher' || label === 'AI Admin' ? label : 'Editor';
  }

  function presentSession(session: StoredSession, role: NewsroomRole): SessionInfo {
    return {
      user: session.user, role,
      ...(role === 'Admin' ? { adminApiPrefix } : {}),
      authTime: session.authTime.toDate().toISOString(),
      issuedAtTime: session.issuedAt.toDate().toISOString(),
      expirationTime: session.expiresAt.toDate().toISOString(),
    };
  }

  const login: RequestHandler = async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { idToken } = req.body as z.output<typeof sessionLoginBody>;

    let identity: DecodedIdToken;
    try {
      identity = await services().auth.verifyIdToken(idToken, true);
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      const failure = code === 'auth/argument-error' || code === 'auth/invalid-id-token' || code === 'auth/id-token-expired' ||
        code === 'auth/id-token-revoked' || code === 'auth/user-disabled' || code === 'auth/user-not-found';
      if (!failure) throw new RequestFailure(503, 'session.verify-identity', SESSION_UNAVAILABLE, error);
      res.status(401).json(LOGIN_FAILURE);
      return;
    }

    const now = Date.now();
    const authTime = identity.auth_time * 1000;
    if (identity.firebase?.sign_in_provider !== 'google.com' || identity.email_verified !== true ||
        !identity.email || !allowedEmail(identity.email) || !Number.isFinite(authTime) || authTime > now || now - authTime >= LOGIN_FRESHNESS_MS) {
      res.status(401).json(LOGIN_FAILURE);
      return;
    }

    try {
      const { db } = services();
      const user = projectUser(identity);
      const role = await roleFor(db, user.uid);
      const token = randomBytes(32).toString('base64url');
      const sessionRef = db.collection(COLLECTION).doc(`session-${storageKey(token)}`);
      const exchangeRef = db.collection(COLLECTION).doc(`exchange-${storageKey(idToken)}`);
      const profileRef = db.collection('users').doc(user.uid);
      const outgoing = currentSession(req);
      const session: StoredSession = {
        user, authTime: Timestamp.fromMillis(authTime), issuedAt: Timestamp.fromMillis(now), expiresAt: Timestamp.fromMillis(now + SESSION_MS),
      };

      const accepted = await db.runTransaction(async (tx) => {
        const [exchange, profile] = await tx.getAll(exchangeRef, profileRef);
        if (exchange.exists || (profile.exists && profile.get('uid') !== user.uid)) return false;
        const updatedAt = FieldValue.serverTimestamp();
        const fields = { email: user.email, displayName: user.displayName, ...(user.photoURL ? { photoURL: user.photoURL } : {}), updatedAt };
        if (profile.exists) tx.update(profileRef, fields);
        else tx.create(profileRef, { ...fields, uid: user.uid, role, createdAt: updatedAt });
        tx.create(exchangeRef, { expiresAt: Timestamp.fromMillis(authTime + LOGIN_FRESHNESS_MS) });
        tx.create(sessionRef, session);
        if (outgoing) tx.delete(outgoing);
        return true;
      });

      if (!accepted) {
        res.status(401).json(LOGIN_FAILURE);
        return;
      }
      res.cookie(COOKIE_NAME, token, { ...COOKIE, maxAge: SESSION_MS }).json(presentSession(session, role));
    } catch (error) {
      throw new RequestFailure(503, 'session.create', SESSION_UNAVAILABLE, error);
    }
  };

  const status: RequestHandler = async (req, res) => {
    try {
      const role = await roleFor(services().db, req.user!.id);
      res.json(presentSession(res.locals.session as StoredSession, role));
    } catch (error) {
      throw new RequestFailure(503, 'session.status', SESSION_UNAVAILABLE, error);
    }
  };

  const logout: RequestHandler = async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      await currentSession(req)?.delete();
      res.clearCookie(COOKIE_NAME, COOKIE).sendStatus(204);
    } catch (error) {
      throw new RequestFailure(503, 'session.logout', SESSION_UNAVAILABLE, error);
    }
  };

  const requireAdmin: RequestHandler = async (req, res, next) => {
    try {
      if (req.user && await roleFor(services().db, req.user.id) === 'Admin') {
        next();
        return;
      }
    } catch (error) {
      logServerFailure('admin.authorize', error, res, 404);
    }
    res.status(404).json({ error: 'Not found.' });
  };

  return { services, adminApiPrefix, requireOrigin, requireSession, requireAdmin, login, status, logout };
}
