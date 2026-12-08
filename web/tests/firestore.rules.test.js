import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

const projectId = 'demo-skill-sathi';
const workerUid = 'worker-test';
let testEnvironment;

test.before(async () => {
  const rules = await readFile(
    new URL('../../firebase/firestore.rules', import.meta.url),
    'utf8',
  );
  testEnvironment = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8080, rules },
  });
});

test.after(async () => {
  await testEnvironment?.cleanup();
});

test.beforeEach(async () => {
  await testEnvironment.clearFirestore();
});

test('creates worker and contractor accounts with their role profiles atomically', async () => {
  await provisionAccount(workerUid, 'worker');
  await provisionAccount('contractor-test', 'contractor');

  const workerDb = testEnvironment.authenticatedContext(workerUid, {
    email: `${workerUid}@example.test`,
    email_verified: false,
  }).firestore();
  const worker = await assertSucceeds(getDoc(doc(workerDb, 'worker_profiles', workerUid)));
  assert.equal(worker.exists(), true);

  const contractorUid = 'contractor-test';
  const contractorDb = testEnvironment.authenticatedContext(contractorUid, {
    email: `${contractorUid}@example.test`,
    email_verified: false,
  }).firestore();
  const contractor = await assertSucceeds(
    getDoc(doc(contractorDb, 'contractor_profiles', contractorUid)),
  );
  assert.equal(contractor.exists(), true);
});

test('rejects account or role-profile writes that are not part of the same batch', async () => {
  const uid = 'incomplete-test';
  const db = testEnvironment.authenticatedContext(uid, {
    email: `${uid}@example.test`,
    email_verified: false,
  }).firestore();

  const userOnly = writeBatch(db);
  userOnly.set(doc(db, 'users', uid), userData(uid, 'worker'));
  await assertFails(userOnly.commit());

  const profileOnly = writeBatch(db);
  profileOnly.set(doc(db, 'worker_profiles', uid), workerProfile(uid));
  await assertFails(profileOnly.commit());
});

test('rejects contractor profiles without required organization details', async () => {
  const uid = 'invalid-contractor';
  const db = testEnvironment.authenticatedContext(uid, {
    email: `${uid}@example.test`,
    email_verified: false,
  }).firestore();
  const profile = contractorProfile(uid);
  profile.organizationName = '';

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), userData(uid, 'contractor'));
  batch.set(doc(db, 'contractor_profiles', uid), profile);
  await assertFails(batch.commit());
});

test('allows owners to update editable profile fields without changing protected status', async () => {
  const contractorUid = 'contractor-edit-test';
  await provisionAccount(workerUid, 'worker');
  await provisionAccount(contractorUid, 'contractor');

  const workerDb = testEnvironment.authenticatedContext(workerUid, {
    email: `${workerUid}@example.test`,
    email_verified: false,
  }).firestore();
  const workerBatch = writeBatch(workerDb);
  workerBatch.update(doc(workerDb, 'users', workerUid), {
    displayName: 'Updated Worker',
    updatedAt: serverTimestamp(),
  });
  workerBatch.update(doc(workerDb, 'worker_profiles', workerUid), {
    headline: 'Experienced mason',
    bio: 'Residential construction experience.',
    skills: ['masonry', 'painting'],
    experienceMonths: 24,
    updatedAt: serverTimestamp(),
  });
  await assertSucceeds(workerBatch.commit());

  const contractorDb = testEnvironment.authenticatedContext(contractorUid, {
    email: `${contractorUid}@example.test`,
    email_verified: false,
  }).firestore();
  const contractorBatch = writeBatch(contractorDb);
  contractorBatch.update(doc(contractorDb, 'users', contractorUid), {
    displayName: 'Updated Contractor',
    updatedAt: serverTimestamp(),
  });
  contractorBatch.update(doc(contractorDb, 'contractor_profiles', contractorUid), {
    contactName: 'Updated Contractor',
    organizationName: 'Updated Organization',
    businessType: 'Renovation',
    description: 'Residential renovation projects.',
    updatedAt: serverTimestamp(),
  });
  await assertSucceeds(contractorBatch.commit());

  await assertFails(updateDoc(doc(contractorDb, 'contractor_profiles', contractorUid), {
    verificationStatus: 'verified',
    updatedAt: serverTimestamp(),
  }));
});

test('requires a verified email claim for activation and prevents role changes', async () => {
  await provisionAccount(workerUid, 'worker');
  const pendingDb = testEnvironment.authenticatedContext(workerUid, {
    email: `${workerUid}@example.test`,
    email_verified: false,
  }).firestore();
  const activation = {
    accountStatus: 'active',
    emailVerified: true,
    updatedAt: serverTimestamp(),
  };
  await assertFails(updateDoc(doc(pendingDb, 'users', workerUid), activation));

  const verifiedDb = testEnvironment.authenticatedContext(workerUid, {
    email: `${workerUid}@example.test`,
    email_verified: true,
  }).firestore();
  await assertSucceeds(updateDoc(doc(verifiedDb, 'users', workerUid), activation));
  await assertFails(updateDoc(doc(verifiedDb, 'users', workerUid), {
    role: 'contractor',
    updatedAt: serverTimestamp(),
  }));
});

test('allows active contractors to read only active workers with public profiles', async () => {
  const contractorUid = 'contractor-reader';
  const hiddenUid = 'hidden-worker';
  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', workerUid), activeUser(workerUid, 'worker'));
    batch.set(doc(db, 'users', hiddenUid), activeUser(hiddenUid, 'worker'));
    batch.set(doc(db, 'users', contractorUid), activeUser(contractorUid, 'contractor'));
    batch.set(doc(db, 'worker_profiles', workerUid), workerProfile(workerUid, 'public'));
    batch.set(doc(db, 'worker_profiles', hiddenUid), workerProfile(hiddenUid, 'hidden'));
    await batch.commit();
  });

  const contractorDb = testEnvironment.authenticatedContext(contractorUid, {
    email: `${contractorUid}@example.test`,
    email_verified: true,
  }).firestore();
  const publicProfile = await assertSucceeds(
    getDoc(doc(contractorDb, 'worker_profiles', workerUid)),
  );
  assert.equal(publicProfile.exists(), true);
  await assertFails(getDoc(doc(contractorDb, 'worker_profiles', hiddenUid)));
  await assertFails(getDoc(doc(contractorDb, 'users', workerUid)));

  const unverifiedDb = testEnvironment.authenticatedContext(contractorUid, {
    email: `${contractorUid}@example.test`,
    email_verified: false,
  }).firestore();
  await assertFails(getDoc(doc(unverifiedDb, 'worker_profiles', workerUid)));
});

async function provisionAccount(uid, role) {
  const db = testEnvironment.authenticatedContext(uid, {
    email: `${uid}@example.test`,
    email_verified: false,
  }).firestore();
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), userData(uid, role));
  if (role === 'worker') {
    batch.set(doc(db, 'worker_profiles', uid), workerProfile(uid));
  } else {
    batch.set(doc(db, 'contractor_profiles', uid), contractorProfile(uid));
  }
  await assertSucceeds(batch.commit());
}

function userData(uid, role) {
  return {
    uid,
    role,
    displayName: 'Test User',
    email: `${uid}@example.test`,
    accountStatus: 'pending',
    emailVerified: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function activeUser(uid, role) {
  return {
    uid,
    role,
    displayName: 'Test User',
    email: `${uid}@example.test`,
    accountStatus: 'active',
    emailVerified: true,
  };
}

function workerProfile(uid, profileVisibility = 'public') {
  return {
    uid,
    category: 'skilled',
    skills: ['masonry'],
    experienceMonths: 12,
    availability: 'available',
    profileVisibility,
    updatedAt: serverTimestamp(),
  };
}

function contractorProfile(uid) {
  return {
    uid,
    organizationName: 'Test Organization',
    contactName: 'Test User',
    businessType: 'Construction',
    verificationStatus: 'unverified',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}
