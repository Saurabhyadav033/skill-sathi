import './WorkspacePanels.css'
import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { firebaseConfigured, getFirebaseClient } from './firebase/client'
import { workers, type WorkerProfile } from './workers'
import { skillOptions } from './skills'
import type { FormEvent } from 'react'
import type { JobPosting } from './App'

type Account = {
  uid: string
  role: string
  displayName: string
  email: string
  accountStatus: string
}

type WorkerAccount = {
  account: Account
  profile: Record<string, unknown>
}

type AdminData = {
  uid: string
  workers: WorkerAccount[]
  samples: WorkerProfile[]
  error: string
}

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function usePanelAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!firebaseConfigured)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!firebaseConfigured) return

    let active = true
    let unsubscribe: (() => void) | undefined

    void Promise.all([getFirebaseClient(), import('firebase/auth')])
      .then(([{ auth }, authSdk]) => {
        if (!active) return
        unsubscribe = authSdk.onAuthStateChanged(
          auth,
          (currentUser) => {
            setUser(currentUser)
            setReady(true)
            setError('')
          },
          (authError) => {
            setError(messageFromError(authError))
            setReady(true)
          },
        )
      })
      .catch((authError: unknown) => {
        if (active) {
          setError(messageFromError(authError))
          setReady(true)
        }
      })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  async function signIn(email: string, password: string) {
    setError('')
    try {
      const { auth } = await getFirebaseClient()
      const { signInWithEmailAndPassword } = await import('firebase/auth')
      await signInWithEmailAndPassword(auth, email, password)
    } catch (authError) {
      setError(messageFromError(authError))
    }
  }

  async function signOutCurrentUser() {
    setError('')
    try {
      const { auth } = await getFirebaseClient()
      const { signOut } = await import('firebase/auth')
      await signOut(auth)
    } catch (authError) {
      setError(messageFromError(authError))
    }
  }

  return { user, ready, error, signIn, signOutCurrentUser, setError }
}

function SignInForm({
  title,
  onSignIn,
}: {
  title: string
  onSignIn: (email: string, password: string) => Promise<void>
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void onSignIn(email.trim(), password)
  }

  return (
    <form className="panel-sign-in" onSubmit={handleSubmit}>
      <div>
        <h3>{title}</h3>
        <p>Sign in with your Skill Sathi account.</p>
      </div>
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <button className="button button-primary" type="submit">Sign in</button>
    </form>
  )
}

function WorkerCards({
  profiles,
  emptyMessage,
}: {
  profiles: WorkerProfile[]
  emptyMessage: string
}) {
  if (profiles.length === 0) {
    return <p className="worker-empty-state" role="status">{emptyMessage}</p>
  }

  return (
    <div className="worker-grid" aria-live="polite">
      {profiles.map((worker) => (
        <article className="worker-card" key={worker.id}>
          <div className="worker-card-header">
            <span className="worker-avatar" aria-hidden="true">{worker.initials}</span>
            <div>
              <h3>{worker.name}</h3>
              <p>{worker.role} <span aria-hidden="true">·</span> {worker.location}</p>
            </div>
          </div>
          <div className="worker-detail">
            <span className="detail-label">Qualification</span>
            <strong>{worker.qualification}</strong>
          </div>
          <div className="worker-detail">
            <span className="detail-label">Work experience</span>
            <strong>{worker.experience}</strong>
            <p>{worker.summary}</p>
          </div>
          <ul className="skill-list" aria-label={`${worker.name}'s skills`}>
            {worker.skills.map((skill) => <li key={skill}>{skill}</li>)}
          </ul>
        </article>
      ))}
    </div>
  )
}

function useDemoWorkers() {
  const [profiles, setProfiles] = useState<WorkerProfile[]>(firebaseConfigured ? [] : workers)
  const [loading, setLoading] = useState(firebaseConfigured)
  const [error, setError] = useState('')
  const [source, setSource] = useState(firebaseConfigured ? 'database' : 'local')

  useEffect(() => {
    if (!firebaseConfigured) return

    let active = true
    void getFirebaseClient()
      .then(async ({ db }) => {
        const { collection, getDocs } = await import('firebase/firestore')
        return getDocs(collection(db, 'demo_workers'))
      })
      .then((snapshot) => {
        if (!active) return
        setProfiles(snapshot.docs.map((entry) => entry.data() as WorkerProfile))
        setSource('database')
      })
      .catch((loadError: unknown) => {
        if (active) setError(messageFromError(loadError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return { profiles, loading, error, source }
}

function WorkerAccountCard({
  user,
  onSignOut,
}: {
  user: User
  onSignOut: () => void
}) {
  const [account, setAccount] = useState<Account | null>(null)
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    void getFirebaseClient()
      .then(async ({ db }) => {
        const { doc, getDoc } = await import('firebase/firestore')
        const accountSnapshot = await getDoc(doc(db, 'users', user.uid))
        if (!accountSnapshot.exists()) {
          throw new Error('No Skill Sathi account profile was found for this sign-in.')
        }
        const accountData = accountSnapshot.data() as Account
        if (accountData.role !== 'worker') {
          throw new Error('This account is not registered as a skill worker.')
        }
        const profileSnapshot = await getDoc(doc(db, 'worker_profiles', user.uid))
        if (!profileSnapshot.exists()) {
          throw new Error('Your worker profile is not available yet.')
        }
        if (active) {
          setAccount(accountData)
          setProfile(profileSnapshot.data())
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(messageFromError(loadError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user.uid])

  return (
    <article className="account-card">
      <div className="account-card-heading">
        <div>
          <p className="eyebrow">MY WORKER ACCOUNT</p>
          <h3>{account?.displayName ?? user.email}</h3>
        </div>
        <button className="button button-secondary" type="button" onClick={onSignOut}>Sign out</button>
      </div>
      {loading && <p role="status">Loading your profile…</p>}
      {error && <p className="panel-error" role="alert">{error}</p>}
      {account && profile && (
        <div className="account-details">
          <span><strong>Account status</strong>{account.accountStatus}</span>
          <span><strong>Category</strong>{String(profile.category ?? 'Not set')}</span>
          <span><strong>Experience</strong>{String(profile.experienceMonths ?? 0)} months</span>
          <span><strong>Availability</strong>{String(profile.availability ?? 'Not set')}</span>
          <span className="account-skills">
            <strong>Skills</strong>
            {Array.isArray(profile.skills) && profile.skills.length > 0
              ? profile.skills.join(', ')
              : 'No skills added yet'}
          </span>
        </div>
      )}
    </article>
  )
}

function SkillWorkersPanel() {
  const auth = usePanelAuth()
  const demo = useDemoWorkers()
  const [search, setSearch] = useState('')
  const filteredProfiles = demo.profiles.filter((worker) =>
    [
      worker.name,
      worker.role,
      worker.location,
      worker.qualification,
      worker.experience,
      worker.summary,
      ...worker.skills,
    ].some((value) => value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())),
  )

  return (
    <div className="workspace-content">
      <div className="section-heading">
        <div>
          <p className="eyebrow">SKILLED PEOPLE, CLEAR PROFILES</p>
          <h2>Skill workers</h2>
        </div>
        <p className="section-intro">Explore sample worker profiles or sign in to view your own profile.</p>
      </div>

      {!firebaseConfigured && (
        <p className="panel-notice" role="status">
          Firebase is not configured. Showing fictional preview profiles; configure the local emulator to load database records.
        </p>
      )}
      {auth.error && <p className="panel-error" role="alert">{auth.error}</p>}
      {auth.ready && auth.user
        ? <WorkerAccountCard user={auth.user} onSignOut={() => void auth.signOutCurrentUser()} />
        : auth.ready && firebaseConfigured && (
          <SignInForm title="Worker sign in" onSignIn={auth.signIn} />
        )}

      <div className="directory-heading">
        <div>
          <h3>Example workers</h3>
          <p>{demo.source === 'database' ? 'Profiles loaded from the Firestore demo_workers collection.' : 'Fictional profiles for preview.'}</p>
        </div>
        <label className="worker-search">
          <span aria-hidden="true">⌕</span>
          <span className="visually-hidden">Search workers</span>
          <input
            type="search"
            placeholder="Search workers"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      {demo.error && <p className="panel-error" role="alert">Could not load worker records: {demo.error}</p>}
      {demo.loading && <p role="status">Loading worker records…</p>}
      <WorkerCards
        profiles={filteredProfiles}
        emptyMessage={demo.source === 'database'
          ? 'No example workers are in Firestore yet. Run npm run db:seed after starting the Firestore emulator.'
          : `No sample workers match “${search}”. Try a name, role, or skill.`}
      />
      {demo.source === 'local' && (
        <p className="sample-data-note">These fictional profiles are local preview data, not real employee records.</p>
      )}
    </div>
  )
}

function AdminPanel({ onAddJob }: { onAddJob: (job: Omit<JobPosting, 'id'>) => void }) {
  const auth = usePanelAuth()
  const [roleCheck, setRoleCheck] = useState<{ uid: string; isAdmin: boolean } | null>(null)
  const [adminData, setAdminData] = useState<AdminData | null>(null)
  const [jobTitle, setJobTitle] = useState('')
  const [jobSkill, setJobSkill] = useState('Electrician')
  const [jobLocation, setJobLocation] = useState('Virar')
  const [jobPay, setJobPay] = useState('')
  const [jobType, setJobType] = useState('Full day')
  const { user, setError } = auth
  const currentRoleCheck = roleCheck?.uid === user?.uid ? roleCheck : null
  const isAdmin = currentRoleCheck?.isAdmin === true
  const checkingRole = Boolean(user) && currentRoleCheck === null
  const currentAdminData = adminData?.uid === user?.uid ? adminData : null
  const loading = isAdmin && currentAdminData === null
  const workersInDb = currentAdminData?.workers ?? []
  const sampleWorkers = currentAdminData?.samples ?? []
  const loadError = currentAdminData?.error ?? ''

  useEffect(() => {
    if (!user) return
    let active = true
    void user.getIdTokenResult(true)
      .then((token) => {
        if (active) setRoleCheck({ uid: user.uid, isAdmin: token.claims.admin === true })
      })
      .catch((roleError: unknown) => {
        if (active) {
          setRoleCheck({ uid: user.uid, isAdmin: false })
          setError(messageFromError(roleError))
        }
      })
    return () => {
      active = false
    }
  }, [user, setError])

  useEffect(() => {
    if (!isAdmin || !user) return
    let active = true
    void getFirebaseClient()
      .then(async ({ db }) => {
        const { collection, getDocs } = await import('firebase/firestore')
        const [accountsSnapshot, profilesSnapshot, samplesSnapshot] = await Promise.all([
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'worker_profiles')),
          getDocs(collection(db, 'demo_workers')),
        ])
        const accounts = new Map(
          accountsSnapshot.docs
            .filter((entry) => entry.data().role === 'worker')
            .map((entry) => [entry.id, entry.data() as Account]),
        )
        const profiles = profilesSnapshot.docs
        const workerAccounts = profiles.flatMap((entry) => {
          const account = accounts.get(entry.id)
          return account ? [{ account, profile: entry.data() }] : []
        })
        if (active) {
          setAdminData({
            uid: user.uid,
            workers: workerAccounts,
            samples: samplesSnapshot.docs.map((entry) => entry.data() as WorkerProfile),
            error: '',
          })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setAdminData({
            uid: user.uid,
            workers: [],
            samples: [],
            error: messageFromError(error),
          })
        }
      })
    return () => {
      active = false
    }
  }, [isAdmin, user])

  const activeWorkers = workersInDb.filter(({ account }) => account.accountStatus === 'active').length
  const pendingWorkers = workersInDb.filter(({ account }) => account.accountStatus === 'pending').length

  function handleAddJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!jobTitle.trim() || !jobPay.trim()) return
    onAddJob({
      title: jobTitle.trim(),
      skill: jobSkill,
      location: jobLocation.trim() || 'Virar',
      pay: jobPay.trim().startsWith('₹') ? jobPay.trim() : `₹${jobPay.trim()}`,
      type: jobType,
    })
    setJobTitle('')
    setJobPay('')
  }

  return (
    <div className="workspace-content">
      <div className="section-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h2>Admin panel</h2>
        </div>
        <p className="section-intro">Review registered worker profiles and example records in Firestore.</p>
      </div>

      {!firebaseConfigured && (
        <p className="panel-notice" role="status">
          Configure the local Firebase emulator before signing in to the admin panel.
        </p>
      )}
      {auth.error && <p className="panel-error" role="alert">{auth.error}</p>}
      {auth.ready && !auth.user && firebaseConfigured && (
        <SignInForm title="Admin sign in" onSignIn={auth.signIn} />
      )}
      {auth.ready && auth.user && checkingRole && <p role="status">Checking administrator access…</p>}
      {auth.ready && auth.user && !checkingRole && !isAdmin && (
        <div className="panel-notice" role="alert">
          This account does not have the trusted Firebase admin claim. Ask a project administrator to grant access.
          <button className="button button-secondary" type="button" onClick={() => void auth.signOutCurrentUser()}>
            Sign out
          </button>
        </div>
      )}
      {isAdmin && (
        <>
          <div className="account-card-heading">
            <p>Signed in as {auth.user?.email}</p>
            <button className="button button-secondary" type="button" onClick={() => void auth.signOutCurrentUser()}>
              Sign out
            </button>
          </div>
          <form className="job-post-form" onSubmit={handleAddJob}>
            <div className="job-post-heading">
              <div>
                <p className="eyebrow">NEW OPPORTUNITY</p>
                <h3>Post a job</h3>
              </div>
              <button className="button button-primary" type="submit" disabled={!jobTitle.trim() || !jobPay.trim()}>
                Publish job
              </button>
            </div>
            <div className="job-post-fields">
              <label>
                Job title
                <input value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} placeholder="e.g. AC servicing" required />
              </label>
              <label>
                Skill
                <select value={jobSkill} onChange={(event) => setJobSkill(event.target.value)}>
                {skillOptions.map((skill) => <option key={skill}>{skill}</option>)}
                </select>
              </label>
              <label>
                Location
                <input value={jobLocation} onChange={(event) => setJobLocation(event.target.value)} placeholder="Virar" required />
              </label>
              <label>
                Pay
                <input value={jobPay} onChange={(event) => setJobPay(event.target.value)} placeholder="1200" required />
              </label>
              <label>
                Job type
                <select value={jobType} onChange={(event) => setJobType(event.target.value)}>
                  <option>Full day</option>
                  <option>Half day</option>
                  <option>Project</option>
                </select>
              </label>
            </div>
          </form>
          {loading && <p role="status">Loading admin data…</p>}
          {loadError && <p className="panel-error" role="alert">Could not load admin data: {loadError}</p>}
          <div className="admin-stats">
            <article><span>Registered workers</span><strong>{workersInDb.length}</strong></article>
            <article><span>Active workers</span><strong>{activeWorkers}</strong></article>
            <article><span>Pending workers</span><strong>{pendingWorkers}</strong></article>
            <article><span>Example profiles</span><strong>{sampleWorkers.length}</strong></article>
          </div>
          <div className="directory-heading">
            <div>
              <h3>Registered workers</h3>
              <p>Account records are visible to admins only.</p>
            </div>
          </div>
          {workersInDb.length === 0 && !loading
            ? <p className="worker-empty-state">No registered worker accounts found.</p>
            : (
              <div className="admin-worker-list">
                {workersInDb.map(({ account, profile }) => (
                  <article className="admin-worker-row" key={account.uid}>
                    <div className="worker-avatar" aria-hidden="true">
                      {account.displayName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('')}
                    </div>
                    <div className="admin-worker-identity">
                      <strong>{account.displayName}</strong>
                      <span>{account.email}</span>
                    </div>
                    <span>{String(profile.category ?? 'Category not set')}</span>
                    <span className={`account-status ${account.accountStatus}`}>{account.accountStatus}</span>
                  </article>
                ))}
              </div>
            )}
          <div className="directory-heading">
            <div>
              <h3>Seeded example workers</h3>
              <p>Fictional demo profiles stored in Firestore’s demo_workers collection.</p>
            </div>
          </div>
          <WorkerCards
            profiles={sampleWorkers}
            emptyMessage={loading ? 'Loading demo profiles…' : 'No example profiles in Firestore. Run npm run db:seed after starting the Firestore emulator.'}
          />
        </>
      )}
    </div>
  )
}

export default function WorkspacePanels({
  onAddJob,
}: {
  onAddJob: (job: Omit<JobPosting, 'id'>) => void
}) {
  const [activePanel, setActivePanel] = useState<'workers' | 'admin'>('workers')

  return (
    <section className="workers-section workspace-section" id="workspace" aria-label="Skill Sathi panels">
      <div className="panel-tabs" role="tablist" aria-label="Choose a workspace">
        <button
          className={activePanel === 'workers' ? 'is-selected' : ''}
          type="button"
          role="tab"
          aria-selected={activePanel === 'workers'}
          onClick={() => setActivePanel('workers')}
        >
          Skill workers
        </button>
        <button
          className={activePanel === 'admin' ? 'is-selected' : ''}
          type="button"
          role="tab"
          aria-selected={activePanel === 'admin'}
          onClick={() => setActivePanel('admin')}
        >
          Admin panel
        </button>
      </div>
      <div role="tabpanel">
        {activePanel === 'workers' ? <SkillWorkersPanel /> : <AdminPanel onAddJob={onAddJob} />}
      </div>
    </section>
  )
}
