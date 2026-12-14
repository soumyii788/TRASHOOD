import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { sendOTP, verifyOTP, socialLogin, guestLogin } from '../api/services'
import logoFull from '../assets/trashhood-logo.png'
import DenotationPicture from '../components/DenotationPicture'
import { PICTURES } from '../utils/pictures'
import './Login.css'

const TRASH_IMAGES = [
  { src: PICTURES.plastic.src, label: 'Plastic Containers' },
  { src: PICTURES.paper.src,   label: 'Paper & Newspapers' },
  { src: PICTURES.metal.src,   label: 'Ferrous & Aluminium' },
  { src: PICTURES.copper.src,  label: 'Copper & Wiring' },
  { src: PICTURES.glass.src,   label: 'Sorted Glass' },
  { src: PICTURES.ewaste.src,  label: 'E-Waste Recovery' },
]

const PLACEHOLDER_CLIENT_IDS = new Set([
  'your-client-id.apps.googleusercontent.com',
  'com.yourapp.web',
])

function isConfiguredClientId(value) {
  const trimmed = (value || '').trim()
  return Boolean(trimmed) && !PLACEHOLDER_CLIENT_IDS.has(trimmed)
}

const GOOGLE_CLIENT_ID = isConfiguredClientId(import.meta.env.VITE_GOOGLE_CLIENT_ID)
  ? import.meta.env.VITE_GOOGLE_CLIENT_ID.trim()
  : ''
const APPLE_CLIENT_ID = isConfiguredClientId(import.meta.env.VITE_APPLE_CLIENT_ID)
  ? import.meta.env.VITE_APPLE_CLIENT_ID.trim()
  : ''

const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client'
const APPLE_JS_SRC = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`)
    if (existing) {
      if (existing.complete || existing.dataset.loaded) {
        resolve()
      } else {
        existing.addEventListener('load', resolve, { once: true })
        existing.addEventListener('error', reject, { once: true })
      }
      return
    }
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load ' + src))
    document.head.appendChild(script)
  })
}

async function signInWithGoogle(credentialResponse, setSocialLoading, setError) {
  setError('')
  setSocialLoading(true)
  try {
    const { data } = await socialLogin('google', credentialResponse.credential)
    localStorage.setItem('access_token', data.access)
    localStorage.setItem('refresh_token', data.refresh)
    localStorage.setItem('user_role', data.user?.role || 'CUSTOMER')
    localStorage.removeItem('guest_mode')
    window.location.href = data.user?.role === 'COLLECTOR' ? '/collector' : '/'
  } catch (err) {
    setError(err.response?.data?.error || 'Google sign-in failed. Please try again.')
    setSocialLoading(false)
  }
}

async function signInWithApple(event, setSocialLoading, setError) {
  setError('')
  try {
    const idToken = event.detail?.authorization?.id_token
    if (!idToken) {
      setSocialLoading(false)
      return
    }
    const { data } = await socialLogin('apple', idToken)
    localStorage.setItem('access_token', data.access)
    localStorage.setItem('refresh_token', data.refresh)
    localStorage.setItem('user_role', data.user?.role || 'CUSTOMER')
    localStorage.removeItem('guest_mode')
    window.location.href = data.user?.role === 'COLLECTOR' ? '/collector' : '/'
  } catch (err) {
    setError(err.response?.data?.error || 'Apple sign-in failed. Please try again.')
    setSocialLoading(false)
  }
}

export default function Login() {
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState('CUSTOMER')
  const [otp, setOtp] = useState('')
  const [devOtp, setDevOtp] = useState('')
  const [step, setStep] = useState('phone')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [guestLoading, setGuestLoading] = useState(false)
  const [socialLoading, setSocialLoading] = useState(false)
  const phoneRef = useRef(null)
  const otpBoxRef = useRef(null)

  const handleSendOTP = async (e) => {
    e.preventDefault()
    setError('')
    if (phone.replace(/\D/g, '').length !== 10) {
      setError('Enter a valid 10-digit phone number')
      phoneRef.current?.focus()
      return
    }
    setLoading(true)
    try {
      const { data } = await sendOTP(phone, role)
      setDevOtp(data?.otp ? String(data.otp) : '')
      setStep('otp')
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to send OTP. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOTP = async (e) => {
    e.preventDefault()
    setError('')
    if (otp.length !== 6) {
      setError('Enter the 6-digit OTP')
      otpBoxRef.current?.focus()
      return
    }
    setLoading(true)
    try {
      const { data } = await verifyOTP(phone, otp)
      const userRole = data.user?.role || role || 'CUSTOMER'
      localStorage.setItem('access_token', data.access)
      localStorage.setItem('refresh_token', data.refresh)
      localStorage.setItem('user_role', userRole)
      localStorage.removeItem('guest_mode')
      navigate(userRole === 'COLLECTOR' ? '/collector' : '/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid or expired OTP.')
    } finally {
      setLoading(false)
    }
  }

  const handleGuestLogin = async () => {
    setError('')
    setGuestLoading(true)
    try {
      const { data } = await guestLogin()
      localStorage.setItem('access_token', data.access)
      localStorage.setItem('refresh_token', data.refresh)
      localStorage.setItem('user_role', 'CUSTOMER')
      localStorage.setItem('guest_mode', 'true')
      navigate('/')
    } catch (err) {
      const statusCode = err?.response?.status
      if (statusCode === 403 || statusCode === 404) {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        localStorage.setItem('user_role', 'CUSTOMER')
        localStorage.setItem('guest_mode', 'true')
        navigate('/')
        return
      }
      setError('Could not start guest session. Please try again.')
    } finally {
      setGuestLoading(false)
    }
  }

  useEffect(() => {
    if (step === 'otp') otpBoxRef.current?.focus()
  }, [step])

  useEffect(() => {
    let cancelled = false

    async function initGoogle() {
      if (!GOOGLE_CLIENT_ID) return
      try {
        await loadScript(GOOGLE_GSI_SRC)
      } catch {
        return
      }
      if (cancelled || !window.google?.accounts?.id) return
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (credentialResponse) => signInWithGoogle(credentialResponse, setSocialLoading, setError),
      })
      const slot = document.getElementById('google-btn')
      if (slot) {
        slot.innerHTML = ''
        window.google.accounts.id.renderButton(slot, {
          theme: 'outline',
          size: 'large',
          width: 320,
        })
      }
    }

    async function initApple() {
      if (!APPLE_CLIENT_ID) return
      try {
        await loadScript(APPLE_JS_SRC)
      } catch {
        return
      }
      if (cancelled || !window.AppleID) return
      window.AppleID.auth.init({
        clientId: APPLE_CLIENT_ID,
        scope: 'name email',
        redirectURI: window.location.origin,
        usePopup: true,
      })
    }

    initGoogle()
    initApple()

    function onAppleResponse(e) {
      if (e.detail?.authorization) {
        signInWithApple(e, setSocialLoading, setError)
      } else {
        setSocialLoading(false)
      }
    }
    window.addEventListener('AppleIDSignInOnSuccess', onAppleResponse)
    return () => {
      cancelled = true
      window.removeEventListener('AppleIDSignInOnSuccess', onAppleResponse)
    }
  }, [])

  return (
    <main className="login-wrap">
      <div className="login-hero">
        <div className="login-hero-content">
          <img src={logoFull} alt="Trashhood" className="login-logo" />
          <h1>Turn your scrap into <em>rewards</em></h1>
          <p>Schedule doorstep pickups, earn instant wallet credits, and track every kilo you recycle.</p>

          {/* ── Scrollable image gallery with zoom-on-touch ── */}
          <div className="hero-gallery-wrap">
            <div className="hero-gallery">
              {TRASH_IMAGES.map((img, i) => (
                <div className="hero-gallery-item" key={i}>
                  <img src={img.src} alt={img.label} draggable={false} />
                  <span className="hero-gallery-label">{img.label}</span>
                </div>
              ))}
            </div>
          </div>

          <ul className="login-bullets">
            <li>
              <DenotationPicture name="pickup" className="login-bullet-pic" />
              <span>Free doorstep scrap pickup</span>
            </li>
            <li>
              <DenotationPicture name="wallet" className="login-bullet-pic" />
              <span>Instant digital wallet payout</span>
            </li>
            <li>
              <DenotationPicture name="weighing" className="login-bullet-pic" />
              <span>Transparent weighing &amp; rates</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="login-form-side">
        <div className="login-card">
          {step === 'phone' ? (
            <form onSubmit={handleSendOTP} noValidate>
              <h2>Sign in to Trashhood</h2>
              <p className="login-sub">Access your customer or collector account</p>

              <label className="field-label" htmlFor="phone">Phone number</label>
              <input
                id="phone"
                name="phone_number"
                ref={phoneRef}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                enterKeyHint="next"
                placeholder="10-digit phone number"
                value={phone}
                maxLength={11}
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, ''))
                  if (error) setError('')
                }}
              />

              <label className="field-label" htmlFor="login-role">
                Account role
              </label>
              <select
                id="login-role"
                name="role"
                className="field-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="CUSTOMER">Household / Local Business</option>
                <option value="COLLECTOR">Waste Collector</option>
              </select>

              {error && <p id="login-error" className="login-error" role="alert">{error}</p>}

              <button className="btn-primary" type="submit" disabled={loading || guestLoading}>
                {loading ? 'Sending OTP…' : 'Get OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} noValidate>
              <h2>Enter OTP</h2>
              <p className="login-sub">
                Sent to <strong>{phone}</strong>{' '}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setStep('phone')
                    setOtp('')
                    setDevOtp('')
                    setError('')
                  }}
                >
                  Change
                </button>
              </p>

              <label className="field-label" htmlFor="otp">6-digit code</label>
              <input
                id="otp"
                name="otp_code"
                ref={otpBoxRef}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                placeholder="••••••"
                value={otp}
                maxLength={6}
                required
                aria-invalid={Boolean(error)}
                aria-describedby={
                  [error ? 'login-error' : '', devOtp ? 'dev-otp-hint' : '']
                    .filter(Boolean)
                    .join(' ') || undefined
                }
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, ''))
                  if (error) setError('')
                }}
              />

              {devOtp && (
                <p id="dev-otp-hint" className="login-hint" role="status">
                  Dev OTP: <strong>{devOtp}</strong>
                </p>
              )}

              {error && <p id="login-error" className="login-error" role="alert">{error}</p>}

              <button className="btn-primary" type="submit" disabled={loading || guestLoading}>
                {loading ? 'Verifying…' : 'Verify & Continue'}
              </button>
            </form>
          )}

          <div className="divider"><span>or</span></div>

          <button
            type="button"
            className="guest-btn"
            disabled={loading || guestLoading || socialLoading}
            onClick={handleGuestLogin}
          >
            {guestLoading ? 'Entering as Guest…' : 'Continue as Guest'}
          </button>

          {GOOGLE_CLIENT_ID && (
            <div className="social-row">
              <div id="google-btn" className="social-slot" />
            </div>
          )}

          {APPLE_CLIENT_ID && (
            <div className="social-row">
              <div id="apple-btn" className="social-slot">
                <button
                  type="button"
                  className="social-btn social-btn--apple"
                  disabled={socialLoading || guestLoading}
                  onClick={() => {
                    if (window.AppleID) {
                      setSocialLoading(true)
                      window.AppleID.auth
                        .signIn({ responseMode: 'fragment' })
                        .catch(() => setSocialLoading(false))
                    } else {
                      setError('Apple sign-in is still loading. Please try again.')
                    }
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 16.31c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.61-2.587-7.37-.134-1.47.3-2.95 1.174-4.01.87-1.06 2.14-1.71 3.405-1.71 1.302 0 2.126.87 3.21.87 1.05 0 1.694-.87 3.19-.87 1.132 0 2.33.62 3.184 1.69-2.8 1.53-2.344 5.53.035 6.75z" />
                  </svg>
                  {socialLoading ? 'Signing in…' : 'Continue with Apple'}
                </button>
              </div>
            </div>
          )}

          {!GOOGLE_CLIENT_ID && !APPLE_CLIENT_ID && (
            <p className="social-note">
              Explore instantly as a guest, or sign in with your phone number.
            </p>
          )}

          <p className="login-terms">
            By continuing you agree to our <a href="#">Terms</a> & <a href="#">Privacy Policy</a>.
          </p>
        </div>
      </div>
    </main>
  )
}