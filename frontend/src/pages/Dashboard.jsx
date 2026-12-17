import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getProfile, getBalance, getPickupHistory,
  getCategories, getPublicCategories, requestPickup, getAddresses,
} from '../api/services'
import heroImg from '../assets/hero-bottle.jpg'
import logoIcon from '../assets/trashhood-icon.png'
import recycleBagImg from '../assets/recycle-bag.jpg'
import DenotationPicture from '../components/DenotationPicture'
import './Page.css'
import './Dashboard.css'

const CURRENT_YEAR = new Date().getFullYear()

function getMinPickupStr() {
  const d = new Date()
  d.setHours(d.getHours() + 2)
  return d.toISOString().slice(0, 16)
}

// ── How It Works steps ──
const STEPS = [
  { pic: 'catalog', title: 'Select Your Scrap', desc: 'Browse categories and estimate the weight of items you want to sell.' },
  { pic: 'schedule', title: 'Schedule a Pickup', desc: 'Pick a date and time. Our collector comes to your doorstep for free.' },
  { pic: 'weighing', title: 'We Weigh & Verify', desc: 'Your scrap is weighed on-site with a calibrated scale. No guesswork.' },
  { pic: 'wallet', title: 'Instant Wallet Credit', desc: 'Earnings hit your wallet the moment the pickup is marked complete.' },
]

// ── Knowledge hub articles ──
const BLOGS = [
  {
    pic: 'mixed',
    tag: 'Recycling Tips',
    title: 'How to Sort Your Scrap at Home',
    excerpt: 'Separating metals, paper and plastic before pickup increases your payout and speeds up the collection. Here\'s a simple room-by-room guide.',
    readTime: '3 min read',
    variant: 'emerald',
  },
  {
    pic: 'copper',
    tag: 'Material Guide',
    title: 'Copper Is the Most Valuable Common Scrap Metal',
    excerpt: 'Copper wire and motor windings from old appliances often yield the highest per-kilo scrap value. Learn which household items contain recoverable copper.',
    readTime: '4 min read',
    variant: 'amber',
  },
  {
    pic: 'ewaste',
    tag: 'Sustainability',
    title: 'Why Recycling Your E-Waste Matters',
    excerpt: 'A single smartphone contains gold, silver and rare earth metals. Disposing electronics responsibly prevents toxic leaching and recovers valuable materials.',
    readTime: '5 min read',
    variant: 'cyan',
  },
]

// ── Schedule Pickup Modal ──
function ScheduleModal({ addresses, onClose, onSuccess }) {
  const navigate = useNavigate()
  const [addressId, setAddressId] = useState(addresses[0]?.id || '')
  const [dateTime, setDateTime] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const minStr = getMinPickupStr()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!addressId) { setError('Please add a pickup address first.'); return }
    if (!dateTime) { setError('Please choose a date & time.'); return }
    setError(''); setLoading(true)
    try {
      await requestPickup({ pickup_address: addressId, scheduled_time: new Date(dateTime).toISOString(), notes })
      onSuccess()
    } catch (err) {
      const d = err?.response?.data
      setError(d?.detail || d?.scheduled_time?.[0] || 'Failed to schedule. Please try again.')
    } finally { setLoading(false) }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" aria-label="Close modal" onClick={onClose}>×</button>
        <DenotationPicture name="schedule" className="modal-pic" />
        <h2>Schedule a Free Pickup</h2>
        <p className="modal-subtitle">We'll send a verified collector to your door.</p>
        <form onSubmit={handleSubmit} className="pickup-form">
          {addresses.length === 0 ? (
            <div className="error-banner">
              No saved address found. Add one to your profile first.
              <button type="button" className="btn-add-addr" onClick={() => navigate('/profile')}>
                + Add address
              </button>
            </div>
          ) : (
            <div className="form-group">
              <label>Pickup Address</label>
              <select value={addressId} onChange={(e) => setAddressId(e.target.value)}>
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>{a.label} — {a.address_line1}, {a.city}</option>
                ))}
              </select>
            </div>
          )}
          <div className="form-group">
            <label>Date & Time</label>
            <input type="datetime-local" value={dateTime} min={minStr}
              onChange={(e) => setDateTime(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Notes <span className="label-note">(optional)</span></label>
            <textarea rows={2} placeholder="e.g. 3 bags of newspaper, old iron rod"
              value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {error && <div className="error-banner">{error}</div>}
          <button type="submit" className="modal-submit-btn" disabled={loading || addresses.length === 0}>
            {loading ? 'Scheduling…' : 'Confirm Pickup'}
          </button>
        </form>
      </div>
    </div>
  )
}

// ── Wave Divider ──
function WaveDivider({ flip = false, topColor = 'var(--bg)', bottomColor = 'var(--bg-subtle)' }) {
  return (
    <div className="wave-divider" style={{ background: bottomColor, transform: flip ? 'scaleX(-1)' : 'none' }}>
      <svg viewBox="0 0 1440 80" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M0,40 C360,80 1080,0 1440,40 L1440,0 L0,0 Z" fill={topColor} />
      </svg>
    </div>
  )
}

// ── Main Dashboard ──
export default function Dashboard() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [balance, setBalance] = useState(0)
  const [pendingBalance, setPendingBalance] = useState(0)
  const [pickupCount, setPickupCount] = useState(0)
  const [categories, setCategories] = useState([])
  const [addresses, setAddresses] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')

  const isGuest = localStorage.getItem('guest_mode') === 'true'
  const hasToken = Boolean(localStorage.getItem('access_token'))

  useEffect(() => {
    if (!hasToken && isGuest) {
      getPublicCategories().then(({ data }) => setCategories((data.results || data).slice(0, 6))).catch(() => {})
      return
    }
    getProfile().then(({ data }) => setProfile(data)).catch(() => {})
    getBalance().then(({ data }) => {
      setBalance(data.balance)
      setPendingBalance(data.pending || 0)
    }).catch(() => {})
    getPickupHistory().then(({ data }) => setPickupCount((data.results || data).length)).catch(() => {})
    getCategories().then(({ data }) => setCategories((data.results || data).slice(0, 6))).catch(() => {})
    getAddresses().then(({ data }) => setAddresses(data.results || data)).catch(() => {})
  }, [hasToken, isGuest])

  const handleSuccess = () => {
    setShowModal(false)
    setSuccessMsg('Pickup scheduled. Track it under My Pickups.')
    setPickupCount((c) => c + 1)
  }

  return (
    <div className="dashboard-root">

      {/* ══════════════════════════════════
           SECTION 1 — HERO
         ══════════════════════════════════ */}
      <section className="hero" style={{ backgroundImage: `url(${heroImg})` }}>
        <div className="hero-overlay" />
        <div className="hero-inner">
          <span
            className="hero-badge"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              width: 'fit-content',
              padding: '0.55rem 0.85rem',
              border: '1px solid rgba(255, 255, 255, 0.35)',
              borderRadius: '0.75rem',
              background: 'rgba(255, 255, 255, 0.14)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
          >
            Scrap Collection &amp; Recycling Platform
          </span>
          <h1
            className="hero-title"
            style={{ fontSize: 'clamp(2.25rem, 5vw, 4.25rem)', lineHeight: 0.98 }}
          >
            Trade.<br />
            <span className="hero-line2">Transform.</span><br />
            <span className="hero-accent">Renew.</span>
          </h1>
          <p className="hero-sub">
            Schedule a <strong>free doorstep pickup</strong>. We weigh your scrap on-site
            and credit your wallet <strong>instantly</strong>.
          </p>
          <div className="hero-actions">
            <button type="button" className="btn-hero-primary" onClick={() => setShowModal(true)}>
              Schedule Free Pickup
            </button>
            <button type="button" className="btn-hero-secondary" onClick={() => navigate('/prices')}>
              View Price List
            </button>
          </div>
          {successMsg && <div className="success-banner">{successMsg}</div>}
        </div>
      </section>

      {/* Wave break: hero → stats */}
      <WaveDivider topColor="var(--hero-wave-top)" bottomColor="var(--bg-subtle)" />

      {/* ══════════════════════════════════
           SECTION 2 — STATS + QUICK ACTIONS
         ══════════════════════════════════ */}
      <section className="section-light">
        <div className="page" style={{ paddingTop: '1rem', paddingBottom: '3rem' }}>
          <p className="section-eyebrow">Your Dashboard</p>
          <h2 className="section-title">
            Welcome back{profile?.first_name ? `, ${profile.first_name}` : ''}
          </h2>
          <div className="stats-grid" style={{ marginTop: '1.5rem' }}>
            {[
              { pic: 'wallet', label: 'Wallet Balance', value: `₹${parseFloat(balance || 0).toFixed(2)}` },
              { pic: 'pickup', label: 'Total Pickups', value: pickupCount },
              { pic: 'verified', label: 'Account Status', value: isGuest ? 'Guest' : 'Active' },
              { pic: 'analytics', label: 'Pending Withdrawals', value: `₹${parseFloat(pendingBalance || 0).toFixed(2)}` },
            ].map((s) => (
              <div className="stat-card" key={s.label}>
                <DenotationPicture name={s.pic} className="stat-pic" />
                <div>
                  <p className="stat-label">{s.label}</p>
                  <h3>{s.value}</h3>
                </div>
              </div>
            ))}
          </div>

          <div className="quick-actions" style={{ marginTop: '1.75rem' }}>
            {[
              { pic: 'schedule', label: 'Schedule Pickup', primary: true, action: () => setShowModal(true) },
              { pic: 'wasteintel', label: 'WasteIntel AI', action: () => navigate('/waste-intel') },
              { pic: 'catalog', label: 'Browse Catalog', action: () => navigate('/catalog') },
              { pic: 'pickup', label: 'Track Pickups', action: () => navigate('/pickups') },
              { pic: 'analytics', label: 'Analytics', action: () => navigate('/analytics') },
              { pic: 'wallet', label: 'My Wallet', action: () => navigate('/wallet') },
              { pic: 'pricelist', label: 'Price List', action: () => navigate('/prices') },
            ].map((q) => (
              <button type="button" key={q.label} className={`quick-btn${q.primary ? ' primary' : ''}`} onClick={q.action}>
                <DenotationPicture name={q.pic} className="qb-pic" />
                <span>{q.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Wave break: stats → how it works */}
      <WaveDivider topColor="var(--bg-subtle)" bottomColor="var(--section-dark-bg)" />

      {/* ══════════════════════════════════
           SECTION 3 — HOW IT WORKS
         ══════════════════════════════════ */}
      <section className="section-dark">
        <div className="page" style={{ paddingTop: '3.5rem', paddingBottom: '4rem' }}>
          <p className="section-eyebrow light">Simple. Transparent. Rewarding.</p>
          <h2 className="section-title light">How It Works</h2>
          <p className="section-sub light">Four steps from doorstep to wallet credit</p>
          <div className="hiw-grid">
            {STEPS.map((s, i) => (
              <div className="hiw-card dark-card" key={i}>
                <div className="hiw-num">{i + 1}</div>
                <DenotationPicture name={s.pic} className="hiw-pic" />
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Wave break: dark → white */}
      <WaveDivider topColor="var(--section-dark-bg)" bottomColor="var(--bg)" />

      {/* ══════════════════════════════════
           SECTION 4 — CATEGORY PREVIEWS
         ══════════════════════════════════ */}
      {categories.length > 0 && (
        <section className="section-white">
          <div className="page" style={{ paddingTop: '1rem', paddingBottom: '3.5rem' }}>
            <p className="section-eyebrow">Live Prices</p>
            <div className="section-header">
              <div>
                <h2 className="section-title">Popular Categories</h2>
              </div>
              <button type="button" className="btn-link" onClick={() => navigate('/prices')}>
                Full price list →
              </button>
            </div>
            <div className="card-grid preview-grid">
              {categories.map((cat) => (
                <div className="card cat-card" key={cat.id}>
                  <div className="cat-icon">
                    <div className="cat-photo-frame">
                      <DenotationPicture category={cat.name} iconUrl={cat.icon} />
                    </div>
                  </div>
                  <h3>{cat.name}</h3>
                  <p className="price">
                    ₹{parseFloat(cat.base_price_per_kg).toFixed(0)}
                    <span>/{cat.unit || 'kg'}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Diagonal image breaker ── */}
      <div className="img-breaker">
        <img src={recycleBagImg} alt="Recycle before and after" />
        <div className="img-breaker-overlay">
          <p className="breaker-tagline">
            "Every kg of scrap you sell <strong>saves energy</strong>, reduces landfill, and puts <strong>money in your pocket</strong>."
          </p>
          <button type="button" className="btn-hero-primary" onClick={() => setShowModal(true)}>
            Start Recycling Today
          </button>
        </div>
      </div>

      {/* ══════════════════════════════════
           SECTION 5 — BLOGS
         ══════════════════════════════════ */}
      <section className="section-blogs">
        <div className="page" style={{ paddingTop: '3.5rem', paddingBottom: '4rem' }}>
          <p className="section-eyebrow">Knowledge Hub</p>
          <h2 className="section-title">From Our Blog</h2>
          <p className="section-sub">Tips, facts and sustainability stories from the Trashhood team</p>
          <div className="blog-grid">
            {BLOGS.map((b, i) => (
              <article className={`blog-card blog-card--${b.variant}`} key={i}>
                <div className="blog-cover-wrap">
                  <DenotationPicture name={b.pic} />
                </div>
                <div className="blog-tag-row">
                  <span className="blog-tag">{b.tag}</span>
                </div>
                <h3 className="blog-title">{b.title}</h3>
                <p className="blog-excerpt">{b.excerpt}</p>
                <div className="blog-footer">
                  <span className="blog-read-time">{b.readTime}</span>
                  <button type="button" className="blog-read-btn" onClick={() => navigate('/catalog')}>View catalog →</button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Wave break: blogs → trust */}
      <WaveDivider topColor="var(--bg-blogs)" bottomColor="var(--section-dark-bg)" />

      {/* ══════════════════════════════════
           SECTION 6 — TRUST INDICATORS
         ══════════════════════════════════ */}
      <section className="section-trust">
        <div className="page" style={{ paddingTop: '3rem', paddingBottom: '3.5rem' }}>
          <p className="section-eyebrow light">Why Choose Us</p>
          <h2 className="section-title light">Built on Trust</h2>
          <div className="trust-grid">
            {[
              { pic: 'pickup', title: 'Doorstep Pickup', desc: 'No trips to a scrap dealer. We come to you.' },
              { pic: 'weighing', title: 'On-Site Weighing', desc: 'Calibrated scales. Transparent measurement.' },
              { pic: 'wallet', title: 'Instant Credit', desc: 'Wallet credited the same day, every time.' },
              { pic: 'verified', title: 'Verified Collectors', desc: 'KYC-verified, trained and rated collectors only.' },
              { pic: 'analytics', title: 'Fair Prices', desc: 'Transparent rates. No haggling, no surprises.' },
              { pic: 'sustainability', title: 'Eco-Responsible', desc: 'All scrap is responsibly recycled or upcycled.' },
            ].map((t) => (
              <div className="trust-item-card" key={t.title}>
                <DenotationPicture name={t.pic} className="trust-item-pic" />
                <h4>{t.title}</h4>
                <p>{t.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════
           FOOTER
         ══════════════════════════════════ */}
      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-top">
            <div className="footer-brand-block">
              <div className="footer-brand">
                <img src={logoIcon} alt="" className="footer-logo" />
                <span>trash<span className="brand-hood">hood</span></span>
              </div>
              <p className="footer-tagline">Responsible recycling, rewarding you.</p>
            </div>
            <div className="footer-links-block">
              <h4>Navigate</h4>
              <button type="button" className="footer-link" onClick={() => navigate('/catalog')}>Catalog</button>
              <button type="button" className="footer-link" onClick={() => navigate('/prices')}>Price List</button>
              <button type="button" className="footer-link" onClick={() => navigate('/pickups')}>My Pickups</button>
              <button type="button" className="footer-link" onClick={() => navigate('/wallet')}>Wallet</button>
            </div>
            <div className="footer-links-block">
              <h4>Contact Us</h4>
              <p className="footer-contact-line">
                <DenotationPicture name="email" className="footer-contact-pic" />
                <a href="mailto:saumyashukla788708@gmail.com">saumyashukla788708@gmail.com</a>
              </p>
              <p className="footer-contact-line">
                <DenotationPicture name="phone" className="footer-contact-pic" />
                <a href="tel:+916306503294">+91 63065 03294</a>
              </p>
              <p className="footer-contact-line">
                <DenotationPicture name="clock" className="footer-contact-pic" />
                <span>Mon–Sat, 8am – 8pm IST</span>
              </p>
            </div>
          </div>
          <div className="footer-bottom">
            <p>© {CURRENT_YEAR} Trashhood. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {showModal && (
        <ScheduleModal addresses={addresses} onClose={() => setShowModal(false)} onSuccess={handleSuccess} />
      )}
    </div>
  )
}
