import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPickupHistory } from '../api/services'
import DenotationPicture from '../components/DenotationPicture'
import './Page.css'

const STATUS_COLOR = {
  REQUESTED: '#b45309',
  ASSIGNED: '#0369a1',
  ON_THE_WAY: '#047857',
  ARRIVED: '#0f766e',
  WEIGHING: '#6d28d9',
  COMPLETED: '#065f46',
  CANCELLED: '#b91c1c',
}

const STATUS_LABEL = {
  REQUESTED: 'Requested',
  ASSIGNED: 'Assigned',
  ON_THE_WAY: 'On The Way',
  ARRIVED: 'Arrived',
  WEIGHING: 'Weighing',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

export default function Pickups() {
  const navigate = useNavigate()
  const [pickups, setPickups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getPickupHistory()
      .then(({ data }) => setPickups(data.results || data))
      .catch(() => setError('Failed to load pickups. Please try again.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="page-header-row" style={{ marginBottom: 0 }}>
          <DenotationPicture name="pickup" className="page-header-pic" />
          <div>
            <h2 className="page-heading">My Pickups</h2>
            <p className="page-subtitle" style={{ margin: 0 }}>Track all your scrap collection requests.</p>
          </div>
        </div>
        <button type="button" className="schedule-cta-btn" onClick={() => navigate('/')}>
          + Schedule Pickup
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <div className="state-box">
          <div className="spinner" />
          <span>Loading your pickups…</span>
        </div>
      )}

      {/* Error */}
      {!loading && error && <div className="error-banner">{error}</div>}

      {/* Empty */}
      {!loading && !error && pickups.length === 0 && (
        <div className="state-box">
          <DenotationPicture name="pickup" className="state-pic" />
          <span>No pickups yet.</span>
          <p className="text-muted" style={{ fontSize: '0.88rem', margin: 0 }}>
            Schedule your first pickup from the dashboard.
          </p>
          <button type="button" className="schedule-cta-btn" onClick={() => navigate('/')}>
            Schedule Now
          </button>
        </div>
      )}

      {/* Pickup list */}
      {!loading && !error && pickups.length > 0 && (
        <div className="pickup-list">
          {pickups.map((p) => (
            <div className="pickup-card" key={p.id}>
              <div className="pickup-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <DenotationPicture name="pickup" className="inline-pic inline-pic--sm" />
                  <span className="pickup-id">#{String(p.id).slice(0, 8).toUpperCase()}</span>
                </div>
                <span className="pickup-status" style={{ background: STATUS_COLOR[p.status] || '#475569' }}>
                  {STATUS_LABEL[p.status] || p.status}
                </span>
              </div>
              <p>Scheduled: {new Date(p.scheduled_time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              {p.total_payout > 0 && (
                <p>Payout: <strong>₹{parseFloat(p.total_payout).toFixed(2)}</strong></p>
              )}
              {p.notes && <p>Notes: {p.notes}</p>}
              {p.items?.length > 0 && (
                <div className="pickup-items">
                  {p.items.map((item) => {
                    const hasActual = parseFloat(item.actual_weight_kg) > 0
                    return (
                      <span key={item.id} className="chip">
                        {item.category_name} — {hasActual ? `${item.actual_weight_kg} ${item.unit || 'kg'}` : `est. ${item.estimated_weight_kg} ${item.unit || 'kg'}`}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
