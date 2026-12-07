import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { workspaceAccountHeader, workspaceBody, workspaceFields } from './apiSchemas';
import { RequestFailure } from './httpErrors';

function readSettings(fields: Record<string, z.ZodType>, read: (field: string) => unknown): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).flatMap(([field, schema]) => {
    const value = read(field);
    if (field === 'sliderConfig' && value && typeof value === 'object' && !Array.isArray(value)) {
      return [[field, readSettings(workspaceFields.sliderConfig.shape, (key) => (value as Record<string, unknown>)[key])]];
    }
    const saved = schema instanceof z.ZodArray && Array.isArray(value)
      ? value.flatMap((item) => {
          const parsed = z.safeParse(schema.element, item);
          return parsed.success ? [parsed.data] : [];
        })
      : value;
    const parsed = schema.safeParse(saved);
    return parsed.success ? [[field, parsed.data]] : [];
  }));
}

export function createWorkspaceHandlers(getDb: () => Firestore): {
  requireAccount: RequestHandler;
  read: RequestHandler;
  write: RequestHandler;
} {
  return {
    requireAccount(req, res, next) {
      const account = workspaceAccountHeader.safeParse(req.get('X-Workspace-Account'));
      if (!account.success) return void res.status(400).json({ error: 'Invalid workspace account header.' });
      if (account.data !== req.user!.id) return void res.status(409).json({ error: 'The active workspace account changed.' });
      next();
    },

    async read(req, res) {
      const uid = req.user!.id;
      try {
        const snapshot = await getDb().collection('workspaces').doc(uid).get();
        if (!snapshot.exists) return void res.json({ settings: null });
        if (snapshot.get('ownerId') !== uid) return void res.status(404).json({ error: 'Workspace not found.' });
        const settings = readSettings(workspaceFields, (field) => snapshot.get(field));
        res.json({ settings });
      } catch (error) {
        throw new RequestFailure(503, 'workspace.read', 'Workspace storage is unavailable.', error);
      }
    },

    async write(req, res) {
      const uid = req.user!.id;
      const settings = req.body as z.output<typeof workspaceBody>;

      try {
        const db = getDb();
        const ref = db.collection('workspaces').doc(uid);
        const saved = await db.runTransaction(async (tx) => {
          const snapshot = await tx.get(ref);
          const updatedAt = FieldValue.serverTimestamp();
          if (snapshot.exists) {
            if (snapshot.get('ownerId') !== uid) return false;
            tx.update(ref, { ...settings, updatedAt });
          } else {
            tx.create(ref, { ...settings, ownerId: uid, createdAt: updatedAt, updatedAt });
          }
          return true;
        });
        if (saved) res.sendStatus(204);
        else res.status(404).json({ error: 'Workspace not found.' });
      } catch (error) {
        throw new RequestFailure(503, 'workspace.write', 'Workspace storage is unavailable.', error);
      }
    },
  };
}
