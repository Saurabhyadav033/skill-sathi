import { readFile } from 'node:fs/promises';
import { doc, writeBatch } from 'firebase/firestore';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';

const emulatorAddress = process.env.FIRESTORE_EMULATOR_HOST;
if (!emulatorAddress) {
  throw new Error(
    'FIRESTORE_EMULATOR_HOST is not set. Start the Firestore emulator before seeding demo workers.',
  );
}

const separator = emulatorAddress.lastIndexOf(':');
const host = emulatorAddress.slice(0, separator);
const port = Number(emulatorAddress.slice(separator + 1));
if (separator < 1 || !Number.isInteger(port) || port < 1) {
  throw new Error(`Invalid FIRESTORE_EMULATOR_HOST value: ${emulatorAddress}`);
}

const projectId = 'demo-skill-sathi';
const [rules, workerJson] = await Promise.all([
  readFile(new URL('../../firebase/firestore.rules', import.meta.url), 'utf8'),
  readFile(new URL('../src/demo-workers.json', import.meta.url), 'utf8'),
]);
const workers = JSON.parse(workerJson);
const environment = await initializeTestEnvironment({
  projectId,
  firestore: { host, port, rules },
});

try {
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    for (const worker of workers) {
      batch.set(doc(db, 'demo_workers', worker.id), worker);
    }
    await batch.commit();
  });
  console.info(`Seeded ${workers.length} fictional profiles into demo_workers (${projectId}).`);
} finally {
  await environment.cleanup();
}
