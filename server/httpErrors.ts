import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler, Response } from 'express';

export class RequestFailure extends Error {
  constructor(readonly status: 500 | 503, readonly operation: string, message: string, cause: unknown) {
    super(message, { cause });
  }
}

export const assignRequestId: RequestHandler = (_req, res, next) => {
  const requestId = randomUUID();
  res.locals.requestId = requestId;
  res.set('X-Request-Id', requestId);
  next();
};

function diagnosticDetails(error: unknown, depth = 0): object {
  if (!(error instanceof Error)) return { type: 'UnknownError' };

  const type = ['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'FirebaseAuthError',
    'AbortError', 'RequestFailure'].includes(error.name) ? error.name : 'Error';
  const code = (error as Error & { code?: unknown }).code;
  const safeCode = typeof code === 'number' && Number.isInteger(code) && code >= 0 && code <= 599 ? code
    : typeof code === 'string' && /^(?:EADDRINUSE|ECONNREFUSED|ECONNRESET|ENOTFOUND|ETIMEDOUT|ERR_INVALID_URL|ERR_ERL_[A-Z_]+)$/.test(code) ? code
    : undefined;
  const messageLines = error.message.split('\n').length;
  const frames = error.stack?.split('\n').slice(messageLines).flatMap((line) => {
    const frame = /(?:[/\\])([\w.-]+\.(?:[cm]?[jt]s|tsx)):(\d{1,6}):(\d{1,5})\)?\s*$/.exec(line);
    return /^\s+at\s/.test(line) && frame ? [frame.slice(1).join(':')] : [];
  }).slice(0, 8);
  return { type, code: safeCode, frames, cause: depth < 2 && error.cause ? diagnosticDetails(error.cause, depth + 1) : undefined };
}

export function logServerFailure(operation: string, error: unknown, res?: Response, status?: number): void {
  console.error(JSON.stringify({
    level: 'error', operation, requestId: res?.locals.requestId, status, details: diagnosticDetails(error),
  }));
}

export const respondToError: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  const api = /^\/api(?:\/|$)/i.test(req.path);
  const received = (error as { status?: unknown } | null)?.status;
  const status = error instanceof RequestFailure ? error.status
    : received === 413 ? 413
    : received === 400 || received === 415 ? 400
    : received === 403 || received === 404 ? received
    : 500;

  if (status >= 500 || res.headersSent) {
    logServerFailure(error instanceof RequestFailure ? error.operation : 'http.request', error, res, status);
  }
  if (res.headersSent) {
    if (!res.writableEnded) res.destroy();
    return;
  }

  if (!api) {
    res.sendStatus(status);
    return;
  }

  const messages: Partial<Record<number, string>> = {
    400: 'Invalid JSON request body.',
    403: 'Request is not allowed.',
    404: 'API route not found.',
    413: 'Request body exceeds the allowed size.',
  };
  const message = error instanceof RequestFailure ? error.message : messages[status] ?? 'Unable to complete the API request.';
  res.set('Cache-Control', 'no-store').status(status).json({ error: message });
};
