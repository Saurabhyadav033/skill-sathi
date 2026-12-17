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
  setDoc,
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

test('allows active workers to create one canonical application for an open job', async () => {
  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', workerUid), activeUser(workerUid, 'worker'));
    batch.set(doc(db, 'jobs', 'job-42'), {
      title: 'Fan and wiring repair',
      trade: 'Electrician',
      location: 'Virar',
      shift: 'Full day',
      payAmount: 1200,
      payCurrency: 'INR',
      status: 'open',
      description: 'Install two ceiling fans.',
      requiredTools: ['Screwdriver set', 'Tester'],
      applicantCount: 0,
      postedBy: 'admin-test',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  });

  const workerDb = testEnvironment.authenticatedContext(workerUid, {
    email: `${workerUid}@example.test`,
    email_verified: true,
  }).firestore();
  const applicationId = 'job-42_worker-test';
  const validApplication = {
    applicationId,
    jobId: 'job-42',
    workerId: workerUid,
    workerName: 'Test User',
    workerTrade: 'Electrician',
    workerExperienceMonths: 24,
    workerPhone: '+919876543210',
    jobTitle: 'Fan and wiring repair',
    jobLocation: 'Virar',
    jobPayAmount: 1200,
    status: 'submitted',
    appliedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await assertSucceeds(setDoc(doc(workerDb, 'applications', applicationId), validApplication));
  await assertFails(setDoc(doc(workerDb, 'applications', applicationId), validApplication));
  await assertFails(updateDoc(doc(workerDb, 'applications', applicationId), {
    status: 'hired',
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(workerDb, 'applications', applicationId), {
    status: 'withdrawn',
    updatedAt: serverTimestamp(),
  }));

  await assertFails(setDoc(doc(workerDb, 'applications', 'job-42_wrong-worker'), {
    applicationId: 'job-42_wrong-worker',
    jobId: 'job-42',
    workerId: workerUid,
    workerName: 'Test User',
    workerTrade: 'Electrician',
    jobTitle: 'Fan and wiring repair',
    jobLocation: 'Virar',
    jobPayAmount: 1200,
    status: 'submitted',
    appliedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(workerDb, 'applications', 'job-42_bad-status'), {
    ...validApplication,
    applicationId: 'job-42_bad-status',
    status: 'applied',
  }));

  const adminDb = testEnvironment.authenticatedContext('admin-test', { admin: true }).firestore();
  await assertSucceeds(setDoc(doc(adminDb, 'jobs', 'job-admin'), {
    title: 'AC servicing',
    trade: 'AC & Appliance Technician',
    location: 'Vasai',
    shift: 'Urgent',
    payAmount: 1500,
    payCurrency: 'INR',
    status: 'open',
    applicantCount: 0,
    postedBy: 'admin-test',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test('limits contractor application access and validates review transitions and notes', async () => {
  const contractorUid = 'job-owner';
  const otherContractorUid = 'other-job-owner';
  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', workerUid), activeUser(workerUid, 'worker'));
    batch.set(doc(db, 'users', contractorUid), activeUser(contractorUid, 'contractor'));
    batch.set(doc(db, 'users', otherContractorUid), activeUser(otherContractorUid, 'contractor'));
    batch.set(doc(db, 'jobs', 'owner-job'), {
      jobId: 'owner-job',
      contractorId: contractorUid,
      title: 'Repair wiring',
      trade: 'Electrician',
      location: 'Virar',
      shift: 'Full day',
      payAmount: 1000,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'applications', 'owner-job_worker-test'), {
      applicationId: 'owner-job_worker-test',
      jobId: 'owner-job',
      workerId: workerUid,
      contractorId: contractorUid,
      workerName: 'Test User',
      workerTrade: 'Electrician',
      jobTitle: 'Repair wiring',
      jobLocation: 'Virar',
      jobPayAmount: 1000,
      status: 'submitted',
      appliedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  });

  const ownerDb = testEnvironment.authenticatedContext(contractorUid, {
    email: `${contractorUid}@example.test`,
    email_verified: true,
  }).firestore();
  const otherDb = testEnvironment.authenticatedContext(otherContractorUid, {
    email: `${otherContractorUid}@example.test`,
    email_verified: true,
  }).firestore();
  const applicationRef = doc(ownerDb, 'applications', 'owner-job_worker-test');
  await assertSucceeds(getDoc(applicationRef));
  await assertFails(getDoc(doc(otherDb, 'applications', 'owner-job_worker-test')));
  await assertSucceeds(updateDoc(applicationRef, {
    adminNote: 'Checking schedule',
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(applicationRef, {
    status: 'rejected',
    adminNote: 'Budget mismatch',
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(applicationRef, {
    status: 'rejected',
    adminNote: 'Not available',
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(applicationRef, {
    workerId: otherContractorUid,
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(applicationRef, {
    status: 'hired',
    updatedAt: serverTimestamp(),
  }));
});

test('allows public reads of fictional demo workers but restricts writes to admins', async () => {
  const demoWorker = {
    id: 'example-worker',
    name: 'Example Worker',
    initials: 'EW',
    role: 'Electrician',
    location: 'Jaipur, Rajasthan',
    qualification: 'ITI Certificate',
    experience: '3 years',
    summary: 'Residential electrical repairs.',
    skills: ['Wiring', 'Safety checks'],
  };
  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'demo_workers', demoWorker.id), demoWorker);
  });

  const anonymousDb = testEnvironment.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(anonymousDb, 'demo_workers', demoWorker.id)));
  await assertFails(setDoc(doc(anonymousDb, 'demo_workers', 'unauthorized'), demoWorker));

  const workerDb = testEnvironment.authenticatedContext(workerUid).firestore();
  await assertFails(updateDoc(doc(workerDb, 'demo_workers', demoWorker.id), {
    name: 'Changed by worker',
  }));

  const adminDb = testEnvironment.authenticatedContext('admin-test', { admin: true }).firestore();
  await assertSucceeds(updateDoc(doc(adminDb, 'demo_workers', demoWorker.id), {
    name: 'Updated by admin',
  }));
  await assertFails(setDoc(doc(adminDb, 'demo_workers', 'wrong-id'), demoWorker));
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
