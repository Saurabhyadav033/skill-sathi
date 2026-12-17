import { useEffect, useMemo, useState } from 'react'
import type { User } from 'firebase/auth'
import type { FormEvent } from 'react'
import { firebaseConfigured, getFirebaseClient } from './firebase/client'
import { skillOptions } from './skills'
import './MarketplaceWorkspace.css'

type Role = 'worker' | 'contractor' | 'admin'
type ApplicationStatus = 'submitted' | 'shortlisted' | 'rejected' | 'hired' | 'withdrawn'

type Job = {
  id: string
  title: string
  trade: string
  location: string
  shift: string
  payAmount: number
  status: string
  description: string
  schedule: string
  createdAt: string
  contractorId?: string
}

type Application = {
  id: string
  jobId: string
  workerId: string
  workerName: string
  workerTrade: string
  workerPhone: string
  workerExperienceMonths: number
  jobTitle: string
  jobLocation: string
  jobPayAmount: number
  status: ApplicationStatus
  adminNote: string
  createdAt: string
}

type Account = {
  uid: string
  role: Role
  displayName: string
  email: string
  phone: string
  accountStatus: string
  emailVerified: boolean
  skills: string[]
  experienceMonths: number
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function dateText(value: unknown): string {
  const timestampSeconds = value && typeof value === 'object'
    && 'seconds' in value && typeof value.seconds === 'number'
    ? value.seconds
    : null
  const date = timestampSeconds !== null
    ? new Date(timestampSeconds * 1000)
    : typeof value === 'string' || value instanceof Date
      ? new Date(value)
      : null
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
    : ''
}

function formatExperience(months: number): string {
  if (months < 12) return `${months} months' experience`
  const years = Math.floor(months / 12)
  const remainingMonths = months % 12
  return remainingMonths
    ? `${years} years ${remainingMonths} months' experience`
    : `${years} years' experience`
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function isPermissionDenied(error: unknown): boolean {
  return Boolean(error && typeof error === 'object'
    && 'code' in error && error.code === 'permission-denied')
}

function mapJob(id: string, value: Record<string, unknown>): Job {
  const location = value.location
  const locationText = typeof location === 'string'
    ? location
    : location && typeof location === 'object'
      ? [text((location as Record<string, unknown>).area), text((location as Record<string, unknown>).region)]
        .filter(Boolean)
        .join(', ')
      : ''
  return {
    id,
    title: text(value.title, 'Untitled job'),
    trade: text(value.trade, Array.isArray(value.requiredSkills) ? text(value.requiredSkills[0]) : ''),
    location: locationText || 'Location to be confirmed',
    shift: text(value.shift, text(value.workType, 'Flexible')),
    payAmount: number(value.payAmount),
    status: text(value.status, 'open'),
    description: text(value.description),
    schedule: text(value.schedule),
    createdAt: dateText(value.createdAt),
    ...(typeof value.contractorId === 'string' ? { contractorId: value.contractorId } : {}),
  }
}

function mapApplication(id: string, value: Record<string, unknown>): Application {
  const rawStatus = text(value.status, 'submitted')
  const normalizedStatus = rawStatus === 'applied'
    ? 'submitted'
    : rawStatus === 'accepted'
      ? 'hired'
      : rawStatus
  const validStatuses: ApplicationStatus[] = ['submitted', 'shortlisted', 'rejected', 'hired', 'withdrawn']
  return {
    id,
    jobId: text(value.jobId),
    workerId: text(value.workerId),
    workerName: text(value.workerName, 'Worker'),
    workerTrade: text(value.workerTrade),
    workerPhone: text(value.workerPhone),
    workerExperienceMonths: number(value.workerExperienceMonths),
    jobTitle: text(value.jobTitle, 'Job application'),
    jobLocation: text(value.jobLocation),
    jobPayAmount: number(value.jobPayAmount),
    status: validStatuses.includes(normalizedStatus as ApplicationStatus)
      ? normalizedStatus as ApplicationStatus
      : 'submitted',
    adminNote: text(value.adminNote),
    createdAt: dateText(value.createdAt ?? value.appliedAt),
  }
}

function statusLabel(status: ApplicationStatus): string {
  return ({
    submitted: 'Pending',
    shortlisted: 'Shortlisted',
    rejected: 'Rejected',
    hired: 'Hired',
    withdrawn: 'Withdrawn',
  })[status]
}

function useCurrentUser() {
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
          (nextUser) => {
            setUser(nextUser)
            setReady(true)
            setError('')
          },
          (authError) => {
            setError(errorText(authError))
            setReady(true)
          },
        )
      })
      .catch((authError: unknown) => {
        if (active) {
          setError(errorText(authError))
          setReady(true)
        }
      })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  return { user, ready, error, setError }
}

function AccountAccess({
  onError,
  onSuccess,
}: {
  onError: (message: string) => void
  onSuccess: () => void
}) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin')
  const [role, setRole] = useState<'worker' | 'contractor'>('worker')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [organization, setOrganization] = useState('')
  const [businessType, setBusinessType] = useState('')
  const [category, setCategory] = useState<'skilled' | 'unskilled'>('skilled')
  const [skills, setSkills] = useState('')
  const [experience, setExperience] = useState('0')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onError('')
    setBusy(true)
    try {
      const { auth, db } = await getFirebaseClient()
      if (mode === 'signin') {
        const { signInWithEmailAndPassword } = await import('firebase/auth')
        await signInWithEmailAndPassword(auth, email.trim(), password)
        onSuccess()
        return
      }

      const experienceMonths = Number(experience)
      const skillList = skills.split(',').map((skill) => skill.trim()).filter(Boolean)
      if (!Number.isInteger(experienceMonths) || experienceMonths < 0 || experienceMonths > 720) {
        throw new Error('Experience must be a whole number between 0 and 720 months.')
      }
      if (role === 'worker' && category === 'skilled' && skillList.length === 0) {
        throw new Error('Add at least one skill for a skilled worker profile.')
      }
      if (role === 'worker' && skillList.length > 30) {
        throw new Error('Add no more than 30 skills.')
      }
      if (role === 'contractor' && (!organization.trim() || !businessType.trim())) {
        throw new Error('Enter your organization name and business type.')
      }

      const { createUserWithEmailAndPassword, deleteUser, sendEmailVerification } = await import('firebase/auth')
      const { doc, serverTimestamp, writeBatch } = await import('firebase/firestore')
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password)
      const batch = writeBatch(db)
      const userRef = doc(db, 'users', credential.user.uid)
      batch.set(userRef, {
        uid: credential.user.uid,
        role,
        displayName: name.trim(),
        email: credential.user.email,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        accountStatus: 'pending',
        emailVerified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      if (role === 'worker') {
        batch.set(doc(db, 'worker_profiles', credential.user.uid), {
          uid: credential.user.uid,
          category,
          skills: skillList,
          experienceMonths,
          availability: 'available',
          profileVisibility: 'public',
          updatedAt: serverTimestamp(),
        })
      } else {
        batch.set(doc(db, 'contractor_profiles', credential.user.uid), {
          uid: credential.user.uid,
          organizationName: organization.trim(),
          contactName: name.trim(),
          businessType: businessType.trim(),
          verificationStatus: 'unverified',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      }

      try {
        await batch.commit()
      } catch (writeError) {
        try {
          await deleteUser(credential.user)
        } catch {
          throw new Error(`Account profile setup failed and the new sign-in could not be rolled back. Contact support. ${errorText(writeError)}`)
        }
        throw writeError
      }

      await sendEmailVerification(credential.user)
      onSuccess()
    } catch (submitError) {
      onError(errorText(submitError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="market-auth-card" onSubmit={(event) => void submit(event)}>
      <div className="market-auth-heading">
        <div>
          <p className="eyebrow">{mode === 'signin' ? 'WELCOME BACK' : 'JOIN SKILL SATHI'}</p>
          <h3>{mode === 'signin' ? 'Sign in to continue' : 'Create your account'}</h3>
          <p>{mode === 'signin'
            ? 'Use the same account as your Skill Sathi app.'
            : 'Create a worker or contractor account to start using real jobs.'}</p>
        </div>
        <div className="market-auth-toggle" role="group" aria-label="Account action">
          <button type="button" className={mode === 'signin' ? 'is-selected' : ''} onClick={() => setMode('signin')}>Sign in</button>
          <button type="button" className={mode === 'register' ? 'is-selected' : ''} onClick={() => setMode('register')}>Create account</button>
        </div>
      </div>

      {mode === 'register' && (
        <div className="market-form-grid">
          <label>
            Account type
            <select value={role} onChange={(event) => setRole(event.target.value as 'worker' | 'contractor')}>
              <option value="worker">Worker</option>
              <option value="contractor">Contractor / hirer</option>
            </select>
          </label>
          <label>
            Full name
            <input autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            Phone number (optional)
            <input type="tel" autoComplete="tel" maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91…" />
          </label>
          {role === 'worker' ? (
            <>
              <label>
                Work category
                <select value={category} onChange={(event) => setCategory(event.target.value as 'skilled' | 'unskilled')}>
                  <option value="skilled">Skilled</option>
                  <option value="unskilled">General / unskilled</option>
                </select>
              </label>
              <label>
                Experience (months)
                <input type="number" min="0" max="720" step="1" value={experience} onChange={(event) => setExperience(event.target.value)} />
              </label>
              <label className="market-form-wide">
                Skills (comma-separated)
                <input value={skills} onChange={(event) => setSkills(event.target.value)} placeholder="Electrician, wiring, fan repair" />
              </label>
            </>
          ) : (
            <>
              <label>
                Organization name
                <input required maxLength={120} value={organization} onChange={(event) => setOrganization(event.target.value)} />
              </label>
              <label>
                Business type
                <input required maxLength={100} value={businessType} onChange={(event) => setBusinessType(event.target.value)} placeholder="Construction, home services…" />
              </label>
            </>
          )}
        </div>
      )}

      <div className="market-form-grid">
        <label>
          Email
          <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          Password
          <input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={mode === 'register' ? 8 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
      </div>
      <div className="market-auth-footer">
        <p>Admin access is assigned separately by a trusted Firebase project administrator.</p>
        <button className="button button-primary" type="submit" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </div>
    </form>
  )
}

function JobForm({
  role,
  uid,
  onCreated,
  onError,
}: {
  role: Role
  uid: string
  onCreated: () => void
  onError: (message: string) => void
}) {
  const [title, setTitle] = useState('')
  const [trade, setTrade] = useState<string>(skillOptions[0] ?? 'Electrician')
  const [location, setLocation] = useState('')
  const [pay, setPay] = useState('')
  const [shift, setShift] = useState<'Full day' | 'Half day' | 'Urgent' | 'Project'>('Full day')
  const [schedule, setSchedule] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onError('')
    const payAmount = Number(pay)
    if (!Number.isSafeInteger(payAmount) || payAmount < 0) {
      onError('Enter the job budget as a whole number in rupees.')
      return
    }
    setBusy(true)
    try {
      const { db } = await getFirebaseClient()
      const { collection, doc, serverTimestamp, setDoc } = await import('firebase/firestore')
      const jobRef = doc(collection(db, 'jobs'))
      const job: Record<string, unknown> = {
        jobId: jobRef.id,
        title: title.trim(),
        description: description.trim(),
        category: 'skilled',
        requiredSkills: [trade],
        location: location.trim(),
        workType: shift,
        schedule: schedule || '',
        positions: 1,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        trade,
        shift,
        payAmount,
        payCurrency: 'INR',
        requiredTools: [],
        applicantCount: 0,
        postedBy: uid,
      }
      if (role === 'contractor') job.contractorId = uid
      await setDoc(jobRef, job)
      setTitle('')
      setLocation('')
      setPay('')
      setSchedule('')
      setDescription('')
      onCreated()
    } catch (createError) {
      onError(errorText(createError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="market-job-form" onSubmit={(event) => void submit(event)}>
      <div className="market-card-heading">
        <div>
          <p className="eyebrow">NEW OPPORTUNITY</p>
          <h3>Post a real job</h3>
        </div>
        <button className="button button-primary" type="submit" disabled={busy}>
          {busy ? 'Publishing…' : 'Publish job'}
        </button>
      </div>
      <div className="market-form-grid">
        <label>
          Job title
          <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Fan and wiring repair" />
        </label>
        <label>
          Skill
          <select value={trade} onChange={(event) => setTrade(event.target.value)}>
            {skillOptions.map((skill) => <option key={skill}>{skill}</option>)}
          </select>
        </label>
        <label>
          Location
          <input required maxLength={160} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Virar, Vasai…" />
        </label>
        <label>
          Budget (₹)
          <input type="number" min="0" step="1" required value={pay} onChange={(event) => setPay(event.target.value)} placeholder="1200" />
        </label>
        <label>
          Shift
          <select value={shift} onChange={(event) => setShift(event.target.value as typeof shift)}>
            <option>Full day</option>
            <option>Half day</option>
            <option>Urgent</option>
            <option>Project</option>
          </select>
        </label>
        <label>
          Work date / time
          <input type="datetime-local" value={schedule} onChange={(event) => setSchedule(event.target.value)} />
        </label>
        <label className="market-form-wide">
          Job details
          <textarea maxLength={5000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the work and any tools or requirements." />
        </label>
      </div>
    </form>
  )
}

function JobCard({
  job,
  role,
  existingApplication,
  busy,
  onApply,
  onClose,
}: {
  job: Job
  role: Role
  existingApplication?: Application
  busy: boolean
  onApply: (job: Job) => void
  onClose: (job: Job) => void
}) {
  return (
    <article className="market-job-card">
      <div className="market-card-heading">
        <div>
          <span className="market-status">{job.status}</span>
          <h3>{job.title}</h3>
          <p>{job.trade} <span aria-hidden="true">·</span> {job.location}</p>
        </div>
        <strong className="market-pay">₹{job.payAmount.toLocaleString('en-IN')}</strong>
      </div>
      <div className="market-job-meta">
        <span>{job.shift}</span>
        {job.schedule && <span>{job.schedule.replace('T', ' ')}</span>}
        {job.createdAt && <span>Posted {job.createdAt}</span>}
      </div>
      {job.description && <p className="market-description">{job.description}</p>}
      {role === 'worker' && job.status === 'open' && (
        <div className="market-card-actions">
          {existingApplication
            ? <span className={`market-application-state ${existingApplication.status}`}>{statusLabel(existingApplication.status)}</span>
            : <button className="button button-primary" type="button" disabled={busy} onClick={() => onApply(job)}>
              {busy ? 'Applying…' : 'Apply for this job'}
            </button>}
        </div>
      )}
      {(role === 'contractor' || role === 'admin') && job.status === 'open' && (
        <div className="market-card-actions">
          <button className="button button-secondary" type="button" disabled={busy} onClick={() => onClose(job)}>Close job</button>
        </div>
      )}
    </article>
  )
}

function ApplicationCard({
  application,
  role,
  note,
  busy,
  onNoteChange,
  onStatusChange,
  onSaveNote,
}: {
  application: Application
  role: Role
  note: string
  busy: boolean
  onNoteChange: (value: string) => void
  onStatusChange: (status: ApplicationStatus) => void
  onSaveNote: () => void
}) {
  const canManage = role === 'admin' || role === 'contractor'
  return (
    <article className="market-application-card">
      <div className="market-card-heading">
        <div>
          <span className={`market-application-state ${application.status}`}>{statusLabel(application.status)}</span>
          <h3>{role === 'worker' ? application.jobTitle : application.workerName}</h3>
          <p>{role === 'worker'
            ? `${application.jobLocation} · ₹${application.jobPayAmount.toLocaleString('en-IN')}`
            : `${application.workerTrade} · ${application.jobTitle}`}</p>
        </div>
        {canManage && application.workerPhone && (
          <a className="button button-secondary market-call" href={`tel:${application.workerPhone}`}>Call worker</a>
        )}
      </div>
      {role !== 'worker' && (
        <div className="market-worker-meta">
          {application.workerExperienceMonths > 0 && <span>{formatExperience(application.workerExperienceMonths)}</span>}
          {application.createdAt && <span>Applied {application.createdAt}</span>}
          {application.workerPhone && <span>{application.workerPhone}</span>}
        </div>
      )}
      {application.adminNote && <p className="market-admin-note"><strong>Admin note:</strong> {application.adminNote}</p>}
      {canManage && (
        <div className="market-review">
          {application.status === 'submitted' && (
            <>
              <button type="button" className="button button-secondary" disabled={busy} onClick={() => onStatusChange('shortlisted')}>Shortlist</button>
              <button type="button" className="button button-secondary" disabled={busy} onClick={() => onStatusChange('hired')}>Hire</button>
              <button type="button" className="button button-danger" disabled={busy} onClick={() => onStatusChange('rejected')}>Reject</button>
            </>
          )}
          {application.status === 'shortlisted' && (
            <>
              <button type="button" className="button button-secondary" disabled={busy} onClick={() => onStatusChange('hired')}>Hire</button>
              <button type="button" className="button button-danger" disabled={busy} onClick={() => onStatusChange('rejected')}>Reject</button>
            </>
          )}
          {application.status !== 'withdrawn' && (
            <div className="market-note-editor">
              <label>
                Admin note / reason
                <textarea maxLength={500} rows={2} value={note} onChange={(event) => onNoteChange(event.target.value)} placeholder="e.g. Budget mismatch or not available" />
              </label>
              <button className="button button-secondary" type="button" disabled={busy} onClick={onSaveNote}>Save note</button>
            </div>
          )}
          {busy && <span role="status">Saving…</span>}
        </div>
      )}
      {role === 'worker' && application.status === 'submitted' && (
        <button className="button button-secondary" type="button" disabled={busy} onClick={() => onStatusChange('withdrawn')}>
          Withdraw application
        </button>
      )}
    </article>
  )
}

function WorkerPhoneForm({
  phone,
  busy,
  onSave,
}: {
  phone: string
  busy: boolean
  onSave: (phone: string) => void
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    onSave(String(formData.get('phone') ?? '').trim())
  }

  return (
    <form className="market-phone-form" onSubmit={submit}>
      <label>
        Phone for job coordination
        <input name="phone" type="tel" autoComplete="tel" maxLength={32} defaultValue={phone} placeholder="+91…" />
      </label>
      <p>Only shared with a job poster after you apply.</p>
      <button className="button button-secondary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save phone'}</button>
    </form>
  )
}

export default function MarketplaceWorkspace() {
  const auth = useCurrentUser()
  const [accountState, setAccountState] = useState<Account | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [dataError, setDataError] = useState('')
  const [actionError, setActionError] = useState('')
  const [success, setSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [activeTab, setActiveTab] = useState<'jobs' | 'applications'>('jobs')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ApplicationStatus>('all')
  const [busyId, setBusyId] = useState('')
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!auth.user) return

    let active = true
    void (async () => {
      const { db } = await getFirebaseClient()
      const { collection, doc, getDoc, getDocs, orderBy, query, serverTimestamp, updateDoc, where } = await import('firebase/firestore')
      const [accountSnapshot, token] = await Promise.all([
        getDoc(doc(db, 'users', auth.user!.uid)),
        auth.user!.getIdTokenResult(true),
      ])
      if (!accountSnapshot.exists()) {
        throw new Error('No Skill Sathi account profile was found. Sign in using a registered worker or contractor account.')
      }
      setDataError('')

      const accountData = accountSnapshot.data()
      const isAdmin = token.claims.admin === true
      const storedRole = text(accountData.role)
      if (!isAdmin && storedRole !== 'worker' && storedRole !== 'contractor') {
        throw new Error('This account does not have a supported Skill Sathi role.')
      }
      const role: Role = isAdmin ? 'admin' : storedRole as 'worker' | 'contractor'
      const verified = token.claims.email_verified === true
      let accountStatus = text(accountData.accountStatus, 'pending')
      if (verified && accountStatus === 'pending') {
        await updateDoc(doc(db, 'users', auth.user!.uid), {
          accountStatus: 'active',
          emailVerified: true,
          updatedAt: serverTimestamp(),
        })
        accountStatus = 'active'
      }
      const isActive = isAdmin || (verified && accountStatus === 'active')

      let workerSkills: string[] = []
      let experienceMonths = 0
      if (role === 'worker') {
        const profileSnapshot = await getDoc(doc(db, 'worker_profiles', auth.user!.uid))
        if (profileSnapshot.exists()) {
          const profileData = profileSnapshot.data()
          workerSkills = Array.isArray(profileData.skills)
            ? profileData.skills.filter((skill): skill is string => typeof skill === 'string')
            : []
          experienceMonths = number(profileData.experienceMonths)
        }
      }

      const nextAccount: Account = {
        uid: auth.user!.uid,
        role,
        displayName: text(accountData.displayName, auth.user!.displayName ?? 'Skill Sathi member'),
        email: text(accountData.email, auth.user!.email ?? ''),
        phone: text(accountData.phone),
        accountStatus,
        emailVerified: verified,
        skills: workerSkills,
        experienceMonths,
      }

      if (!isActive) {
        if (active) {
          setAccountState(nextAccount)
          setJobs([])
          setApplications([])
        }
        return
      }

      const jobsQuery = role === 'admin'
        ? query(collection(db, 'jobs'), orderBy('createdAt', 'desc'))
        : role === 'contractor'
          ? query(collection(db, 'jobs'), where('contractorId', '==', auth.user!.uid), orderBy('createdAt', 'desc'))
          : query(collection(db, 'jobs'), where('status', '==', 'open'), orderBy('createdAt', 'desc'))
      const applicationsQuery = role === 'admin'
        ? query(collection(db, 'applications'), orderBy('createdAt', 'desc'))
        : role === 'contractor'
          ? query(collection(db, 'applications'), where('contractorId', '==', auth.user!.uid), orderBy('createdAt', 'desc'))
          : query(collection(db, 'applications'), where('workerId', '==', auth.user!.uid), orderBy('createdAt', 'desc'))
      const [jobsSnapshot, applicationsSnapshot] = await Promise.all([
        getDocs(jobsQuery),
        getDocs(applicationsQuery),
      ])
      if (!active) return
      const nextApplications = applicationsSnapshot.docs.map((entry) => mapApplication(entry.id, entry.data()))
      setDataError('')
      setAccountState(nextAccount)
      setJobs(jobsSnapshot.docs.map((entry) => mapJob(entry.id, entry.data())))
      setApplications(nextApplications)
      setNoteDrafts(Object.fromEntries(nextApplications.map((application) => [application.id, application.adminNote])))
    })()
      .catch((loadError: unknown) => {
        if (active) setDataError(errorText(loadError))
      })
      .finally(() => {
        if (active) setLoadedKey(`${auth.user!.uid}:${reloadKey}`)
      })

    return () => {
      active = false
    }
  }, [auth.user, reloadKey])

  const currentUser = auth.user
  const account = accountState?.uid === currentUser?.uid ? accountState : null
  const role = account?.role
  const active = role === 'admin' || (account?.accountStatus === 'active' && account.emailVerified)
  const loading = Boolean(currentUser) && loadedKey !== `${currentUser?.uid}:${reloadKey}`
  const applicationsByJob = useMemo(
    () => new Map(applications.map((application) => [application.jobId, application])),
    [applications],
  )
  const filteredJobs = jobs.filter((job) =>
    [job.title, job.trade, job.location, job.description]
      .some((value) => value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())),
  )
  const filteredApplications = applications.filter((application) => {
    const matchesStatus = statusFilter === 'all' || application.status === statusFilter
    const searchText = role === 'worker'
      ? [application.jobTitle, application.jobLocation]
      : [application.workerName, application.workerTrade, application.jobTitle, application.jobLocation]
    return matchesStatus && searchText.some((value) =>
      value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
    )
  })

  async function signOutCurrentUser() {
    auth.setError('')
    try {
      const { auth: firebaseAuth } = await getFirebaseClient()
      const { signOut } = await import('firebase/auth')
      await signOut(firebaseAuth)
      setSuccess('')
    } catch (signOutError) {
      auth.setError(errorText(signOutError))
    }
  }

  async function refreshVerification() {
    if (!currentUser) return
    setActionError('')
    try {
      await currentUser.reload()
      await currentUser.getIdToken(true)
      setReloadKey((key) => key + 1)
      setSuccess('Verification checked. If your email is verified, your account will be activated.')
    } catch (verificationError) {
      setActionError(errorText(verificationError))
    }
  }

  async function resendVerification() {
    if (!currentUser) return
    setActionError('')
    try {
      const { sendEmailVerification } = await import('firebase/auth')
      await sendEmailVerification(currentUser)
      setSuccess('Verification email sent. Check your inbox and spam folder.')
    } catch (verificationError) {
      setActionError(errorText(verificationError))
    }
  }

  async function applyForJob(job: Job) {
    if (!currentUser || !account) return
    setBusyId(job.id)
    setActionError('')
    setSuccess('')
    try {
      const { db } = await getFirebaseClient()
      const { doc, getDoc, serverTimestamp, setDoc } = await import('firebase/firestore')
      const jobRef = doc(db, 'jobs', job.id)
      const applicationRef = doc(db, 'applications', `${job.id}_${currentUser.uid}`)
      const freshJob = await getDoc(jobRef)
      if (!freshJob.exists() || freshJob.data().status !== 'open') {
        throw new Error('This job is no longer open. Refresh the list and choose another job.')
      }
      if (applications.some((application) => application.jobId === job.id)) {
        throw new Error('You have already applied for this job.')
      }
      const skills = account.skills.join(', ')
      const application: Record<string, unknown> = {
        applicationId: applicationRef.id,
        jobId: job.id,
        workerId: currentUser.uid,
        workerName: account.displayName,
        workerTrade: skills.slice(0, 120) || 'General worker',
        workerExperienceMonths: account.experienceMonths,
        jobTitle: job.title,
        jobLocation: job.location,
        jobPayAmount: job.payAmount,
        status: 'submitted',
        appliedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }
      if (account.phone) application.workerPhone = account.phone
      if (job.contractorId) application.contractorId = job.contractorId
      await setDoc(applicationRef, application)
      setSuccess('Your application was sent to the job poster.')
      setReloadKey((key) => key + 1)
    } catch (applyError) {
      setActionError(isPermissionDenied(applyError)
        ? 'Your application could not be created. You may have already applied, or the job/account is no longer active. Refresh and try again.'
        : errorText(applyError))
    } finally {
      setBusyId('')
    }
  }

  async function updateApplication(application: Application, nextStatus: ApplicationStatus) {
    setBusyId(application.id)
    setActionError('')
    setSuccess('')
    try {
      const { db } = await getFirebaseClient()
      const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore')
      const updates: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      }
      if (nextStatus === 'rejected' && noteDrafts[application.id]?.trim()) {
        updates.adminNote = noteDrafts[application.id].trim().slice(0, 500)
      }
      await updateDoc(doc(db, 'applications', application.id), updates)
      setSuccess(nextStatus === 'withdrawn' ? 'Application withdrawn.' : `Application marked ${statusLabel(nextStatus).toLowerCase()}.`)
      setReloadKey((key) => key + 1)
    } catch (updateError) {
      setActionError(errorText(updateError))
    } finally {
      setBusyId('')
    }
  }

  async function saveNote(application: Application) {
    setBusyId(application.id)
    setActionError('')
    setSuccess('')
    try {
      const { db } = await getFirebaseClient()
      const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore')
      await updateDoc(doc(db, 'applications', application.id), {
        adminNote: (noteDrafts[application.id] ?? '').trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      })
      setSuccess('Admin note saved.')
      setReloadKey((key) => key + 1)
    } catch (noteError) {
      setActionError(errorText(noteError))
    } finally {
      setBusyId('')
    }
  }

  async function closeJob(job: Job) {
    setBusyId(job.id)
    setActionError('')
    setSuccess('')
    try {
      const { db } = await getFirebaseClient()
      const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore')
      await updateDoc(doc(db, 'jobs', job.id), { status: 'closed', updatedAt: serverTimestamp() })
      setSuccess('Job closed.')
      setReloadKey((key) => key + 1)
    } catch (closeError) {
      setActionError(errorText(closeError))
    } finally {
      setBusyId('')
    }
  }

  async function savePhone(phone: string) {
    if (!currentUser) return
    setBusyId('phone')
    setActionError('')
    setSuccess('')
    try {
      const { db } = await getFirebaseClient()
      const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore')
      await updateDoc(doc(db, 'users', currentUser.uid), {
        phone,
        updatedAt: serverTimestamp(),
      })
      setSuccess(phone ? 'Phone number saved. It will be shared only when you apply.' : 'Phone number removed from your profile.')
      setReloadKey((key) => key + 1)
    } catch (phoneError) {
      setActionError(errorText(phoneError))
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="workspace-content marketplace-workspace">
      <div className="section-heading">
        <div>
          <p className="eyebrow">REAL JOBS, REAL APPLICATIONS</p>
          <h2>Hiring workspace</h2>
        </div>
        <p className="section-intro">Jobs and applications are saved in Firestore and protected by account-based rules.</p>
      </div>

      {!firebaseConfigured && (
        <div className="panel-notice" role="status">
          Firebase is not connected yet. Set the Firebase Web App values to enable accounts, jobs, and applications. The preview dashboard remains available without them.
        </div>
      )}
      {auth.error && <p className="panel-error" role="alert">{auth.error}</p>}
      {actionError && <p className="panel-error" role="alert">{actionError}</p>}
      {success && <p className="market-success" role="status">{success}</p>}

      {firebaseConfigured && !auth.ready && <p role="status">Connecting to Firebase…</p>}
      {firebaseConfigured && auth.ready && !currentUser && (
        <AccountAccess
          onError={auth.setError}
          onSuccess={() => {
            auth.setError('')
            setSuccess('Account action completed.')
          }}
        />
      )}

      {currentUser && (
        <div className="market-account-bar">
          <div>
            <span className="eyebrow">{role ? role.toUpperCase() : 'ACCOUNT'}</span>
            <strong>{account?.displayName ?? currentUser.email}</strong>
            {account?.email && <span>{account.email}</span>}
          </div>
          <button className="button button-secondary" type="button" onClick={() => void signOutCurrentUser()}>Sign out</button>
        </div>
      )}

      {currentUser && loading && <p role="status">Loading your hiring workspace…</p>}
      {currentUser && dataError && (
        <div className="panel-error" role="alert">
          <p>{dataError}</p>
          <button className="button button-secondary" type="button" onClick={() => setReloadKey((key) => key + 1)}>Retry</button>
        </div>
      )}
      {currentUser && account && !active && (
        <div className="market-verification">
          <h3>Verify your email to activate your account</h3>
          <p>Use the link sent to {account.email}. Once verified, return here and check again to access jobs.</p>
          <div>
            <button className="button button-primary" type="button" onClick={() => void refreshVerification()}>I verified my email</button>
            <button className="button button-secondary" type="button" onClick={() => void resendVerification()}>Resend verification</button>
          </div>
        </div>
      )}

      {currentUser && account && role && active && (
        <>
          {role === 'worker' && (
            <WorkerPhoneForm
              key={account.uid}
              phone={account.phone}
              busy={busyId === 'phone'}
              onSave={(phone) => void savePhone(phone)}
            />
          )}
          <div className="market-tabs" role="tablist" aria-label="Hiring workspace">
            <button type="button" role="tab" aria-selected={activeTab === 'jobs'} className={activeTab === 'jobs' ? 'is-selected' : ''} onClick={() => setActiveTab('jobs')}>
              {role === 'worker' ? 'Open jobs' : 'Manage jobs'}
            </button>
            <button type="button" role="tab" aria-selected={activeTab === 'applications'} className={activeTab === 'applications' ? 'is-selected' : ''} onClick={() => setActiveTab('applications')}>
              {role === 'worker' ? 'My applications' : 'Applications'} <span>{applications.length}</span>
            </button>
          </div>

          {activeTab === 'jobs' && (
            <>
              {(role === 'contractor' || role === 'admin') && (
                <JobForm
                  role={role}
                  uid={account.uid}
                  onCreated={() => {
                    setSuccess('Job published and saved in Firestore.')
                    setReloadKey((key) => key + 1)
                  }}
                  onError={setActionError}
                />
              )}
              {role === 'worker' && (
                <p className="market-privacy-note">
                  When you apply, your name, skills, experience, and saved phone number (if provided) are shared with the job poster.
                </p>
              )}
              <div className="market-list-heading">
                <div>
                  <h3>{role === 'worker' ? 'Jobs matching your skills' : 'Published jobs'}</h3>
                  <p>{filteredJobs.length} {filteredJobs.length === 1 ? 'job' : 'jobs'}</p>
                </div>
                <label className="market-search">
                  <span className="visually-hidden">Search jobs</span>
                  <input type="search" placeholder="Search title, skill, location" value={search} onChange={(event) => setSearch(event.target.value)} />
                </label>
              </div>
              {jobs.length === 0 && !loading
                ? <p className="worker-empty-state">{role === 'worker' ? 'No open jobs yet. Check back soon.' : 'No jobs posted yet. Publish your first opportunity above.'}</p>
                : filteredJobs.length === 0
                  ? <p className="worker-empty-state">No jobs match your search.</p>
                  : (
                    <div className="market-list">
                      {filteredJobs.map((job) => (
                        <JobCard
                          key={job.id}
                          job={job}
                          role={role}
                          existingApplication={applicationsByJob.get(job.id)}
                          busy={busyId === job.id}
                          onApply={(selectedJob) => void applyForJob(selectedJob)}
                          onClose={(selectedJob) => void closeJob(selectedJob)}
                        />
                      ))}
                    </div>
                  )}
            </>
          )}

          {activeTab === 'applications' && (
            <>
              <div className="market-list-heading">
                <div>
                  <h3>{role === 'worker' ? 'Your applications' : 'Worker applications'}</h3>
                  <p>{filteredApplications.length} {filteredApplications.length === 1 ? 'application' : 'applications'}</p>
                </div>
                <label className="market-search">
                  <span className="visually-hidden">Search applications</span>
                  <input type="search" placeholder={role === 'worker' ? 'Search jobs' : 'Search worker or job'} value={search} onChange={(event) => setSearch(event.target.value)} />
                </label>
              </div>
              <div className="market-filters" aria-label="Filter applications">
                {(['all', 'submitted', 'shortlisted', 'hired', 'rejected', 'withdrawn'] as const).map((filter) => (
                  <button
                    type="button"
                    key={filter}
                    className={statusFilter === filter ? 'is-selected' : ''}
                    aria-pressed={statusFilter === filter}
                    onClick={() => setStatusFilter(filter)}
                  >
                    {filter === 'all' ? 'All' : statusLabel(filter)}
                  </button>
                ))}
              </div>
              {applications.length === 0 && !loading
                ? <p className="worker-empty-state">{role === 'worker' ? 'You have not applied to any jobs yet.' : 'No workers have applied to your jobs yet.'}</p>
                : filteredApplications.length === 0
                  ? <p className="worker-empty-state">No applications match this filter.</p>
                  : (
                    <div className="market-list">
                      {filteredApplications.map((application) => (
                        <ApplicationCard
                          key={application.id}
                          application={application}
                          role={role}
                          note={noteDrafts[application.id] ?? application.adminNote}
                          busy={busyId === application.id}
                          onNoteChange={(value) => setNoteDrafts((drafts) => ({ ...drafts, [application.id]: value }))}
                          onStatusChange={(status) => void updateApplication(application, status)}
                          onSaveNote={() => void saveNote(application)}
                        />
                      ))}
                    </div>
                  )}
            </>
          )}
        </>
      )}
    </div>
  )
}
