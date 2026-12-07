import { readFileSync } from 'node:fs';
import type { RequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { normalizeHttpUrl } from '../src/utils/renderUrls';

export function trustedProxyHops(): 0 | 1 {
  const value = process.env.TRUST_PROXY_HOPS?.trim() || '0';
  if (value !== '0' && value !== '1') throw new Error('TRUST_PROXY_HOPS must be 0 or 1.');
  return value === '1' ? 1 : 0;
}

export function apiCors(): RequestHandler {
  const allowed = new Set<string>();
  const entries = (process.env.CORS_ALLOWED_ORIGINS ?? '').split(',').map((value) => value.trim()).filter(Boolean);
  for (const entry of entries) {
    const normalized = normalizeHttpUrl(entry);
    const url = normalized && new URL(normalized);
    if (!url || url.origin !== entry) throw new Error('CORS_ALLOWED_ORIGINS must contain exact HTTP(S) origins.');
    allowed.add(url.origin);
  }

  const handleCors = cors({
    origin: (origin, callback) => callback(null, Boolean(origin && allowed.has(origin))),
    methods: ['GET', 'POST', 'PUT'],
    allowedHeaders: ['Content-Type', 'X-Workspace-Account'],
    credentials: false,
    preflightContinue: true,
  });
  return (req, res, next) => {
    if (allowed.size) res.vary('Origin');
    handleCors(req, res, next);
  };
}

function firebaseAuthOrigin(configPath: string): string[] {
  try {
    const { authDomain } = JSON.parse(readFileSync(configPath, 'utf8')) as { authDomain?: unknown };
    if (typeof authDomain === 'string' && /^[a-z0-9.-]+$/i.test(authDomain)) {
      const url = normalizeHttpUrl(`https://${authDomain}`);
      if (url) return [new URL(url).origin];
    }
  } catch {
    // The readiness endpoint reports missing Firebase configuration.
  }
  return [];
}

export function securityHeaders(configPath: string, isProduction: boolean): RequestHandler {
  const authOrigin = firebaseAuthOrigin(configPath);
  const googleRecaptcha = ['https://www.google.com/recaptcha/', 'https://www.recaptcha.net/recaptcha/'];
  return helmet({
    contentSecurityPolicy: isProduction ? {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        scriptSrc: ["'self'", 'https://apis.google.com', ...googleRecaptcha, 'https://www.gstatic.com/recaptcha/'],
        scriptSrcAttr: ["'none'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
        styleSrcAttr: ["'unsafe-inline'"],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'],
        imgSrc: ["'self'", 'https:', 'data:'],
        connectSrc: ["'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', ...authOrigin, ...googleRecaptcha],
        frameSrc: [...authOrigin, ...googleRecaptcha],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
      },
    } : false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    strictTransportSecurity: isProduction ? { maxAge: 31_536_000, includeSubDomains: false } : false,
    xFrameOptions: { action: 'deny' },
    xContentTypeOptions: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });
}
