import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCategories } from '../api/services'
import QuantityStepper from '../components/QuantityStepper'
import { useCart } from '../context/cartState'
import { catEmoji, formatMoney } from '../utils/scrapUtils'
import './Page.css'

export default function Catalog() {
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
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    getCategories()
      .then(({ data }) => {
        const list = data.results || data
        setCategories(list)
        syncCategories(list)
      })
      .catch(() => setError('Failed to load catalog. Please try again.'))
      .finally(() => setLoading(false))
  }, [syncCategories])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return categories
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q) ||
        c.accepted_items_list?.some((a) => a.toLowerCase().includes(q))
    )
  }, [categories, search])

  return (
    <div className={`page${itemCount > 0 ? ' has-floating-cart' : ''}`}>
      <div className="page-header-row">
        <div>
          <h2 className="page-heading">📦 Scrap Catalog</h2>
          <p className="page-subtitle" style={{ marginBottom: 0 }}>
            Add scrap categories to your cart and adjust quantities to estimate your payout.
          </p>
        </div>
        {itemCount > 0 && (
          <button type="button" className="schedule-cta-btn" onClick={() => navigate('/cart')}>
            🛒 View Cart ({itemCount}) · ₹{formatMoney(totalCost)}
          </button>
        )}
      </div>

      {/* Search toolbar */}
      <search className="toolbar" style={{ marginTop: '1.5rem' }}>
        <input
          type="search"
          aria-label="Search scrap categories or items"
          placeholder="🔍  Search by item or category (e.g. iron, newspaper, laptop)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </search>

      {/* Loading */}
      {loading && (
        <div className="state-box">
          <div className="spinner" />
          <span>Loading catalog…</span>
        </div>
      )}

      {/* Error */}
      {!loading && error && <div className="error-banner">{error}</div>}

      {/* Empty search */}
      {!loading && !error && filtered.length === 0 && (
        <div className="state-box">
          <span className="state-icon">🔍</span>
          <span>No categories match "<strong>{search}</strong>"</span>
          <button type="button" className="btn-clear" onClick={() => setSearch('')}>Clear search</button>
        </div>
      )}

      {/* Catalog grid */}
      {!loading && !error && filtered.length > 0 && (
        <div className="card-grid catalog-grid">
          {filtered.map((cat) => {
            const isExpanded = expandedId === cat.id
            const qty = getItemQuantity(cat.id)
            const lineSubtotal = Number(cat.base_price_per_kg || 0) * qty

            return (
              <article
                className={`card catalog-card${isExpanded ? ' expanded' : ''}${qty > 0 ? ' in-cart' : ''}`}
                key={cat.id}
              >
                <div className="cat-icon">
                  {cat.icon
                    ? <img src={cat.icon} alt="" style={{ width: 48, height: 48, objectFit: 'contain' }} />
                    : catEmoji(cat.name)}
                </div>
                <h3>{cat.name}</h3>
                <p className="price">
                  ₹{formatMoney(cat.base_price_per_kg)}&nbsp;
                  <span>/{cat.unit || 'kg'}</span>
                </p>
                <p className="price-estimate-tag">indicative estimate</p>

                {cat.description && (
                  <p className="card-desc">{cat.description}</p>
                )}

                {cat.accepted_items_list?.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="expand-hint-btn"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedId(isExpanded ? null : cat.id)}
                    >
                      {isExpanded ? '▲ Hide accepted items' : '▼ View accepted items'}
                    </button>
                    {isExpanded && (
                      <div className="accepted-section">
                        <p className="accepted-label">✅ Accepted items:</p>
                        <div className="accepted-chips">
                          {cat.accepted_items_list.map((item) => (
                            <span className="chip" key={item}>{item}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="catalog-card-cart">
                  {qty === 0 ? (
                    <button
                      type="button"
                      className="btn-add-to-cart"
                      onClick={() => incrementItem(cat)}
                    >
                      + Add to Cart
                    </button>
                  ) : (
                    <div className="catalog-stepper-wrap">
                      <QuantityStepper
                        compact
                        name={cat.name}
                        unit={cat.unit || 'kg'}
                        quantity={qty}
                        onIncrement={() => incrementItem(cat)}
                        onDecrement={() => decrementItem(cat.id)}
                        onChangeQuantity={(q) => setItemQuantity(cat.id, q)}
                      />
                      <span className="card-line-total">
                        Est. ₹{formatMoney(lineSubtotal)}
                      </span>
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <p className="catalog-footer-note">
        💡 Don't see your item? Contact us — we may still accept it.
        &nbsp;📞 <a href="tel:+916306503294">+91 63065 03294</a>
      </p>
    </div>
  )
}
