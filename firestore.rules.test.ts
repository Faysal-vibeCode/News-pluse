import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { deleteApp as deleteAdminApp, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getDocsFromServer,
  getFirestore,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';

const endpoint = /^(127\.0\.0\.1|localhost):([1-9]\d{0,4})$/.exec(process.env.FIRESTORE_EMULATOR_HOST ?? '');
if (!endpoint || Number(endpoint[2]) > 65535) {
  throw new Error('Set FIRESTORE_EMULATOR_HOST to the local Firestore Emulator before running the rules tests.');
}
const [, host, portText] = endpoint;
const port = Number(portText);
const projectId = 'demo-newspulse-rules';
const fixture = randomUUID();
const liveId = `live-${fixture}`;
const draftId = `draft-${fixture}`;
const workspaceId = `owner-${fixture}`;
const fixturePaths = [`posts/${liveId}`, `posts/${draftId}`, `workspaces/${workspaceId}`];

const adminApp = initializeAdminApp({ projectId }, `rules-admin-${fixture}`);
const admin = getAdminFirestore(adminApp);
const guestApp = initializeApp({ projectId }, `rules-guest-${fixture}`);
const guest = getFirestore(guestApp);
connectFirestoreEmulator(guest, host, port);
const ownerApp = initializeApp({ projectId }, `rules-owner-${fixture}`);
const owner = getFirestore(ownerApp);
connectFirestoreEmulator(owner, host, port, { mockUserToken: { sub: workspaceId } });

before(async () => {
  const batch = admin.batch();
  batch.set(admin.doc(`posts/${liveId}`), { status: 'Live', fixture });
  batch.set(admin.doc(`posts/${draftId}`), { status: 'Draft', fixture });
  batch.set(admin.doc(`workspaces/${workspaceId}`), { ownerId: workspaceId });
  await batch.commit();
});

after(async () => {
  try {
    const batch = admin.batch();
    for (const path of fixturePaths) batch.delete(admin.doc(path));
    await batch.commit();
  } finally {
    await Promise.all([deleteApp(guestApp), deleteApp(ownerApp), deleteAdminApp(adminApp)]);
  }
});

const posts = collection(guest, 'posts');
const thisFixture = where('fixture', '==', fixture);
const liveOnly = where('status', '==', 'Live');
const permissionDenied = { code: 'permission-denied' };

test('public readers can fetch a live article', async () => {
  const snapshot = await getDocFromServer(doc(posts, liveId));
  assert.equal(snapshot.data()?.status, 'Live');
});

test('public readers cannot fetch a draft article', async () => {
  await assert.rejects(getDocFromServer(doc(posts, draftId)), permissionDenied);
});

test('a live-only query accepts both the minimum and maximum page size', async () => {
  for (const pageSize of [1, 100]) {
    const snapshot = await getDocsFromServer(query(posts, thisFixture, liveOnly, limit(pageSize)));
    assert.deepEqual(snapshot.docs.map((item) => item.id), [liveId]);
  }
});

test('a live-only query requires an explicit page size within the cap', async () => {
  await assert.rejects(getDocsFromServer(query(posts, thisFixture, liveOnly)), permissionDenied);
  await assert.rejects(getDocsFromServer(query(posts, thisFixture, liveOnly, limit(101))), permissionDenied);
});

test('a page size alone does not grant access to unpublished articles', async () => {
  await assert.rejects(getDocsFromServer(query(posts, thisFixture, limit(100))), permissionDenied);
});

test('workspace owners cannot bypass Express by reading or writing Firestore directly', async () => {
  const workspace = doc(owner, 'workspaces', workspaceId);
  await assert.rejects(getDocFromServer(workspace), permissionDenied);
  await assert.rejects(setDoc(workspace, { ownerId: workspaceId }), permissionDenied);
});
