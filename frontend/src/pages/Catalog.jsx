import { useEffect, useState, useMemo } from 'react'
import { getCategories, getPublicCategories } from '../api/services'
import DenotationPicture from '../components/DenotationPicture'
import { addToCart } from '../utils/cart'
import './Page.css'

export default function Catalog() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState(null)
  const [cartMessage, setCartMessage] = useState('')

  useEffect(() => {
    const fetchCategories =
      !localStorage.getItem('access_token') && localStorage.getItem('guest_mode') === 'true'
        ? getPublicCategories
        : getCategories
    fetchCategories()
      .then(({ data }) => setCategories(data.results || data))
      .catch(() => setError('Failed to load catalog. Please try again.'))
      .finally(() => setLoading(false))
  }, [])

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

  const handleAddToCart = (category) => {
    try {
      addToCart(category)
      setCartMessage({ type: 'success', text: `${category.name} added to your cart.` })
    } catch (err) {
      setCartMessage({
        type: 'error',
        text: err.message || 'Could not add this category to your cart.',
      })
    }
  }

  return (
    <div className="page">
      <div className="page-header-row">
        <DenotationPicture name="catalog" className="page-header-pic" />
        <div>
          <h2 className="page-heading">Scrap Catalog</h2>
          <p className="page-subtitle">
            Browse all accepted scrap categories.
          </p>
        </div>
      </div>

      {/* Search toolbar */}
      <div className="toolbar">
        <input
          type="search"
          placeholder="Search by item or category (e.g. iron, newspaper, laptop)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {cartMessage && (
        <p
          className={`cart-message ${cartMessage.type}`}
          role={cartMessage.type === 'error' ? 'alert' : 'status'}
        >
          {cartMessage.text}
        </p>
      )}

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
          <DenotationPicture name="search-empty" className="state-pic" />
          <span>No categories match "<strong>{search}</strong>"</span>
          <button type="button" className="btn-clear" onClick={() => setSearch('')}>Clear search</button>
        </div>
      )}

      {/* Catalog grid */}
      {!loading && !error && filtered.length > 0 && (
        <div className="card-grid catalog-grid">
          {filtered.map((cat) => {
            const isExpanded = expandedId === cat.id
            return (
              <article
                className={`card catalog-card${isExpanded ? ' expanded' : ''}`}
                key={cat.id}
              >
                <div className="cat-icon">
                  <div className="cat-photo-frame">
                    <DenotationPicture category={cat.name} iconUrl={cat.icon} />
                  </div>
                </div>
                <h3>{cat.name}</h3>
                <p className="price">
                  ₹{parseFloat(cat.base_price_per_kg).toFixed(2)}&nbsp;
                  <span>/{cat.unit || 'kg'}</span>
                </p>

                {cat.description && (
                  <p className="card-desc">{cat.description}</p>
                )}

                {isExpanded && cat.accepted_items_list?.length > 0 && (
                  <div className="accepted-section">
                    <p className="accepted-label">Accepted items:</p>
                    <div className="accepted-chips">
                      {cat.accepted_items_list.map((item) => (
                        <span className="chip" key={item}>{item}</span>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="expand-hint"
                  onClick={() => setExpandedId(isExpanded ? null : cat.id)}
                  aria-expanded={isExpanded}
                >
                  {isExpanded ? 'Hide accepted items' : 'View accepted items'}
                </button>
                <button
                  type="button"
                  className="btn-add-to-cart"
                  onClick={() => handleAddToCart(cat)}
                >
                  Add to Cart
                </button>
              </article>
            )
          })}
        </div>
      )}

      <p className="catalog-footer-note">
        Do not see your item? Contact us at <a href="tel:+916306503294">+91 63065 03294</a>.
      </p>
    </div>
  )
}
