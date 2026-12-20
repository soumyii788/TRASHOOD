import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCategories } from '../api/services'
import QuantityStepper from '../components/QuantityStepper'
import { useCart } from '../context/cartState'
import { UNIT_LABELS, catEmoji, formatMoney } from '../utils/scrapUtils'
import './Page.css'

export default function PriceList() {
  const navigate = useNavigate()
  const {
    itemCount,
    totalCost,
    getItemQuantity,
    incrementItem,
    decrementItem,
    setItemQuantity,
    syncCategories,
  } = useCart()

  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [unitFilter, setUnitFilter] = useState('all')
  const [sortBy, setSortBy] = useState('default')

  useEffect(() => {
    getCategories()
      .then(({ data }) => {
        const list = data.results || data
        setCategories(list)
        syncCategories(list)
      })
      .catch(() => setError('Unable to load prices. Please refresh or try again later.'))
      .finally(() => setLoading(false))
  }, [syncCategories])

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
    <div className={`page${itemCount > 0 ? ' has-floating-cart' : ''}`}>
      <div className="page-header-row">
        <div>
          <h2 className="page-heading">💰 Scrap Price List</h2>
          <p className="page-subtitle" style={{ marginBottom: 0 }}>
            All prices are <strong>indicative estimates</strong> set by our admin team. The actual payout is confirmed
            on-site after your scrap is weighed by the collector.
          </p>
        </div>
        {itemCount > 0 && (
          <button type="button" className="schedule-cta-btn" onClick={() => navigate('/cart')}>
            🛒 Cart ({itemCount}) · ₹{formatMoney(totalCost)}
          </button>
        )}
      </div>

      {/* Estimate disclaimer */}
      <div className="price-disclaimer" style={{ marginTop: '1.25rem' }}>
        ⚠️ <strong>Prices shown are estimates only.</strong> Final buyback rate depends on item condition,
        quantity, and current market rates. No purchase guarantee.
      </div>

      {/* Toolbar */}
      <search className="toolbar">
        <input
          type="search"
          aria-label="Search categories or items"
          placeholder="🔍  Search categories or items…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {units.length > 1 && (
          <select aria-label="Filter by unit" value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)}>
            <option value="all">All units</option>
            {units.map((u) => (
              <option key={u} value={u}>{UNIT_LABELS[u] || u}</option>
            ))}
          </select>
        )}
        <select aria-label="Sort categories" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="default">Default order</option>
          <option value="name">A → Z</option>
          <option value="price-asc">Price: Low → High</option>
          <option value="price-desc">Price: High → Low</option>
        </select>
      </search>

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
          <span className="state-icon">🔍</span>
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
                <th style={{ width: 40 }} />
                <th>Category</th>
                <th>Description</th>
                <th>Accepted Items</th>
                <th className="price-col">Est. Price</th>
                <th className="cart-action-col">Add to Cart</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((cat) => {
                const qty = getItemQuantity(cat.id)
                const lineSubtotal = Number(cat.base_price_per_kg || 0) * qty
                return (
                  <tr key={cat.id}>
                    <td className="emoji-col">{cat.icon ? <img src={cat.icon} alt="" width={32} /> : catEmoji(cat.name)}</td>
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
                        ₹{formatMoney(cat.base_price_per_kg)}
                      </span>
                      <span className="price-unit">{UNIT_LABELS[cat.unit] || `/${cat.unit}`}</span>
                      <span className="est-label">est.</span>
                    </td>
                    <td className="cart-action-col">
                      {qty === 0 ? (
                        <button
                          type="button"
                          className="btn-table-add"
                          onClick={() => incrementItem(cat)}
                        >
                          + Add
                        </button>
                      ) : (
                        <div className="table-stepper-wrap">
                          <QuantityStepper
                            compact
                            name={cat.name}
                            unit={cat.unit || 'kg'}
                            quantity={qty}
                            onIncrement={() => incrementItem(cat)}
                            onDecrement={() => decrementItem(cat.id)}
                            onChangeQuantity={(q) => setItemQuantity(cat.id, q)}
                          />
                          <span className="table-line-total">₹{formatMoney(lineSubtotal)}</span>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <p className="catalog-footer-note">
            Prices last updated by admin. Contact us to schedule a free pickup: 📞 <a href="tel:+916306503294">+91 63065 03294</a>
          </p>
        </>
      )}
    </div>
  )
}
