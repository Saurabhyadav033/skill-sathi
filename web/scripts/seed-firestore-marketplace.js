import { readFile } from 'node:fs/promises'
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'

const emulatorAddress = process.env.FIRESTORE_EMULATOR_HOST
if (!emulatorAddress) {
  throw new Error('FIRESTORE_EMULATOR_HOST is not set. Start the Firestore emulator before seeding marketplace data.')
}

const separator = emulatorAddress.lastIndexOf(':')
const host = emulatorAddress.slice(0, separator)
const port = Number(emulatorAddress.slice(separator + 1))
if (separator < 1 || !Number.isInteger(port) || port < 1) {
  throw new Error(`Invalid FIRESTORE_EMULATOR_HOST value: ${emulatorAddress}`)
}

const projectId = 'demo-skill-sathi'
const rules = await readFile(new URL('../../firebase/firestore.rules', import.meta.url), 'utf8')
const environment = await initializeTestEnvironment({
  projectId,
  firestore: { host, port, rules },
})

const jobs = [
  {
    id: 'job-fan-wiring',
    title: 'Fan and wiring repair',
    trade: 'Electrician',
    location: 'Virar',
    shift: 'Full day',
    payAmount: 1200,
    payCurrency: 'INR',
    status: 'open',
    description: 'Install two ceiling fans and check the bedroom switchboard.',
    requiredTools: ['Screwdriver set', 'Tester', 'Pliers'],
    applicantCount: 2,
    postedBy: 'admin-demo',
  },
  {
    id: 'job-pipe-leak',
    title: 'Bathroom pipe leak',
    trade: 'Plumber',
    location: 'Vasai',
    shift: 'Half day',
    payAmount: 900,
    payCurrency: 'INR',
    status: 'open',
    description: 'Inspect and repair a leaking bathroom inlet pipe.',
    requiredTools: ['Pipe wrench', 'Teflon tape'],
    applicantCount: 1,
    postedBy: 'admin-demo',
  },
  {
    id: 'job-wardrobe',
    title: 'Wardrobe fitting',
    trade: 'Carpenter',
    location: 'Nalasopara',
    shift: 'Full day',
    payAmount: 2500,
    payCurrency: 'INR',
    status: 'open',
    description: 'Fit hinges and repair sliding wardrobe doors.',
    requiredTools: ['Drill', 'Measuring tape'],
    applicantCount: 1,
    postedBy: 'admin-demo',
  },
]

const applications = [
  {
    id: 'job-fan-wiring_usr-ramesh',
    jobId: 'job-fan-wiring',
    workerId: 'usr-ramesh',
    workerName: 'Ramesh Patil',
    workerTrade: 'Electrician',
    jobTitle: 'Fan and wiring repair',
    jobLocation: 'Virar',
    jobPayAmount: 1200,
    status: 'applied',
  },
  {
    id: 'job-pipe-leak_usr-imran',
    jobId: 'job-pipe-leak',
    workerId: 'usr-imran',
    workerName: 'Imran Shaikh',
    workerTrade: 'Plumber',
    jobTitle: 'Bathroom pipe leak',
    jobLocation: 'Vasai',
    jobPayAmount: 900,
    status: 'accepted',
  },
  {
    id: 'job-wardrobe_usr-dinesh',
    jobId: 'job-wardrobe',
    workerId: 'usr-dinesh',
    workerName: 'Dinesh More',
    workerTrade: 'Carpenter',
    jobTitle: 'Wardrobe fitting',
    jobLocation: 'Nalasopara',
    jobPayAmount: 2500,
    status: 'rejected',
  },
]

try {
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    const batch = writeBatch(db)
    for (const job of jobs) {
      const { id, ...data } = job
      batch.set(doc(db, 'jobs', id), {
        ...data,
        jobId: id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }
    for (const application of applications) {
      const { id, ...data } = application
      batch.set(doc(db, 'applications', id), {
        ...data,
        appliedAt: serverTimestamp(),
      })
    }
    await batch.commit()
  })
  console.info(`Seeded ${jobs.length} jobs and ${applications.length} applications (${projectId}).`)
} finally {
  await environment.cleanup()
}
