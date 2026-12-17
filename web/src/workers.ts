import sampleWorkers from './demo-workers.json'

export type WorkerProfile = {
  id: string
  name: string
  initials: string
  role: string
  location: string
  qualification: string
  experience: string
  summary: string
  skills: string[]
}

export const workers: WorkerProfile[] = sampleWorkers
