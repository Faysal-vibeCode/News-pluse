import express, { type Request, type RequestHandler } from 'express';
import type { z } from 'zod';

export const jsonLimits = {
  small: '10kb',
  research: '32kb',
  article: '256kb',
  workspace: '1mb',
  large: '2mb',
} as const;

function hasBody(req: Request): boolean {
  return Boolean(req.headers['transfer-encoding']) || Number(req.headers['content-length'] ?? 0) > 0;
}

export function validateJsonBody(schema: z.ZodType, limit: typeof jsonLimits[keyof typeof jsonLimits] = jsonLimits.small): RequestHandler {
  const parseJson = express.json({ limit, inflate: false });
  return (req, res, next) => {
    if (!req.is('application/json')) {
      res.status(400).json({ error: 'Send an application/json request body.' });
      return;
    }

    parseJson(req, res, (error?: unknown) => {
      if (error) {
        next(error);
        return;
      }

      try {
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
          const fields = [...new Set(parsed.error.issues.slice(0, 25).map((issue) => issue.path.join('.')).filter(Boolean))];
          res.status(400).json({ error: 'Invalid request body.', fields });
          return;
        }

        req.body = parsed.data;
        next();
      } catch (validationError) {
        next(validationError);
      }
    });
  };
}

export const requireNoBody: RequestHandler = (req, res, next) => {
  if (hasBody(req)) {
    res.status(400).json({ error: 'This endpoint does not accept a request body.' });
    return;
  }
  next();
};
