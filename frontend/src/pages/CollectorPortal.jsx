import { useEffect, useState } from 'react'
import {
  acceptJob,
  completeJob,
  getAssignedJobs,
  getCollectorProfile,
  getMe,
  getNearbyJobs,
  setCollectorAvailability,
  updateCollectorProfile,
  updateJobStatus,
  weighJob,
} from '../api/services'
import DenotationPicture from '../components/DenotationPicture'
import { getVehiclePicture } from '../utils/pictures'
import './Page.css'

export default function CollectorPortal() {
  const [role, setRole] = useState(null)
  const [collectorProfile, setCollectorProfile] = useState(null)
  const [nearbyJobs, setNearbyJobs] = useState([])
  const [assignedJobs, setAssignedJobs] = useState([])
  const [weightsByJob, setWeightsByJob] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const loadCollectorData = async () => {
    try {
      const meRes = await getMe()
      setRole(meRes.data.role)
      if (meRes.data.role !== 'COLLECTOR') {
        setLoading(false)
        return
      }
      const [profRes, nearbyRes, assignedRes] = await Promise.all([
        getCollectorProfile(),
        getNearbyJobs(),
        getAssignedJobs(),
      ])
      setCollectorProfile(profRes.data)
      setNearbyJobs(nearbyRes.data.results || nearbyRes.data || [])
      const assigned = assignedRes.data.results || assignedRes.data || []
      setAssignedJobs(assigned)

      const initialWeights = {}
      assigned.forEach((job) => {
        initialWeights[job.id] = {}
        ;(job.items || []).forEach((item) => {
          initialWeights[job.id][item.category] =
            parseFloat(item.actual_weight_kg) > 0
              ? item.actual_weight_kg
              : item.estimated_weight_kg || '1.000'
        })
      })
      setWeightsByJob(initialWeights)
    } catch {
      setError('Failed to load collector dashboard.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true
    getMe()
      .then(async (meRes) => {
        if (!mounted) return
        setRole(meRes.data.role)
        if (meRes.data.role !== 'COLLECTOR') {
          setLoading(false)
          return
        }
        const [profRes, nearbyRes, assignedRes] = await Promise.all([
          getCollectorProfile(),
          getNearbyJobs(),
          getAssignedJobs(),
        ])
        if (!mounted) return
        setCollectorProfile(profRes.data)
        setNearbyJobs(nearbyRes.data.results || nearbyRes.data || [])
        const assigned = assignedRes.data.results || assignedRes.data || []
        setAssignedJobs(assigned)
        const initialWeights = {}
        assigned.forEach((job) => {
          initialWeights[job.id] = {}
          ;(job.items || []).forEach((item) => {
            initialWeights[job.id][item.category] =
              parseFloat(item.actual_weight_kg) > 0
                ? item.actual_weight_kg
                : item.estimated_weight_kg || '1.000'
          })
        })
        setWeightsByJob(initialWeights)
      })
      .catch(() => {
        if (mounted) setError('Failed to load collector dashboard.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const handleToggleAvailability = async () => {
    if (!collectorProfile) return
    setMsg('')
    try {
      const { data } = await setCollectorAvailability(!collectorProfile.is_available)
      setCollectorProfile(data)
    } catch {
      setError('Could not update availability.')
    }
  }

  const handleVehicleChange = async (vehicleType) => {
    setError('')
    setMsg('')
    try {
      const { data } = await updateCollectorProfile({ vehicle_type: vehicleType })
      setCollectorProfile(data)
      setMsg(`Vehicle type updated to ${data.vehicle_type}.`)
    } catch {
      setError('Could not update vehicle type.')
    }
  }

  const handleAccept = async (id) => {
    setError('')
    setMsg('')
    try {
      await acceptJob(id)
      setMsg('Pickup accepted and moved to your active jobs.')
      await loadCollectorData()
    } catch (err) {
      setError(err?.response?.data?.detail || 'Job is no longer available.')
      await loadCollectorData()
    }
  }

  const handleStatus = async (id, nextStatus) => {
    setError('')
    setMsg('')
    try {
      await updateJobStatus(id, { status: nextStatus })
      setMsg(`Pickup updated to ${nextStatus}.`)
      await loadCollectorData()
    } catch (err) {
      setError(err?.response?.data?.status || err?.response?.data?.detail || 'Invalid status transition.')
    }
  }

  const handleWeightChange = (jobId, categoryId, val) => {
    setWeightsByJob((prev) => ({
      ...prev,
      [jobId]: {
        ...(prev[jobId] || {}),
        [categoryId]: val,
      },
    }))
  }

  const handleWeighAndComplete = async (job) => {
    setError('')
    setMsg('')
    const jobWeights = weightsByJob[job.id] || {}
    const items = (job.items || []).map((item) => ({
      category: item.category,
      actual_weight_kg: String(jobWeights[item.category] || item.estimated_weight_kg || '1.000'),
    }))

    try {
      if (items.length > 0) {
        await weighJob(job.id, items)
      }
      const { data } = await completeJob(job.id)
      setMsg(`Collection confirmed. Payout ₹${parseFloat(data.total_payout).toFixed(2)} settled.`)
      await loadCollectorData()
    } catch (err) {
      const d = err?.response?.data
      setError(d?.status || d?.items?.[0] || d?.detail || 'Could not record weight / complete job.')
    }
  }

  if (loading) {
    return (
      <div className="page">
        <div className="state-box">
          <div className="spinner" />
          <span>Loading collector portal…</span>
        </div>
      </div>
    )
  }

  if (role !== 'COLLECTOR') {
    return (
      <div className="page">
        <h2 className="page-heading">Collector Portal</h2>
        <div className="price-disclaimer">
          This area is restricted to registered <strong>Collector</strong> accounts.
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="page-header-row" style={{ marginBottom: 0 }}>
          <DenotationPicture name="collector" className="page-header-pic" />
          <div>
            <h2 className="page-heading">Collector Pickup Portal</h2>
            <p className="page-subtitle" style={{ margin: 0 }}>
              View available pickup requests, accept jobs, record collected weights, and confirm collections.
            </p>
          </div>
        </div>
        {collectorProfile && (
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <img
              src={getVehiclePicture(collectorProfile.vehicle_type).src}
              alt=""
              aria-hidden="true"
              className="denotation-pic inline-pic"
            />
            <select
              aria-label="Vehicle type"
              value={collectorProfile.vehicle_type}
              onChange={(e) => handleVehicleChange(e.target.value)}
              className="themed-input"
              style={{ padding: '0.5rem 0.75rem' }}
            >
              <option value="BIKE">Bike</option>
              <option value="TEMPO">Tempo</option>
              <option value="TRUCK">Truck</option>
            </select>
            <button type="button" className="schedule-cta-btn" onClick={handleToggleAvailability}>
              {collectorProfile.is_available ? 'Online — Accepting Pickups' : 'Offline — Click to Go Online'}
            </button>
          </div>
        )}
      </div>

      {error && <div className="error-banner">{error}</div>}
      {msg && <div className="info-banner">{msg}</div>}

      {/* Available Pickups */}
      <h3 className="section-heading" style={{ marginBottom: '0.75rem' }}>Available Pickup Requests ({nearbyJobs.length})</h3>
      {nearbyJobs.length === 0 ? (
        <p className="text-muted" style={{ marginBottom: '2rem' }}>No open pickup requests right now.</p>
      ) : (
        <div className="pickup-list" style={{ marginBottom: '2rem' }}>
          {nearbyJobs.map((job) => (
            <div className="pickup-card" key={job.id}>
              <div className="pickup-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <DenotationPicture name="pickup" className="inline-pic inline-pic--sm" />
                  <span className="pickup-id">#{String(job.id).slice(0, 8).toUpperCase()}</span>
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <span className="badge pending">{job.customer_type || 'HOUSEHOLD'}</span>
                  <span className="badge credit">Est. ₹{parseFloat(job.estimated_payout || 0).toFixed(2)}</span>
                </div>
              </div>
              <p>Scheduled: {new Date(job.scheduled_time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              {job.pickup_address_detail && (
                <p>Address: {job.pickup_address_detail.address_line1}, {job.pickup_address_detail.city}</p>
              )}
              {job.notes && <p>Notes: {job.notes}</p>}
              {job.items?.length > 0 && (
                <div className="pickup-items">
                  {job.items.map((item) => (
                    <span className="chip" key={item.id}>
                      {item.category_name}: est. {item.estimated_weight_kg} {item.unit}
                    </span>
                  ))}
                </div>
              )}
              <div style={{ marginTop: '0.75rem' }}>
                <button type="button" className="schedule-cta-btn" onClick={() => handleAccept(job.id)}>
                  Accept Pickup Request
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Assigned & Collection History */}
      <h3 className="section-heading" style={{ marginBottom: '0.75rem' }}>My Assigned Jobs &amp; Collection History ({assignedJobs.length})</h3>
      {assignedJobs.length === 0 ? (
        <p className="text-muted">You have not accepted any pickups yet.</p>
      ) : (
        <div className="pickup-list">
          {assignedJobs.map((job) => (
            <div className="pickup-card" key={job.id}>
              <div className="pickup-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <DenotationPicture name="pickup" className="inline-pic inline-pic--sm" />
                  <span className="pickup-id">#{String(job.id).slice(0, 8).toUpperCase()}</span>
                </div>
                <span className={`badge ${job.status === 'COMPLETED' ? 'success' : 'pending'}`}>
                  {job.status}
                </span>
              </div>
              <p>Scheduled: {new Date(job.scheduled_time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              {job.pickup_address_detail && (
                <p>Address: {job.pickup_address_detail.address_line1}, {job.pickup_address_detail.city}</p>
              )}
              {job.notes && <p>Notes: {job.notes}</p>}

              {job.status === 'COMPLETED' ? (
                <div className="pickup-items" style={{ marginTop: '0.5rem' }}>
                  {(job.items || []).map((item) => (
                    <span className="chip" key={item.id}>
                      {item.category_name}: {item.actual_weight_kg} {item.unit} (₹{parseFloat(item.calculated_price).toFixed(2)})
                    </span>
                  ))}
                  <span className="badge credit">Settled ₹{parseFloat(job.total_payout).toFixed(2)}</span>
                </div>
              ) : (
                <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {job.status === 'ASSIGNED' && (
                      <button className="btn-clear" onClick={() => handleStatus(job.id, 'ON_THE_WAY')}>
                        Mark On The Way
                      </button>
                    )}
                    {job.status === 'ON_THE_WAY' && (
                      <button className="btn-clear" onClick={() => handleStatus(job.id, 'ARRIVED')}>
                        Mark Arrived
                      </button>
                    )}
                  </div>

                  {['ON_THE_WAY', 'ARRIVED', 'WEIGHING'].includes(job.status) && (
                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.6rem' }}>
                      <strong style={{ fontSize: '0.88rem' }}>Enter Actual Collected Weight:</strong>
                      {(job.items || []).map((item) => (
                        <div key={item.id} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.4rem' }}>
                          <span style={{ minWidth: 130, fontSize: '0.88rem' }}>{item.category_name}:</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={weightsByJob[job.id]?.[item.category] ?? ''}
                            onChange={(e) => handleWeightChange(job.id, item.category, e.target.value)}
                            className="themed-input"
                            style={{ padding: '0.35rem 0.6rem', borderRadius: 6, width: 110 }}
                          />
                          <span className="text-secondary" style={{ fontSize: '0.82rem' }}>{item.unit}</span>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="schedule-cta-btn"
                        style={{ marginTop: '0.65rem' }}
                        onClick={() => handleWeighAndComplete(job)}
                      >
                        Confirm Weight &amp; Complete Collection
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
