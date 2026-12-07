import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { browserPopupRedirectResolver, GoogleAuthProvider, initializeAuth, inMemoryPersistence } from 'firebase/auth';

declare const __FIREBASE_CLIENT_CONFIG__: FirebaseOptions & {
  firestoreDatabaseId?: string;
  oAuthClientId?: string;
};

const { firestoreDatabaseId, oAuthClientId, ...firebaseConfig } = __FIREBASE_CLIENT_CONFIG__;
const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: inMemoryPersistence,
  popupRedirectResolver: browserPopupRedirectResolver,
});
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const firebaseSsoConfig = {
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
  firestoreDatabaseId,
  oAuthClientId,
};

export type FirestoreConnectionState = {
  status: 'checking' | 'connected' | 'offline' | 'error';
  error: string | null;
  checkedAt: string | null;
};

export function clearLegacyFirebaseCache(): void {
  const key = 'firebase:authUser:' + firebaseConfig.apiKey + ':' + app.name;
  for (const storage of ['localStorage', 'sessionStorage'] as const) {
    try {
      window[storage].removeItem(key);
    } catch {
      // The browser may disable web storage.
    }
  }

  try {
    const operation = window.indexedDB.open('firebaseLocalStorageDb');
    operation.onupgradeneeded = () => operation.transaction?.abort();
    operation.onsuccess = () => {
      const database = operation.result;
      if (!database.objectStoreNames.contains('firebaseLocalStorage')) {
        database.close();
        return;
      }
      const transaction = database.transaction('firebaseLocalStorage', 'readwrite');
      transaction.objectStore('firebaseLocalStorage').delete(key);
      transaction.oncomplete = transaction.onabort = () => database.close();
    };
  } catch {
    // IndexedDB can be unavailable in restricted browser contexts.
  }
}
