import { useEffect, useState } from 'react'
import { getMaterialRates, getMe, getWasteAnalytics, updateMaterialRate } from '../api/services'
import DenotationPicture from '../components/DenotationPicture'
import './Page.css'

export default function Analytics() {
  const [analytics, setAnalytics] = useState(null)
  const [rates, setRates] = useState([])
  const [role, setRole] = useState('')
  const [rateEdits, setRateEdits] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rateMsg, setRateMsg] = useState('')

  const loadAll = async () => {
    try {
      const [meRes, anRes, rateRes] = await Promise.all([
        getMe(),
        getWasteAnalytics(),
        getMaterialRates(),
      ])
      setRole(meRes.data.role || '')
      setAnalytics(anRes.data)
      const rateList = rateRes.data.results || rateRes.data || []
      setRates(rateList)
      const edits = {}
      rateList.forEach((r) => {
        edits[r.id] = r.rate_per_unit
      })
      setRateEdits(edits)
    } catch {
      setError('Failed to load WasteIntel analytics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true
    Promise.all([getMe(), getWasteAnalytics(), getMaterialRates()])
      .then(([meRes, anRes, rateRes]) => {
        if (!mounted) return
        setRole(meRes.data.role || '')
        setAnalytics(anRes.data)
        const rateList = rateRes.data.results || rateRes.data || []
        setRates(rateList)
        const edits = {}
        rateList.forEach((r) => {
          edits[r.id] = r.rate_per_unit
        })
        setRateEdits(edits)
      })
      .catch(() => {
        if (mounted) setError('Failed to load WasteIntel analytics.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const handleSaveRate = async (rateId) => {
    setRateMsg('')
    try {
      await updateMaterialRate(rateId, { rate_per_unit: rateEdits[rateId] })
      setRateMsg('Material rate updated and synced with catalog.')
      await loadAll()
    } catch (err) {
      setRateMsg(err?.response?.data?.detail || 'Failed to update rate (Admin role required).')
    }
  }

  if (loading) {
    return (
      <div className="page">
        <div className="state-box">
          <div className="spinner" />
          <span>Loading WasteIntel analytics…</span>
        </div>
      </div>
    )
  }

  const s = analytics?.summary || {}

  return (
    <div className="page">
      <div className="page-header-row">
        <DenotationPicture name="analytics" className="page-header-pic" />
        <div>
          <h2 className="page-heading">WasteIntel Analytics</h2>
          <p className="page-subtitle">
            Live database-backed waste intelligence, collection performance, and configurable material rates.
          </p>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {analytics && (
        <>
          <div className="price-disclaimer">
            <strong>Data Scope:</strong> {analytics.data_scope} — Computed strictly from live TRASHOOD
            platform transactions. External research datasets are kept separate (see{' '}
            <code>DATA_SOURCES.md</code>).
          </div>

          <div className="stats-grid">
            <div className="stat-card">
              <DenotationPicture name="wasteintel" className="stat-pic" />
              <div>
                <p className="stat-label">Waste Submissions</p>
                <h3>{s.total_submissions ?? 0}</h3>
              </div>
            </div>
            <div className="stat-card">
              <DenotationPicture name="weighing" className="stat-pic" />
              <div>
                <p className="stat-label">Collected Weight</p>
                <h3>{parseFloat(s.total_collected_weight_kg || 0).toFixed(2)} kg</h3>
              </div>
            </div>
            <div className="stat-card">
              <DenotationPicture name="pickup" className="stat-pic" />
              <div>
                <p className="stat-label">Pending / Completed</p>
                <h3>{s.pending_pickups ?? 0} / {s.completed_pickups ?? 0}</h3>
              </div>
            </div>
            <div className="stat-card">
              <DenotationPicture name="wallet" className="stat-pic" />
              <div>
                <p className="stat-label">Recyclable Value</p>
                <h3>₹{parseFloat(s.total_estimated_recyclable_value || 0).toFixed(2)}</h3>
              </div>
            </div>
          </div>

          {/* Waste by Category */}
          <h3 className="section-heading" style={{ marginTop: '1.5rem', marginBottom: '0.75rem' }}>
            Waste Submitted &amp; Collected by Category
          </h3>
          {analytics.waste_by_category?.length ? (
            <table className="txn-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Submissions</th>
                  <th>Submitted Qty</th>
                  <th>Collected Weight</th>
                  <th>Est. Value</th>
                </tr>
              </thead>
              <tbody>
                {analytics.waste_by_category.map((row) => (
                  <tr key={row.category}>
                    <td style={{ textTransform: 'capitalize' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                        <DenotationPicture category={row.category} className="inline-pic inline-pic--sm" />
                        <strong>{row.category}</strong>
                      </div>
                    </td>
                    <td>{row.submission_count}</td>
                    <td>{row.submitted_quantity}</td>
                    <td>{row.collected_weight_kg} kg</td>
                    <td>₹{parseFloat(row.estimated_value).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-muted">No waste submissions recorded yet.</p>
          )}

          {/* Recyclable Distribution + Household vs Business */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginTop: '1.75rem' }}>
            <div className="pickup-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.65rem' }}>
                <DenotationPicture name="sustainability" className="inline-pic" />
                <h3 className="section-heading" style={{ margin: 0 }}>Recyclable Distribution</h3>
              </div>
              <p>
                <strong>Recyclable Materials:</strong>{' '}
                {analytics.recyclable_distribution?.recyclable?.submission_count ?? 0} submissions (
                {analytics.recyclable_distribution?.recyclable?.submitted_quantity ?? '0.000'})
              </p>
              <p>
                <strong>Organic / Non-Scrap:</strong>{' '}
                {analytics.recyclable_distribution?.non_recyclable_or_organic?.submission_count ?? 0} submissions (
                {analytics.recyclable_distribution?.non_recyclable_or_organic?.submitted_quantity ?? '0.000'})
              </p>
            </div>

            <div className="pickup-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.65rem' }}>
                <DenotationPicture name="business" className="inline-pic" />
                <h3 className="section-heading" style={{ margin: 0 }}>Household vs Business</h3>
              </div>
              {(analytics.participation_breakdown || []).map((p) => (
                <p key={p.customer_type}>
                  <strong>{p.label}:</strong> {p.customer_count} accounts · {p.submissions_count} submissions ·{' '}
                  {p.completed_pickups_count}/{p.pickups_count} completed pickups
                </p>
              ))}
            </div>
          </div>

          {/* Collector Activity */}
          <h3 className="section-heading" style={{ marginTop: '1.75rem', marginBottom: '0.75rem' }}>
            Collector Activity ({analytics.collector_activity?.available_collectors ?? 0}/
            {analytics.collector_activity?.total_collectors ?? 0} available)
          </h3>
          {analytics.collector_activity?.collectors?.length ? (
            <table className="txn-table">
              <thead>
                <tr>
                  <th>Collector</th>
                  <th>Vehicle</th>
                  <th>Accepted</th>
                  <th>Completed</th>
                  <th>Collected Weight</th>
                </tr>
              </thead>
              <tbody>
                {analytics.collector_activity.collectors.map((c) => (
                  <tr key={c.collector_id}>
                    <td>{c.identifier}</td>
                    <td>{c.vehicle_type}</td>
                    <td>{c.accepted_jobs}</td>
                    <td>{c.completed_jobs}</td>
                    <td>{c.collected_weight_kg} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-muted">No collectors registered yet.</p>
          )}
        </>
      )}

      {/* Configurable Material Rates (Editable for ADMIN) */}
      <h3 className="section-heading" style={{ marginTop: '2rem', marginBottom: '0.5rem' }}>
        Configurable Material Rates {role === 'ADMIN' ? '(Admin Editor)' : '(Read-Only)'}
      </h3>
      {rateMsg && <div className="price-disclaimer">{rateMsg}</div>}
      <table className="txn-table">
        <thead>
          <tr>
            <th>Material</th>
            <th>Unit</th>
            <th>Recyclable</th>
            <th>Rate (₹)</th>
            {role === 'ADMIN' && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {rates.map((r) => (
            <tr key={r.id}>
              <td>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <DenotationPicture category={r.display_name} className="inline-pic inline-pic--sm" />
                  <strong>{r.display_name}</strong>
                </div>
              </td>
              <td>/{r.unit}</td>
              <td>{r.is_recyclable ? 'Yes' : 'No (Compost)'}</td>
              <td>
                {role === 'ADMIN' ? (
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={rateEdits[r.id] ?? r.rate_per_unit}
                    onChange={(e) => setRateEdits((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    className="themed-input"
                    style={{ width: 90, padding: '0.3rem 0.5rem', borderRadius: 6 }}
                  />
                ) : (
                  `₹${parseFloat(r.rate_per_unit).toFixed(2)}`
                )}
              </td>
              {role === 'ADMIN' && (
                <td>
                  <button className="btn-clear" onClick={() => handleSaveRate(r.id)}>
                    Save Rate
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
