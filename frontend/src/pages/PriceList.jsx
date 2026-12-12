import { useEffect, useState, useMemo } from 'react'
import { getCategories, getPublicCategories } from '../api/services'
import './Page.css'

const UNIT_LABELS = { kg: '/kg', unit: '/unit', litre: '/litre' }

function catCode(name) {
  const n = name.toLowerCase()
  if (n.includes('iron') || n.includes('steel')) return 'FE'
  if (n.includes('copper')) return 'CU'
  if (n.includes('aluminium') || n.includes('aluminum')) return 'AL'
  if (n.includes('metal')) return 'MT'
  if (n.includes('paper') || n.includes('newspaper')) return 'PP'
  if (n.includes('card')) return 'CB'
  if (n.includes('plastic')) return 'PL'
  if (n.includes('e-waste') || n.includes('electron')) return 'EW'
  if (n.includes('glass')) return 'GL'
  if (n.includes('rubber') || n.includes('tyre')) return 'RB'
  if (n.includes('wood')) return 'WD'
  return 'RC'
}

export default function PriceList() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [unitFilter, setUnitFilter] = useState('all')
  const [sortBy, setSortBy] = useState('default')

  useEffect(() => {
    const fetchCategories =
      !localStorage.getItem('access_token') && localStorage.getItem('guest_mode') === 'true'
        ? getPublicCategories
        : getCategories
    fetchCategories()
      .then(({ data }) => setCategories(data.results || data))
      .catch(() => setError('Unable to load prices. Please refresh or try again later.'))
      .finally(() => setLoading(false))
  }, [])

  const filtered = useMemo(() => {
    let list = [...categories]
    const q = search.toLowerCase().trim()
    if (q) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.description?.toLowerCase().includes(q) ||
          c.accepted_items_list?.some((a) => a.toLowerCase().includes(q))
      )
    }
    if (unitFilter !== 'all') {
      list = list.filter((c) => c.unit === unitFilter)
    }
    if (sortBy === 'price-asc') list.sort((a, b) => a.base_price_per_kg - b.base_price_per_kg)
    if (sortBy === 'price-desc') list.sort((a, b) => b.base_price_per_kg - a.base_price_per_kg)
    if (sortBy === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [categories, search, unitFilter, sortBy])

  const units = useMemo(() => {
    const all = [...new Set(categories.map((c) => c.unit).filter(Boolean))]
    return all
  }, [categories])

  return (
    <div className="page">
      <h2 className="page-heading">Scrap Price List</h2>
      <p className="page-subtitle">
        Browse current rates by scrap category.
      </p>

      {/* Toolbar */}
      <div className="toolbar">
        <input
          type="search"
          placeholder="Search categories or items…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {units.length > 1 && (
          <select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)}>
            <option value="all">All units</option>
            {units.map((u) => (
              <option key={u} value={u}>{UNIT_LABELS[u] || u}</option>
            ))}
          </select>
        )}
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="default">Default order</option>
          <option value="name">A to Z</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </select>
      </div>

      {/* Loading */}
      {loading && (
        <div className="state-box">
          <div className="spinner" />
          <span>Loading prices…</span>
        </div>
      )}

      {/* Error */}
      {!loading && error && <div className="error-banner">{error}</div>}

      {/* Empty */}
      {!loading && !error && filtered.length === 0 && (
        <div className="state-box">
          <span>No results for "<strong>{search}</strong>"</span>
          <button type="button" className="btn-clear" onClick={() => { setSearch(''); setUnitFilter('all') }}>
            Clear filters
          </button>
        </div>
      )}

      {/* Price table */}
      {!loading && !error && filtered.length > 0 && (
        <>
          <p className="result-count">{filtered.length} categor{filtered.length === 1 ? 'y' : 'ies'} found</p>
          <table className="price-table">
            <thead>
              <tr>
                <th style={{ width: 48 }} />
                <th>Category</th>
                <th>Description</th>
                <th>Accepted Items</th>
                <th className="price-col">Price</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((cat) => (
                <tr key={cat.id}>
                  <td className="emoji-col">
                    {cat.icon ? (
                      <img src={cat.icon} alt="" width={32} />
                    ) : (
                      <span className="cat-code-badge cat-code-badge--sm">{catCode(cat.name)}</span>
                    )}
                  </td>
                  <td className="cat-name-col"><strong>{cat.name}</strong></td>
                  <td className="desc-col">{cat.description || '—'}</td>
                  <td className="items-col">
                    {cat.accepted_items_list?.length
                      ? <div className="accepted-chips" style={{ justifyContent: 'flex-start' }}>
                          {cat.accepted_items_list.map((i) => <span key={i} className="chip">{i}</span>)}
                        </div>
                      : '—'}
                  </td>
                  <td className="price-col">
                    <span className="price-value">
                      ₹{parseFloat(cat.base_price_per_kg).toFixed(2)}
                    </span>
                    <span className="price-unit">{UNIT_LABELS[cat.unit] || `/${cat.unit}`}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="catalog-footer-note">
            Contact support to schedule a pickup: <a href="tel:+916306503294">+91 63065 03294</a>
          </p>
        </>
      )}
    </div>
  )
}
