import './App.css'
import { firebaseConfigured } from './firebase/client'

const palette = [
  { name: 'Deep navy', value: '#102B50', className: 'swatch-navy' },
  { name: 'Blue', value: '#1769AA', className: 'swatch-blue' },
  { name: 'Light', value: '#F4F7FB', className: 'swatch-light' },
  { name: 'Green', value: '#16A36A', className: 'swatch-green' },
]

function App() {
  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Skill Sathi home">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>Skill Sathi</span>
        </a>
        <span className="environment-pill">
          <span
            className={`status-dot ${firebaseConfigured ? 'is-ready' : 'is-missing'}`}
            aria-hidden="true"
          />
          {firebaseConfigured ? 'Firebase config present' : 'Firebase setup needed'}
        </span>
      </header>

      <section className="hero" id="top" aria-labelledby="page-title">
        <div className="hero-copy">
          <p className="eyebrow"><span /> UI FOUNDATION PREVIEW</p>
          <h1 id="page-title">Right skills.<br /><span>Right people.</span></h1>
          <p className="hero-description">
            A clear, welcoming starting point for connecting skilled workers
            with the people who need them.
          </p>
          <p className="tagline">Right Skills. Right People. Right Work.</p>
          <a className="button button-primary" href="#design-system">
            Explore the design system <span aria-hidden="true">↓</span>
          </a>
        </div>
        <aside className="hero-card" aria-label="Product principles">
          <div className="hero-card-icon" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <path d="M8 25.5 19 36 40 12" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="card-kicker">BUILT AROUND PEOPLE</p>
          <h2>Work should start with trust.</h2>
          <p>Simple profiles. Clear expectations. A human decision at every step.</p>
          <div className="trust-row">
            <span className="trust-icon" aria-hidden="true">✓</span>
            <span>Hiring decisions stay with people</span>
          </div>
        </aside>
        <div className="hero-decoration" aria-hidden="true" />
      </section>

      <section className="foundation-section" id="design-system" aria-labelledby="foundation-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">THE STARTING POINT</p>
            <h2 id="foundation-title">A thoughtful foundation</h2>
          </div>
          <p className="section-intro">
            Shared visual language and clear component states for the web and
            Android applications.
          </p>
        </div>

        <div className="foundation-grid">
          <article className="foundation-card palette-card">
            <div className="card-heading">
              <span className="step-number">01</span>
              <div>
                <h3>Color with purpose</h3>
                <p>Calm, confident, and easy to scan.</p>
              </div>
            </div>
            <div className="swatch-list">
              {palette.map((color) => (
                <div className="swatch-item" key={color.name}>
                  <span className={`swatch ${color.className}`} aria-hidden="true" />
                  <span>{color.name}</span>
                  <code>{color.value}</code>
                </div>
              ))}
            </div>
          </article>

          <article className="foundation-card controls-card">
            <div className="card-heading">
              <span className="step-number">02</span>
              <div>
                <h3>Comfortable controls</h3>
                <p>Visible labels, readable text, clear actions.</p>
              </div>
            </div>
            <label className="field-label" htmlFor="sample-search">Search field</label>
            <div className="input-wrap">
              <span aria-hidden="true">⌕</span>
              <input id="sample-search" type="text" placeholder="Skills, roles, or location" readOnly />
            </div>
            <div className="button-row" aria-label="Button style examples">
              <span className="button button-primary">Primary action</span>
              <span className="button button-secondary">Secondary</span>
            </div>
          </article>

          <article className="foundation-card role-card">
            <div className="card-heading">
              <span className="step-number">03</span>
              <div>
                <h3>One platform, two journeys</h3>
                <p>Distinct paths with a consistent experience.</p>
              </div>
            </div>
            <div className="role-preview">
              <div className="role-icon worker-icon" aria-hidden="true">W</div>
              <div><strong>Find work</strong><span>For workers</span></div>
              <span className="role-arrow" aria-hidden="true">↗</span>
            </div>
            <div className="role-preview">
              <div className="role-icon contractor-icon" aria-hidden="true">C</div>
              <div><strong>Find people</strong><span>For contractors</span></div>
              <span className="role-arrow" aria-hidden="true">↗</span>
            </div>
          </article>
        </div>
        <p className="preview-note">
          This is a visual foundation preview. Authentication and product flows
          are not connected yet.
        </p>
      </section>

      <footer className="site-footer">
        <a className="brand brand-small" href="#top">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>Skill Sathi</span>
        </a>
        <span>Right Skills. Right People. Right Work.</span>
      </footer>
    </main>
  )
}

export default App
