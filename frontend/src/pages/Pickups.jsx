import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPickupHistory } from '../api/services'
import { formatMoney, formatQuantity } from '../utils/scrapUtils'
import './Page.css'

const STATUS_COLOR = {
  REQUESTED: '#f6ad55',
  ASSIGNED: '#63b3ed',
  ON_THE_WAY: '#68d391',
  ARRIVED: '#38b2ac',
  WEIGHING: '#805ad5',
  COMPLETED: '#48bb78',
  CANCELLED: '#fc8181',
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <h2 className="page-heading">🚚 My Pickups</h2>
          <p className="page-subtitle" style={{ margin: 0 }}>Track all your scrap collection requests and orders.</p>
        </div>
        <button type="button" className="schedule-cta-btn" onClick={() => navigate('/cart')}>
          🛒 Go to Cart / New Order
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
          <span className="state-icon">🚚</span>
          <span>No pickups yet.</span>
          <p style={{ fontSize: '0.88rem', color: '#aaa', margin: 0 }}>
            Add scrap items to your cart and place your first pickup order.
          </p>
          <button
            type="button"
            className="schedule-cta-btn"
            onClick={() => navigate('/catalog')}
          >
            Browse Catalog
          </button>
        </div>
      )}

      {/* Pickup list */}
      {!loading && !error && pickups.length > 0 && (
        <div className="pickup-list">
          {pickups.map((p) => {
            const totalPayout = Number(p.total_payout || 0)
            const estPayout = Number(p.estimated_payout || 0)
            return (
              <div className="pickup-card" key={p.id}>
                <div className="pickup-header">
                  <span className="pickup-id">#{String(p.id).slice(0, 8).toUpperCase()}</span>
                  <span className="pickup-status" style={{ background: STATUS_COLOR[p.status] || '#aaa' }}>
                    {STATUS_LABEL[p.status] || p.status}
                  </span>
                </div>
                <p>📅 {new Date(p.scheduled_time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                {p.pickup_address_detail && (
                  <p>
                    📍 {p.pickup_address_detail.label} — {p.pickup_address_detail.address_line1}, {p.pickup_address_detail.city}
                  </p>
                )}
                {totalPayout > 0 ? (
                  <p>💵 Final Payout: <strong>₹{formatMoney(totalPayout)}</strong></p>
                ) : estPayout > 0 ? (
                  <p>💰 Estimated Payout: <strong>₹{formatMoney(estPayout)}</strong></p>
                ) : null}
                {p.notes && <p>📝 {p.notes}</p>}
                {p.items?.length > 0 && (
                  <div className="pickup-items">
                    {p.items.map((item) => {
                      const actual = Number(item.actual_weight_kg || 0)
                      const est = Number(item.estimated_weight_kg || 0)
                      const weight = actual > 0 ? actual : est
                      const unit = item.unit || 'kg'
                      return (
                        <span key={item.id} className="chip">
                          {item.category_name} — {formatQuantity(weight, unit)} {unit} (₹{formatMoney(item.calculated_price)})
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
