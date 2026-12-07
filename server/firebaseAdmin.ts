import { readFileSync } from 'node:fs';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export function openFirebaseAdmin(configPath: string) {
  const config = JSON.parse(readFileSync(configPath, 'utf8')) as Record<string, unknown>;
  const projectId = typeof config.projectId === 'string' ? config.projectId.trim() : '';
  if (!projectId || projectId === 'remixed-project-id') throw new Error('Firebase project ID is missing.');
  const name = `newspulse-${projectId}`;
  const app = getApps().find((candidate) => candidate.name === name) ?? initializeApp({ projectId }, name);
  const databaseId = typeof config.firestoreDatabaseId === 'string' ? config.firestoreDatabaseId.trim() : '';
  return { auth: getAuth(app), db: databaseId ? getFirestore(app, databaseId) : getFirestore(app) };
}
