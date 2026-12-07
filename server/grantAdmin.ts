import { fileURLToPath } from 'node:url';
import { FieldValue } from 'firebase-admin/firestore';
import { openFirebaseAdmin } from './firebaseAdmin';

const uid = process.argv[2];
if (!uid || process.argv.length !== 3 || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
  throw new Error('Usage: npm run admin:grant -- <verified Google Firebase UID>');
}

const configPath = fileURLToPath(new URL('../firebase-applet-config.json', import.meta.url));
const { auth, db } = openFirebaseAdmin(configPath);
const user = await auth.getUser(uid);
if (user.disabled || !user.emailVerified || !user.email || !user.providerData.some((provider) => provider.providerId === 'google.com')) {
  throw new Error('The UID must belong to an active Firebase account with verified Google sign-in.');
}

const adminRef = db.collection('admins').doc(uid);
await db.runTransaction(async (tx) => {
  const admin = await tx.get(adminRef);
  if (admin.exists) {
    if (admin.get('uid') !== uid) throw new Error('Registry entry ownership does not match its document ID.');
    tx.update(adminRef, { email: user.email });
  } else {
    tx.create(adminRef, { uid, email: user.email, grantedAt: FieldValue.serverTimestamp() });
  }
});
console.log('Administrator access recorded in the trusted registry.');
