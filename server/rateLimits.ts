import type { RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { createClient } from 'redis';
import { logServerFailure, RequestFailure } from './httpErrors';

const MINUTE = 60_000;
const UNAVAILABLE = 'Request rate limiting is temporarily unavailable.';

async function connectRateLimitStore() {
  const url = process.env.RATE_LIMIT_REDIS_URL?.trim();
  if (!url) return;

  let connectedOnce = false;
  let loggedConnectionError = false;
  const client = createClient({
    url,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 2000,
      reconnectStrategy: (retries) => !connectedOnce && retries >= 1 ? false : Math.min(200 * (retries + 1), 3000),
    },
  });
  client.on('ready', () => {
    connectedOnce = true;
    loggedConnectionError = false;
  });
  client.on('error', (error) => {
    if (connectedOnce && !loggedConnectionError) logServerFailure('rate-limit.connection', error);
    loggedConnectionError = true;
  });
  try {
    await client.connect();
    return client;
  } catch (error) {
    if (client.isOpen) client.destroy();
    throw new RequestFailure(503, 'rate-limit.connection', UNAVAILABLE, error);
  }
}

export async function createRateLimits() {
  const client = await connectRateLimitStore();

  const limit = (policy: string, max: number, windowMs: number, perUser = false): RequestHandler => {
    const middleware = rateLimit({
      identifier: policy,
      windowMs,
      limit: max,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      passOnStoreError: false,
      ...(perUser ? { keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? '0.0.0.0') } : {}),
      ...(client ? {
        store: new RedisStore({
          prefix: `newspulse:rate-limit:${policy}:`,
          sendCommand: (...command) => client.withAbortSignal(AbortSignal.timeout(2000)).sendCommand(command),
        }),
      } : {}),
      logger: {
        error: (error) => logServerFailure('rate-limit.middleware', error),
        warn: (error) => logServerFailure('rate-limit.middleware', error),
      },
      handler: (_req, res) => {
        const message = policy === 'gemini-user' ? 'AI request limit reached. Try again shortly.' : 'Too many requests. Try again shortly.';
        res.set('Cache-Control', 'no-store').status(429).json({ error: message });
      },
    });
    return (req, res, next) => middleware(req, res, (error?: unknown) => {
      next(error ? new RequestFailure(503, `rate-limit.${policy}`, UNAVAILABLE, error) : undefined);
    });
  };

  return {
    global: limit('api-ip', 240, MINUTE),
    login: limit('login-ip', 15, 15 * MINUTE),
    session: limit('session-ip', 60, MINUTE),
    workspace: limit('workspace-ip', 90, MINUTE),
    publicValidation: limit('validation-ip', 30, MINUTE),
    geminiAdmission: limit('gemini-ip', 90, MINUTE),
    geminiUser: limit('gemini-user', 20, MINUTE, true),
    admin: limit('admin-user', 30, MINUTE, true),
  };
}
