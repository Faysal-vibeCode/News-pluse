import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const firebaseSsoConfig = {
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
  firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
  oAuthClientId: firebaseConfig.oAuthClientId,
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type FirestoreConnectionStatus = 'checking' | 'connected' | 'offline' | 'error';

export interface FirestoreConnectionState {
  status: FirestoreConnectionStatus;
  error: string | null;
  checkedAt: string | null;
}

let connectionState: FirestoreConnectionState = {
  status: 'checking',
  error: null,
  checkedAt: null,
};

const connectionListeners = new Set<(next: FirestoreConnectionState) => void>();

function notifyConnectionState(next: FirestoreConnectionState) {
  connectionState = next;
  connectionListeners.forEach((listener) => listener(next));
}

export function getFirestoreConnectionState(): FirestoreConnectionState {
  return connectionState;
}

export function subscribeFirestoreConnection(
  listener: (next: FirestoreConnectionState) => void
): () => void {
  connectionListeners.add(listener);
  listener(connectionState);
  return () => {
    connectionListeners.delete(listener);
  };
}

export async function testConnection(): Promise<FirestoreConnectionState> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    const okState: FirestoreConnectionState = {
      status: 'connected',
      error: null,
      checkedAt: new Date().toISOString(),
    };
    notifyConnectionState(okState);
    return okState;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      const offlineState: FirestoreConnectionState = {
        status: 'offline',
        error: 'Firestore client is offline. Verify Firebase configuration and network access.',
        checkedAt: new Date().toISOString(),
      };
      notifyConnectionState(offlineState);
      return offlineState;
    }
    // Permission-denied on the probe doc proves Firestore server connectivity is healthy
    if (
      message.includes('Missing or insufficient permissions') ||
      message.includes('permission-denied')
    ) {
      const reachableState: FirestoreConnectionState = {
        status: 'connected',
        error: null,
        checkedAt: new Date().toISOString(),
      };
      notifyConnectionState(reachableState);
      return reachableState;
    }
    const errState: FirestoreConnectionState = {
      status: 'error',
      error: message,
      checkedAt: new Date().toISOString(),
    };
    notifyConnectionState(errState);
    return errState;
  }
}

void testConnection();
