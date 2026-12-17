import { lazy, Suspense, useState } from 'react'
import Dashboard from './Dashboard'
import { firebaseConfigured } from './firebase/client'

const WorkspacePanels = lazy(() => import('./WorkspacePanels'))

export type JobPosting = {
  id: number
  title: string
  skill: string
  location: string
  pay: string
  type: string
}

const initialJobs: JobPosting[] = [
  { id: 1, title: 'Fan and wiring repair', skill: 'Electrician', location: 'Virar', pay: '₹1,200', type: 'Full day' },
  { id: 2, title: 'Bathroom pipe leak', skill: 'Plumber', location: 'Vasai', pay: '₹900', type: 'Half day' },
  { id: 3, title: 'Wardrobe fitting', skill: 'Carpenter', location: 'Virar', pay: '₹2,500', type: 'Project' },
]

function App() {
  const [jobs, setJobs] = useState(initialJobs)
  const [showLiveWorkspace, setShowLiveWorkspace] = useState(firebaseConfigured)

  function addJob(job: Omit<JobPosting, 'id'>) {
    setJobs((current) => [{ ...job, id: Date.now() }, ...current])
  }

  if (showLiveWorkspace) {
    return (
      <main className="live-workspace">
        <div className="live-workspace-bar">
          <div>
            <strong>Live Firebase workspace</strong>
            <span>Account data remains protected by Firebase sign-in and admin claims.</span>
          </div>
          <button type="button" onClick={() => setShowLiveWorkspace(false)}>Back to dashboard</button>
        </div>
        <Suspense fallback={<p role="status">Loading live workspace…</p>}>
          <WorkspacePanels />
        </Suspense>
      </main>
    )
  }

  return (
    <Dashboard
      jobs={jobs}
      onAddJob={addJob}
      onRemoveJob={(jobId) => setJobs((current) => current.filter((job) => job.id !== jobId))}
      onOpenLiveWorkspace={() => setShowLiveWorkspace(true)}
    />
  )
}

export default App
