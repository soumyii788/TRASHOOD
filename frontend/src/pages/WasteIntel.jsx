import { useEffect, useRef, useState } from 'react'
import {
  addAddress,
  analyzeWaste,
  getAddresses,
  getWasteSubmissions,
  requestPickupFromSubmission,
} from '../api/services'
import DenotationPicture from '../components/DenotationPicture'
import { PICTURES } from '../utils/pictures'
import './Page.css'
import './Profile.css'

const SAMPLE_WASTE_PHOTOS = [
  {
    label: 'Plastic Bottles',
    src: PICTURES.plastic.src,
    filename: 'plastic-bottles.jpg',
    notes: 'rinsed PET plastic bottles',
    qty: '2.5',
  },
  {
    label: 'Paper & Newspapers',
    src: PICTURES.paper.src,
    filename: 'bundled-paper.jpg',
    notes: 'bundled newspapers and office paper',
    qty: '4.0',
  },
  {
    label: 'E-Waste & Electronics',
    src: PICTURES.ewaste.src,
    filename: 'ewaste-circuit-boards.jpg',
    notes: 'old circuit boards, cables, and phone components',
    qty: '1.5',
  },
]

function getMinPickupStr() {
  const d = new Date()
  d.setHours(d.getHours() + 2)
  return d.toISOString().slice(0, 16)
}

export default function WasteIntel() {
  const [imageFile, setImageFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [quantity, setQuantity] = useState('2.0')
  const [unit, setUnit] = useState('kg')
  const [language, setLanguage] = useState('en')
  const [userNotes, setUserNotes] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef(null)
  const resultSectionRef = useRef(null)

  const [activeResult, setActiveResult] = useState(null)
  const [submissions, setSubmissions] = useState([])
  const [addresses, setAddresses] = useState([])

  // Pickup conversion state
  const [addressId, setAddressId] = useState('')
  const [scheduledTime, setScheduledTime] = useState(getMinPickupStr())
  const [pickupNotes, setPickupNotes] = useState('')
  const [requestingPickup, setRequestingPickup] = useState(false)
  const [pickupMsg, setPickupMsg] = useState('')
  const [pickupErr, setPickupErr] = useState('')

  // Inline quick-address state when no saved addresses exist
  const [showAddrForm, setShowAddrForm] = useState(false)
  const [addrLine1, setAddrLine1] = useState('')
  const [addrCity, setAddrCity] = useState('')
  const [addrState, setAddrState] = useState('')
  const [addrZip, setAddrZip] = useState('')
  const [addrLat, setAddrLat] = useState('')
  const [addrLong, setAddrLong] = useState('')
  const [savingAddr, setSavingAddr] = useState(false)
  const [locating, setLocating] = useState(false)

  useEffect(() => {
    let mounted = true
    getWasteSubmissions()
      .then(({ data }) => {
        if (!mounted) return
        const list = data.results || data || []
        setSubmissions(list)
        if (list.length > 0) {
          setActiveResult((prev) => prev || list[0])
        }
      })
      .catch(() => {})

    getAddresses()
      .then(({ data }) => {
        if (!mounted) return
        const list = data.results || data || []
        setAddresses(list)
        if (list.length > 0) {
          const def = list.find((a) => a.is_default) || list[0]
          setAddressId((prev) => prev || def.id)
        }
      })
      .catch(() => {})

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const setSelectedFile = (file) => {
    setImageFile(file)
    setPreviewUrl(file ? URL.createObjectURL(file) : '')
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    setError('')
    if (!file) {
      setSelectedFile(null)
      return
    }
    setSelectedFile(file)
  }

  const runAnalysis = async (fileToAnalyze, qtyToUse, notesToUse) => {
    setError('')
    setPickupMsg('')
    setPickupErr('')
    if (!fileToAnalyze) {
      setError('Please select a waste image (.jpg, .png, or .webp) to analyze.')
      return
    }
    if (!qtyToUse || parseFloat(qtyToUse) <= 0) {
      setError('Please enter a valid positive quantity.')
      return
    }

    const formData = new FormData()
    formData.append('image', fileToAnalyze)
    formData.append('quantity', qtyToUse)
    formData.append('unit', unit)
    formData.append('language', language)
    formData.append('user_notes', notesToUse)

    setAnalyzing(true)
    try {
      const { data } = await analyzeWaste(formData)
      setActiveResult(data)
      setSubmissions((prev) => [data, ...prev.filter((s) => s.id !== data.id)])
      resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    } catch (err) {
      const d = err?.response?.data
      setError(
        d?.image?.[0] || d?.quantity?.[0] || d?.detail || 'Failed to analyze waste image. Please check inputs.'
      )
    } finally {
      setAnalyzing(false)
    }
  }

  const handleAnalyze = async (e) => {
    e.preventDefault()
    await runAnalysis(imageFile, quantity, userNotes)
  }

  const handleTrySample = async (sample) => {
    setError('')
    try {
      const res = await fetch(sample.src)
      const blob = await res.blob()
      const file = new File([blob], sample.filename, { type: blob.type || 'image/jpeg' })
      setSelectedFile(file)
      setQuantity(sample.qty)
      setUnit('kg')
      setUserNotes(sample.notes)
      if (fileInputRef.current) fileInputRef.current.value = ''
      await runAnalysis(file, sample.qty, sample.notes)
    } catch {
      setError('Could not load sample image. Please upload an image file instead.')
    }
  }

  const handleRequestPickup = async (e) => {
    e.preventDefault()
    if (!activeResult) return
    setPickupErr('')
    setPickupMsg('')
    if (!addressId) {
      setPickupErr('Please add a pickup address in your Profile first.')
      return
    }
    if (!scheduledTime) {
      setPickupErr('Please select a pickup date & time.')
      return
    }

    setRequestingPickup(true)
    try {
      const { data } = await requestPickupFromSubmission(activeResult.id, {
        pickup_address: addressId,
        scheduled_time: new Date(scheduledTime).toISOString(),
        notes: pickupNotes,
      })
      setActiveResult(data.submission)
      setSubmissions((prev) => prev.map((s) => (s.id === data.submission.id ? data.submission : s)))
      setPickupMsg(`Pickup #${String(data.pickup.id).slice(0, 8).toUpperCase()} scheduled. Track it under My Pickups.`)
    } catch (err) {
      const d = err?.response?.data
      setPickupErr(d?.detail || d?.scheduled_time?.[0] || d?.pickup_address?.[0] || 'Could not schedule pickup.')
    } finally {
      setRequestingPickup(false)
    }
  }

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setPickupErr('Geolocation is not supported by this browser.')
      return
    }
    setLocating(true)
    setPickupErr('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setAddrLat(pos.coords.latitude.toFixed(6))
        setAddrLong(pos.coords.longitude.toFixed(6))
        setLocating(false)
      },
      () => {
        setPickupErr('Could not read your location. Enter coordinates manually.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const handleSaveInlineAddress = async () => {
    setPickupErr('')
    if (!addrLine1.trim() || !addrCity.trim() || !addrState.trim() || !addrZip.trim()) {
      setPickupErr('Please fill in address, city, state, and PIN code.')
      return
    }
    if (addrLat === '' || addrLong === '') {
      setPickupErr('Location coordinates are required. Click Use my location or enter lat/long.')
      return
    }
    setSavingAddr(true)
    try {
      const { data } = await addAddress({
        label: 'HOME',
        address_line1: addrLine1.trim(),
        city: addrCity.trim(),
        state: addrState.trim(),
        zip_code: addrZip.trim(),
        lat: parseFloat(addrLat),
        long: parseFloat(addrLong),
        is_default: true,
      })
      setAddresses((prev) => [...prev, data])
      setAddressId(data.id)
      setShowAddrForm(false)
      setAddrLine1('')
      setAddrCity('')
      setAddrState('')
      setAddrZip('')
      setAddrLat('')
      setAddrLong('')
    } catch (err) {
      const d = err?.response?.data
      setPickupErr(d?.detail || 'Could not save address.')
    } finally {
      setSavingAddr(false)
    }
  }

  return (
    <div className="page">
      <div className="page-header-row">
        <DenotationPicture name="wasteintel" className="page-header-pic" />
        <div>
          <h2 className="page-heading">WasteIntel AI</h2>
          <p className="page-subtitle">
            Upload a waste photo to identify material category, get segregation and reuse guidance in English,
            Hindi or Hinglish, view an estimated recyclable value, and book a pickup.
          </p>
        </div>
      </div>

      <div className="profile-grid">
        {/* Upload & Analyze Card */}
        <section className="profile-card">
          <h3>1. Upload Waste Image</h3>
          <form onSubmit={handleAnalyze} className="profile-form" style={{ marginTop: '1rem' }}>
            <div className="form-group">
              <label htmlFor="wi-image">Waste photo (.jpg, .png, .webp)</label>
              <input
                ref={fileInputRef}
                id="wi-image"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
              />
            </div>

            <div>
              <span className="text-secondary" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                Or try a sample waste photo:
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {SAMPLE_WASTE_PHOTOS.map((sample) => (
                  <button
                    key={sample.filename}
                    type="button"
                    className="btn-clear"
                    disabled={analyzing}
                    onClick={() => handleTrySample(sample)}
                    style={{ fontSize: '0.8rem', padding: '0.35rem 0.65rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                  >
                    <img
                      src={sample.src}
                      alt=""
                      aria-hidden="true"
                      style={{ width: 24, height: 18, borderRadius: 4, objectFit: 'cover' }}
                    />
                    <span>{sample.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {previewUrl && (
              <div style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                <img
                  src={previewUrl}
                  alt="Waste preview"
                  style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 8, border: '1px solid var(--border)' }}
                />
                <button
                  type="button"
                  className="btn-clear"
                  onClick={() => {
                    setSelectedFile(null)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                >
                  Clear
                </button>
              </div>
            )}

            <div className="addr-row">
              <div className="form-group">
                <label htmlFor="wi-qty">Quantity</label>
                <input
                  id="wi-qty"
                  type="number"
                  step="0.1"
                  min="0.001"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="wi-unit">Unit</label>
                <select id="wi-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  <option value="kg">kg</option>
                  <option value="unit">unit</option>
                  <option value="litre">litre</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="wi-lang">Language</label>
                <select id="wi-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="en">English</option>
                  <option value="hi">हिंदी (Hindi)</option>
                  <option value="hinglish">Hinglish</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="wi-notes">Notes (optional)</label>
              <textarea
                id="wi-notes"
                rows={2}
                placeholder="e.g. rinsed PET bottles, old newspapers, broken phone charger"
                value={userNotes}
                onChange={(e) => setUserNotes(e.target.value)}
              />
            </div>

            {error && <div className="error-banner">{error}</div>}

            <button type="submit" className="profile-save-btn" disabled={analyzing}>
              {analyzing ? 'Analyzing Waste…' : 'Analyze Waste'}
            </button>
          </form>
        </section>

        {/* AI Result & Valuation & Pickup Card */}
        <section ref={resultSectionRef} className="profile-card">
          <h3>2. AI Identification, Guidance &amp; Valuation</h3>

          {!activeResult ? (
            <div className="state-box" style={{ padding: '2rem 1rem' }}>
              <DenotationPicture name="wasteintel" className="state-pic" />
              <span>Submit an image to see material classification, segregation tips, and estimated value.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <DenotationPicture category={activeResult.predicted_category} className="inline-pic" />
                  <div>
                    <strong className="text-brand" style={{ fontSize: '1.15rem', textTransform: 'capitalize' }}>
                      {activeResult.predicted_category}
                    </strong>
                    <span className="text-secondary" style={{ marginLeft: '0.5rem', fontSize: '0.88rem' }}>
                      Confidence: {(parseFloat(activeResult.confidence_score) * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
                <span className={`badge ${activeResult.is_ai_fallback ? 'credit' : 'success'}`}>
                  {activeResult.is_ai_fallback ? 'Estimated Match' : `AI Vision (${activeResult.provider_name})`}
                </span>
              </div>

              {activeResult.analysis_summary && <p style={{ margin: 0 }}>{activeResult.analysis_summary}</p>}

              <div className="pickup-card pickup-card--tint" style={{ padding: '0.85rem 1rem', boxShadow: 'none' }}>
                <p><strong>Segregation Guidance:</strong> {activeResult.segregation_guidance}</p>
                <p><strong>Disposal Method:</strong> {activeResult.disposal_method}</p>
                {activeResult.reuse_opportunities?.length > 0 && (
                  <div style={{ marginTop: '0.4rem' }}>
                    <strong style={{ fontSize: '0.88rem' }}>Reuse Opportunities:</strong>
                    <ul className="text-secondary" style={{ margin: '0.25rem 0 0 1.2rem', padding: 0, fontSize: '0.86rem' }}>
                      {activeResult.reuse_opportunities.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Smart Valuation Breakdown */}
              <div className="pickup-card" style={{ padding: '0.85rem 1rem', boxShadow: 'none' }}>
                <strong className="text-brand">Smart Waste Valuation</strong>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginTop: '0.5rem' }}>
                  <div>
                    <small className="text-muted">Material Rate</small>
                    <div><strong>₹{parseFloat(activeResult.valuation_breakdown?.rate || activeResult.applied_rate).toFixed(2)}</strong> /{activeResult.applied_unit}</div>
                  </div>
                  <div>
                    <small className="text-muted">Submitted Qty</small>
                    <div><strong>{activeResult.valuation_breakdown?.quantity || activeResult.submitted_quantity}</strong> {activeResult.submitted_unit}</div>
                  </div>
                  <div>
                    <small className="text-muted">Estimated Value</small>
                    <div className="text-brand"><strong>₹{parseFloat(activeResult.valuation_breakdown?.estimated_value || activeResult.estimated_value).toFixed(2)}</strong></div>
                  </div>
                </div>
              </div>

              {/* Request Pickup from Submission */}
              {activeResult.pickup_detail ? (
                <div className="pickup-card pickup-card--tint" style={{ padding: '0.85rem 1rem', boxShadow: 'none' }}>
                  <strong>Linked Pickup #{String(activeResult.pickup_detail.id).slice(0, 8).toUpperCase()}</strong>
                  <p>Status: <span className="badge success">{activeResult.pickup_detail.status}</span></p>
                  <p>Scheduled: {new Date(activeResult.pickup_detail.scheduled_time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                  {parseFloat(activeResult.pickup_detail.actual_collected_weight_kg) > 0 && (
                    <p>Actual Collected Weight: <strong>{activeResult.pickup_detail.actual_collected_weight_kg} kg</strong> | Payout: <strong>₹{parseFloat(activeResult.pickup_detail.total_payout).toFixed(2)}</strong></p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleRequestPickup} className="profile-form" style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
                  <strong>3. Request Pickup for This Waste</strong>
                  {addresses.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span className="text-secondary" style={{ fontSize: '0.85rem' }}>Add a pickup address to schedule collection.</span>
                        <button
                          type="button"
                          className="btn-clear"
                          onClick={() => { setShowAddrForm((s) => !s); setPickupErr('') }}
                        >
                          {showAddrForm ? 'Cancel' : '+ Add Pickup Address'}
                        </button>
                      </div>
                      {showAddrForm && (
                        <div className="pickup-card" style={{ padding: '0.85rem', boxShadow: 'none', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                          <input
                            placeholder="Street / flat / area"
                            value={addrLine1}
                            onChange={(e) => setAddrLine1(e.target.value)}
                          />
                          <div className="addr-row">
                            <input placeholder="City" value={addrCity} onChange={(e) => setAddrCity(e.target.value)} />
                            <input placeholder="State" value={addrState} onChange={(e) => setAddrState(e.target.value)} />
                            <input placeholder="PIN code" value={addrZip} onChange={(e) => setAddrZip(e.target.value)} />
                          </div>
                          <div className="addr-row coords-row">
                            <input placeholder="Latitude" value={addrLat} onChange={(e) => setAddrLat(e.target.value)} inputMode="decimal" />
                            <input placeholder="Longitude" value={addrLong} onChange={(e) => setAddrLong(e.target.value)} inputMode="decimal" />
                            <button type="button" className="geo-btn" onClick={handleUseLocation} disabled={locating}>
                              {locating ? 'Locating…' : 'Use my location'}
                            </button>
                          </div>
                          <button type="button" className="profile-save-btn" onClick={handleSaveInlineAddress} disabled={savingAddr}>
                            {savingAddr ? 'Saving Address…' : 'Save Pickup Address'}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="form-group">
                      <label htmlFor="wi-addr">Pickup Address</label>
                      <select id="wi-addr" value={addressId} onChange={(e) => setAddressId(e.target.value)}>
                        {addresses.map((a) => (
                          <option key={a.id} value={a.id}>{a.label} — {a.address_line1}, {a.city}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="addr-row">
                    <div className="form-group">
                      <label htmlFor="wi-time">Scheduled Date &amp; Time</label>
                      <input
                        id="wi-time"
                        type="datetime-local"
                        value={scheduledTime}
                        min={getMinPickupStr()}
                        onChange={(e) => setScheduledTime(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="wi-pnotes">Pickup Notes</label>
                      <input
                        id="wi-pnotes"
                        placeholder="Gate / landmark"
                        value={pickupNotes}
                        onChange={(e) => setPickupNotes(e.target.value)}
                      />
                    </div>
                  </div>
                  {pickupErr && <div className="error-banner">{pickupErr}</div>}
                  {pickupMsg && <div className="chip" style={{ padding: '0.5rem 0.75rem' }}>{pickupMsg}</div>}
                  <button
                    type="submit"
                    className="schedule-cta-btn"
                    disabled={requestingPickup || addresses.length === 0}
                  >
                    {requestingPickup ? 'Scheduling…' : 'Request Pickup from Submission'}
                  </button>
                </form>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Submission History */}
      <section style={{ marginTop: '2rem' }}>
        <h3 className="section-heading" style={{ marginBottom: '0.75rem' }}>Recent Waste Submissions</h3>
        {submissions.length === 0 ? (
          <p className="text-muted">No WasteIntel submissions yet.</p>
        ) : (
          <div className="pickup-list">
            {submissions.map((s) => (
              <div
                key={s.id}
                className={`pickup-card${activeResult?.id === s.id ? ' pickup-card--selected' : ''}`}
                style={{ cursor: 'pointer' }}
                onClick={() => { setActiveResult(s); setPickupMsg(''); setPickupErr('') }}
              >
                <div className="pickup-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <DenotationPicture category={s.predicted_category} className="inline-pic inline-pic--sm" />
                    <strong style={{ textTransform: 'capitalize' }}>
                      {s.predicted_category} ({s.submitted_quantity} {s.submitted_unit})
                    </strong>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <span className={`badge ${s.is_ai_fallback ? 'credit' : 'success'}`}>
                      {s.is_ai_fallback ? 'Estimated' : 'AI Vision'}
                    </span>
                    <span className="badge credit">Est. ₹{parseFloat(s.estimated_value).toFixed(2)}</span>
                    {s.pickup_detail && <span className="badge success">{s.pickup_detail.status}</span>}
                  </div>
                </div>
                <p>{s.analysis_summary}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
