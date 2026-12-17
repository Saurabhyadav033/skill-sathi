import { useState } from 'react'
import type { FormEvent } from 'react'
import type { JobPosting } from './App'
import { getSkillCategory, skillCategories, skillCatalog, skillOptions, type SkillCategory } from './skills'
import './Dashboard.css'

type DashboardWorker = {
  id: string
  name: string
  skill: string
  city: string
  experience: number
  status: 'approved' | 'pending' | 'rejected'
}

type Application = {
  id: number
  workerId: string
  workerName: string
  workerSkill: string
  workerExperience: number
  rating?: number
  ratingCount?: number
  workerLocation: string
  distance?: string
  jobId: number
  jobTitle: string
  jobDate: string
  jobLocation: string
  jobBudget: string
  appliedAt: string
  contactPhone?: string
  adminNote: string
  status: 'pending' | 'accepted' | 'rejected'
}

type AdminTab = 'Overview' | 'Workers' | 'Jobs' | 'Applications'
type WorkerTab = 'Jobs for me' | 'My applications' | 'My profile'
type ApplicationFilter = 'All' | 'Pending' | 'Accepted' | 'Rejected'

const applicationFilters: ApplicationFilter[] = ['All', 'Pending', 'Accepted', 'Rejected']

const startingWorkers: DashboardWorker[] = [
  { id: 'ramesh', name: 'Ramesh Patil', skill: 'Electrician', city: 'Virar', experience: 6, status: 'approved' },
  { id: 'sunita', name: 'Sunita Yadav', skill: 'Painter', city: 'Vasai', experience: 4, status: 'pending' },
  { id: 'imran', name: 'Imran Shaikh', skill: 'Plumber', city: 'Nalasopara', experience: 8, status: 'pending' },
  { id: 'dinesh', name: 'Dinesh More', skill: 'Carpenter', city: 'Virar', experience: 10, status: 'approved' },
]

const startingApplications: Application[] = [
  {
    id: 1,
    workerId: 'ramesh',
    workerName: 'Ramesh Patil',
    workerSkill: 'Electrician',
    workerExperience: 6,
    rating: 4.8,
    ratingCount: 26,
    workerLocation: 'Virar',
    distance: '1.4 km',
    jobId: 1,
    jobTitle: 'Fan and wiring repair',
    jobDate: '18 Dec 2026 · 9:00 AM',
    jobLocation: 'Virar',
    jobBudget: '₹1,200',
    appliedAt: 'Applied 2 hours ago',
    adminNote: '',
    status: 'pending',
  },
  {
    id: 2,
    workerId: 'imran',
    workerName: 'Imran Shaikh',
    workerSkill: 'Plumber',
    workerExperience: 8,
    rating: 4.7,
    ratingCount: 31,
    workerLocation: 'Nalasopara',
    distance: '3.2 km',
    jobId: 2,
    jobTitle: 'Bathroom pipe leak',
    jobDate: '19 Dec 2026 · 11:30 AM',
    jobLocation: 'Vasai',
    jobBudget: '₹900',
    appliedAt: 'Applied yesterday',
    adminNote: '',
    status: 'accepted',
  },
  {
    id: 3,
    workerId: 'dinesh',
    workerName: 'Dinesh More',
    workerSkill: 'Carpenter',
    workerExperience: 10,
    rating: 4.9,
    ratingCount: 42,
    workerLocation: 'Virar',
    distance: '1.1 km',
    jobId: 3,
    jobTitle: 'Wardrobe fitting',
    jobDate: '20 Dec 2026 · 10:00 AM',
    jobLocation: 'Virar',
    jobBudget: '₹2,500',
    appliedAt: 'Applied 2 days ago',
    adminNote: 'Budget mismatch',
    status: 'rejected',
  },
]

const adminTabs: AdminTab[] = ['Overview', 'Workers', 'Jobs', 'Applications']
const workerTabs: WorkerTab[] = ['Jobs for me', 'My applications', 'My profile']

function ContactIcon({ type }: { type: 'call' | 'whatsapp' }) {
  if (type === 'call') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7.2 3.8 9.4 7.6 7.8 9.2c1 2.2 2.8 4 5 5l1.6-1.6 3.8 2.2-.7 3.5c-.1.6-.7 1-1.3.9C9.8 18.3 5.7 14.2 4.8 7.8c-.1-.6.3-1.2.9-1.3l1.5-.7Z" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 11.6a8 8 0 0 1-11.8 7L4 20l1.4-4.1A8 8 0 1 1 20 11.6Z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7" />
      <path d="M9 8.5c.2-.4.4-.4.7-.4h.5l.8 1.9-.7.8c.5 1 1.3 1.8 2.3 2.3l.8-.7 1.9.8v.5c0 .3 0 .5-.4.7-.5.3-1.1.4-1.6.2-2.1-.6-4.6-3.1-5.2-5.2-.2-.5-.1-1.1.2-1.6Z" />
    </svg>
  )
}

function ContactActions({ application }: { application: Application }) {
  const phone = application.contactPhone?.trim()
  const digits = phone?.replace(/\D/g, '')
  const contacts = [
    { type: 'call' as const, label: 'Call', href: phone ? `tel:${phone}` : undefined },
    { type: 'whatsapp' as const, label: 'WhatsApp', href: digits ? `https://wa.me/${digits}` : undefined },
  ]

  return (
    <div className="application-contact-actions" aria-label={`Contact ${application.workerName}`}>
      {contacts.map(({ type, label, href }) => href ? (
        <a
          className="contact-button"
          href={href}
          key={type}
          target={type === 'whatsapp' ? '_blank' : undefined}
          rel={type === 'whatsapp' ? 'noreferrer' : undefined}
          aria-label={`${label} ${application.workerName}`}
          title={`${label} ${application.workerName}`}
        >
          <ContactIcon type={type} />
          <span>{label}</span>
        </a>
      ) : (
        <button
          className="contact-button"
          type="button"
          key={type}
          disabled
          title="Contact details aren't included in demo data"
          aria-label={`${label} unavailable for ${application.workerName} in demo`}
        >
          <ContactIcon type={type} />
          <span>{label}</span>
        </button>
      ))}
      {!phone && <span className="contact-unavailable">No contact in demo</span>}
    </div>
  )
}

function Dashboard({
  jobs,
  onAddJob,
  onRemoveJob,
  onOpenLiveWorkspace,
}: {
  jobs: JobPosting[]
  onAddJob: (job: Omit<JobPosting, 'id'>) => void
  onRemoveJob: (jobId: number) => void
  onOpenLiveWorkspace: () => void
}) {
  const [role, setRole] = useState<'admin' | 'worker'>('admin')
  const [adminTab, setAdminTab] = useState<AdminTab>('Overview')
  const [workerTab, setWorkerTab] = useState<WorkerTab>('Jobs for me')
  const [workers, setWorkers] = useState(startingWorkers)
  const [workerCategoryFilter, setWorkerCategoryFilter] = useState<'All' | SkillCategory>('All')
  const [applications, setApplications] = useState(startingApplications)
  const [applicationSearch, setApplicationSearch] = useState('')
  const [applicationFilter, setApplicationFilter] = useState<ApplicationFilter>('All')
  const currentWorkerId = 'ramesh'
  const [profile, setProfile] = useState({ name: 'Ramesh Patil', skill: 'Electrician', city: 'Virar', experience: '6' })
  const [profileSaved, setProfileSaved] = useState(false)
  const [jobForm, setJobForm] = useState({ title: '', skill: 'Electrician', city: '', pay: '', type: 'Full day' })

  const currentWorker = workers.find((worker) => worker.id === currentWorkerId) ?? workers[0]
  const pendingWorkers = workers.filter((worker) => worker.status === 'pending').length
  const visibleWorkers = workers.filter((worker) => (
    workerCategoryFilter === 'All' || getSkillCategory(worker.skill) === workerCategoryFilter
  ))
  const catalogueGroups = skillCategories
    .map((category) => ({
      category,
      skills: skillCatalog.filter((skill) => skill.category === category),
    }))
    .filter((group) => group.skills.length > 0)
  const filteredApplications = applications.filter((application) => {
    const query = applicationSearch.trim().toLocaleLowerCase()
    const matchesSearch = !query || [application.workerName, application.jobTitle]
      .some((value) => value.toLocaleLowerCase().includes(query))
    const matchesStatus = applicationFilter === 'All'
      || application.status === applicationFilter.toLocaleLowerCase()
    return matchesSearch && matchesStatus
  })

  function changeRole(nextRole: 'admin' | 'worker') {
    setRole(nextRole)
    setAdminTab('Overview')
    setWorkerTab('Jobs for me')
  }

  function updateWorkerStatus(workerId: string, status: DashboardWorker['status']) {
    setWorkers((current) => current.map((worker) => (
      worker.id === workerId ? { ...worker, status } : worker
    )))
  }

  function updateApplicationStatus(applicationId: number, status: Application['status']) {
    setApplications((current) => current.map((application) => (
      application.id === applicationId
        ? { ...application, status, adminNote: status === 'rejected' ? application.adminNote : '' }
        : application
    )))
  }

  function updateApplicationNote(applicationId: number, adminNote: string) {
    setApplications((current) => current.map((application) => (
      application.id === applicationId ? { ...application, adminNote } : application
    )))
  }

  function handlePostJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!jobForm.title.trim() || !jobForm.pay.trim()) return

    onAddJob({
      title: jobForm.title.trim(),
      skill: jobForm.skill,
      location: jobForm.city.trim() || 'Virar',
      pay: jobForm.pay.trim().startsWith('₹') ? jobForm.pay.trim() : `₹${jobForm.pay.trim()}`,
      type: jobForm.type,
    })
    setJobForm({ title: '', skill: 'Electrician', city: '', pay: '', type: 'Full day' })
  }

  function applyForJob(job: JobPosting) {
    if (applications.some((application) => application.jobId === job.id && application.workerId === currentWorkerId)) return
    setApplications((current) => [{
      id: Date.now(),
      workerId: currentWorkerId,
      workerName: currentWorker?.name ?? profile.name,
      workerSkill: currentWorker?.skill ?? profile.skill,
      workerExperience: currentWorker?.experience ?? Number(profile.experience),
      workerLocation: currentWorker?.city ?? profile.city,
      jobId: job.id,
      jobTitle: job.title,
      jobDate: 'Date to be confirmed',
      jobLocation: job.location,
      jobBudget: job.pay,
      appliedAt: 'Applied just now',
      adminNote: '',
      status: 'pending',
    }, ...current])
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileSaved(true)
    setWorkers((current) => current.map((worker) => (
      worker.id === currentWorkerId
        ? { ...worker, name: profile.name, skill: profile.skill, city: profile.city, experience: Number(profile.experience) || 0 }
        : worker
    )))
  }

  const skillCounts = workers.reduce<Record<string, number>>((counts, worker) => {
    counts[worker.skill] = (counts[worker.skill] ?? 0) + 1
    return counts
  }, {})

  return (
    <main className="dashboard" id="dashboard">
      <div className="dashboard-inner">
        <header className="dashboard-header">
          <a className="dashboard-brand" href="#dashboard" aria-label="Skill Sathi dashboard">
            Skill <span>Sathi</span>
          </a>
          <div className="dashboard-user">
            <span className="demo-badge"><span aria-hidden="true" /> Demo preview</span>
            <span className="dashboard-user-name">{role === 'admin' ? 'Admin' : currentWorker?.name ?? profile.name}</span>
            <button
              className="role-switch"
              type="button"
              onClick={() => changeRole(role === 'admin' ? 'worker' : 'admin')}
            >
              {role === 'admin' ? 'Worker view' : 'Admin view'}
            </button>
          </div>
        </header>

        <nav className="dashboard-tabs" aria-label={`${role} dashboard`}>
          {(role === 'admin' ? adminTabs : workerTabs).map((tab) => {
            const selected = role === 'admin' ? adminTab === tab : workerTab === tab
            return (
              <button
                className={selected ? 'is-selected' : ''}
                type="button"
                key={tab}
                aria-current={selected ? 'page' : undefined}
                onClick={() => role === 'admin' ? setAdminTab(tab as AdminTab) : setWorkerTab(tab as WorkerTab)}
              >
                {tab}
              </button>
            )
          })}
        </nav>

        {role === 'admin' && (
          <section className="dashboard-content" aria-live="polite">
            {adminTab === 'Overview' && (
              <>
                <div className="stat-grid">
                  <article className="stat-card"><strong>{workers.length}</strong><span>Total workers</span></article>
                  <article className="stat-card"><strong>{pendingWorkers}</strong><span>Waiting for approval</span></article>
                  <article className="stat-card"><strong>{jobs.length}</strong><span>Open jobs</span></article>
                  <article className="stat-card"><strong>{applications.length}</strong><span>Applications</span></article>
                </div>
                <section className="dashboard-card">
                  <h1>Workers by skill</h1>
                  <ul className="skill-count-list">
                    {Object.entries(skillCounts).map(([skill, count]) => (
                      <li key={skill}><span>{skill}</span><strong>{count}</strong></li>
                    ))}
                  </ul>
                </section>
              </>
            )}

            {adminTab === 'Workers' && (
              <>
                <section className="dashboard-card">
                  <h1>Workers</h1>
                  <div className="worker-category-filters" role="group" aria-label="Filter workers by skill category">
                    <button
                      className={workerCategoryFilter === 'All' ? 'is-selected' : ''}
                      type="button"
                      aria-pressed={workerCategoryFilter === 'All'}
                      onClick={() => setWorkerCategoryFilter('All')}
                    >
                      All <span>{workers.length}</span>
                    </button>
                    {skillCategories.map((category) => {
                      const count = workers.filter((worker) => getSkillCategory(worker.skill) === category).length
                      return (
                        <button
                          className={workerCategoryFilter === category ? 'is-selected' : ''}
                          type="button"
                          key={category}
                          aria-pressed={workerCategoryFilter === category}
                          onClick={() => setWorkerCategoryFilter(category)}
                        >
                          {category} <span>{count}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="dashboard-list">
                    {visibleWorkers.map((worker) => {
                      const category = getSkillCategory(worker.skill)
                      return (
                        <article className="dashboard-list-row worker-admin-row" key={worker.id}>
                          <div className="row-primary">
                            <strong>{worker.name}</strong>
                            <span>{worker.skill}, {worker.city}, {worker.experience} yrs</span>
                          </div>
                          <span className={`category-tag category-${category.toLowerCase()}`}>{category}</span>
                          <span className={`status-pill ${worker.status}`}>{worker.status}</span>
                          <div className="row-actions">
                            {worker.status !== 'approved' && (
                              <button className="button-approve" type="button" onClick={() => updateWorkerStatus(worker.id, 'approved')}>Approve</button>
                            )}
                            {worker.status !== 'rejected' && (
                              <button className="button-reject" type="button" onClick={() => updateWorkerStatus(worker.id, 'rejected')}>Reject</button>
                            )}
                          </div>
                        </article>
                      )
                    })}
                    {visibleWorkers.length === 0 && (
                      <p className="empty-state">No workers in this category yet. Browse the available skills below.</p>
                    )}
                  </div>
                </section>
                <section className="dashboard-card skill-catalogue">
                  <div className="skill-catalogue-heading">
                    <h2>Skill catalogue</h2>
                    <span>{skillCatalog.length} skills · 5 categories</span>
                  </div>
                  <div className="skill-catalogue-grid">
                    {catalogueGroups.map(({ category, skills }) => (
                      <section className="skill-catalogue-group" key={category}>
                        <h3>{category}</h3>
                        <ul>
                          {skills.map((skill) => <li key={skill.name}>{skill.name}</li>)}
                        </ul>
                      </section>
                    ))}
                  </div>
                </section>
              </>
            )}

            {adminTab === 'Jobs' && (
              <>
                <form className="dashboard-card job-form" onSubmit={handlePostJob}>
                  <h1>Post a job</h1>
                  <div className="job-fields">
                    <label>Title<input value={jobForm.title} onChange={(event) => setJobForm({ ...jobForm, title: event.target.value })} required /></label>
                    <label>Skill
                      <select value={jobForm.skill} onChange={(event) => setJobForm({ ...jobForm, skill: event.target.value })}>
                        {skillOptions.map((skill) => <option key={skill}>{skill}</option>)}
                      </select>
                    </label>
                    <label>City<input placeholder="Virar" value={jobForm.city} onChange={(event) => setJobForm({ ...jobForm, city: event.target.value })} /></label>
                    <label>Pay (₹)<input type="number" min="1" value={jobForm.pay} onChange={(event) => setJobForm({ ...jobForm, pay: event.target.value })} required /></label>
                    <button className="button-primary" type="submit">Post job</button>
                  </div>
                </form>
                <section className="dashboard-card">
                  <h1>Open jobs</h1>
                  <div className="dashboard-list">
                    {jobs.map((job) => (
                      <article className="dashboard-list-row job-row" key={job.id}>
                        <div className="row-primary"><strong>{job.title}</strong><span>{job.skill}, {job.location}, {job.pay}</span></div>
                        <button className="button-reject" type="button" onClick={() => onRemoveJob(job.id)}>Remove</button>
                      </article>
                    ))}
                  </div>
                </section>
              </>
            )}

            {adminTab === 'Applications' && (
              <section className="dashboard-card">
                <h1>Applications</h1>
                <div className="application-toolbar">
                  <label className="application-search">
                    <span className="visually-hidden">Search by worker or job name</span>
                    <input
                      type="search"
                      placeholder="Search worker or job name"
                      value={applicationSearch}
                      onChange={(event) => setApplicationSearch(event.target.value)}
                    />
                  </label>
                  <div className="application-filters" role="group" aria-label="Filter applications by status">
                    {applicationFilters.map((filter) => (
                      <button
                        className={applicationFilter === filter ? 'is-selected' : ''}
                        type="button"
                        key={filter}
                        aria-pressed={applicationFilter === filter}
                        onClick={() => setApplicationFilter(filter)}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="application-result-count" role="status">
                  {filteredApplications.length} {filteredApplications.length === 1 ? 'application' : 'applications'}
                </p>
                <div className="dashboard-list">
                  {filteredApplications.map((application) => (
                    <article className="dashboard-list-row application-row" key={application.id}>
                      <div className="application-card-heading">
                        <div className="row-primary">
                          <strong>{application.workerName} <span className="text-normal">applied for</span> {application.jobTitle}</strong>
                        </div>
                        <span className={`status-pill ${application.status}`}>{application.status}</span>
                      </div>
                      <dl className="application-detail-grid">
                        <div><dt>Skill & experience</dt><dd>{application.workerSkill} · {application.workerExperience} years</dd></div>
                        <div><dt>Rating</dt><dd>{application.rating === undefined ? 'Not rated yet' : `${application.rating.toFixed(1)} / 5 · ${application.ratingCount ?? 0} reviews`}</dd></div>
                        <div><dt>Worker location</dt><dd>{application.workerLocation}{application.distance ? ` · ${application.distance} away` : ''}</dd></div>
                        <div><dt>Job date</dt><dd>{application.jobDate}</dd></div>
                        <div><dt>Job location</dt><dd>{application.jobLocation}</dd></div>
                        <div><dt>Rate / budget</dt><dd>{application.jobBudget}</dd></div>
                      </dl>
                      <div className="application-card-footer">
                        <span className="application-applied-at">{application.appliedAt}</span>
                        <div className="application-card-actions">
                          <ContactActions application={application} />
                          {application.status === 'pending' && (
                            <div className="row-actions">
                              <button className="button-approve" type="button" onClick={() => updateApplicationStatus(application.id, 'accepted')}>Accept</button>
                              <button className="button-reject" type="button" onClick={() => updateApplicationStatus(application.id, 'rejected')}>Reject</button>
                            </div>
                          )}
                        </div>
                      </div>
                      {application.status === 'rejected' && (
                        <label className="application-note">
                          Rejection reason / admin note
                          <textarea
                            rows={2}
                            placeholder="Add a short reason or note"
                            value={application.adminNote}
                            onChange={(event) => updateApplicationNote(application.id, event.target.value)}
                          />
                        </label>
                      )}
                    </article>
                  ))}
                  {applications.length === 0 && <p className="empty-state">No applications yet.</p>}
                  {applications.length > 0 && filteredApplications.length === 0 && (
                    <p className="empty-state">No applications match your search and filters.</p>
                  )}
                </div>
              </section>
            )}
          </section>
        )}

        {role === 'worker' && (
          <section className="dashboard-content" aria-live="polite">
            {workerTab === 'Jobs for me' && (
              <section className="dashboard-card">
                <h1>Jobs for me</h1>
                <div className="dashboard-list">
                  {jobs.map((job) => {
                    const hasApplied = applications.some((application) => application.jobId === job.id && application.workerId === currentWorkerId)
                    return (
                      <article className="dashboard-list-row worker-job-row" key={job.id}>
                        <div className="row-primary"><strong>{job.title}</strong><span>{job.skill}, {job.location} · {job.type}</span></div>
                        <strong className="job-pay">{job.pay}</strong>
                        <button className="button-primary" type="button" disabled={hasApplied} onClick={() => applyForJob(job)}>
                          {hasApplied ? 'Applied' : 'Apply'}
                        </button>
                      </article>
                    )
                  })}
                </div>
              </section>
            )}

            {workerTab === 'My applications' && (
              <section className="dashboard-card">
                <h1>My applications</h1>
                <div className="dashboard-list">
                  {applications.filter((application) => application.workerId === currentWorkerId).map((application) => (
                    <article className="dashboard-list-row" key={application.id}>
                      <div className="row-primary"><strong>{application.jobTitle}</strong><span>Application status</span></div>
                      <span className={`status-pill ${application.status}`}>{application.status}</span>
                    </article>
                  ))}
                  {!applications.some((application) => application.workerId === currentWorkerId) && (
                    <p className="empty-state">You haven’t applied for a job yet.</p>
                  )}
                </div>
              </section>
            )}

            {workerTab === 'My profile' && (
              <form className="dashboard-card profile-form" onSubmit={saveProfile}>
                <h1>My profile</h1>
                <div className="profile-fields">
                  <label>Name<input value={profile.name} onChange={(event) => { setProfile({ ...profile, name: event.target.value }); setProfileSaved(false) }} required /></label>
                  <label>Skill
                    <select value={profile.skill} onChange={(event) => { setProfile({ ...profile, skill: event.target.value }); setProfileSaved(false) }}>
                    {skillOptions.map((skill) => <option key={skill}>{skill}</option>)}
                    </select>
                  </label>
                  <label>City<input value={profile.city} onChange={(event) => { setProfile({ ...profile, city: event.target.value }); setProfileSaved(false) }} required /></label>
                  <label>Years of experience<input type="number" min="0" value={profile.experience} onChange={(event) => { setProfile({ ...profile, experience: event.target.value }); setProfileSaved(false) }} required /></label>
                  <button className="button-primary" type="submit">Save profile</button>
                </div>
                {profileSaved && <p className="profile-saved" role="status">Profile saved in this demo.</p>}
              </form>
            )}
          </section>
        )}

        <footer className="dashboard-footer">
          <span>Demo data is fictional and changes are temporary.</span>
          <button type="button" onClick={onOpenLiveWorkspace}>Open live Firebase workspace</button>
        </footer>
      </div>
    </main>
  )
}

export default Dashboard
