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
    applicantCount: 0,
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
    applicantCount: 0,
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
    applicantCount: 0,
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
    workerExperienceMonths: 36,
    jobTitle: 'Fan and wiring repair',
    jobLocation: 'Virar',
    jobPayAmount: 1200,
    status: 'submitted',
  },
  {
    id: 'job-pipe-leak_usr-imran',
    jobId: 'job-pipe-leak',
    workerId: 'usr-imran',
    workerName: 'Imran Shaikh',
    workerTrade: 'Plumber',
    workerExperienceMonths: 48,
    jobTitle: 'Bathroom pipe leak',
    jobLocation: 'Vasai',
    jobPayAmount: 900,
    status: 'hired',
  },
  {
    id: 'job-wardrobe_usr-dinesh',
    jobId: 'job-wardrobe',
    workerId: 'usr-dinesh',
    workerName: 'Dinesh More',
    workerTrade: 'Carpenter',
    workerExperienceMonths: 24,
    jobTitle: 'Wardrobe fitting',
    jobLocation: 'Nalasopara',
    jobPayAmount: 2500,
    status: 'rejected',
    adminNote: 'The worker was not available on the requested date.',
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
        applicationId: id,
        appliedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }
    await batch.commit()
  })
  console.info(`Seeded ${jobs.length} jobs and ${applications.length} applications (${projectId}).`)
} finally {
  await environment.cleanup()
}
