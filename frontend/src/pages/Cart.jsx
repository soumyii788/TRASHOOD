import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAddresses, getCategories, requestPickup } from '../api/services'
import QuantityStepper from '../components/QuantityStepper'
import { useCart } from '../context/cartState'
import { UNIT_LABELS, catEmoji, formatMoney, formatQuantity, roundMoney } from '../utils/scrapUtils'
import './Page.css'
import './Cart.css'

function toLocalDateTimeInput(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function getMinPickupStr() {
  const d = new Date()
  d.setHours(d.getHours() + 2)
  return toLocalDateTimeInput(d)
}

function getQuickSlots() {
  const now = new Date()
  const todayPlus3 = new Date(now.getTime() + 3 * 60 * 60 * 1000)
  todayPlus3.setMinutes(0, 0, 0)

  const tomorrow10 = new Date(now)
  tomorrow10.setDate(tomorrow10.getDate() + 1)
  tomorrow10.setHours(10, 0, 0, 0)

  const tomorrow16 = new Date(now)
  tomorrow16.setDate(tomorrow16.getDate() + 1)
  tomorrow16.setHours(16, 0, 0, 0)

  return [
    { label: 'In ~3 hours', value: toLocalDateTimeInput(todayPlus3) },
    { label: 'Tomorrow 10 AM', value: toLocalDateTimeInput(tomorrow10) },
    { label: 'Tomorrow 4 PM', value: toLocalDateTimeInput(tomorrow16) },
  ]
}

export default function Cart() {
  const navigate = useNavigate()
  const {
    items,
    itemCount,
    totalCost,
    incrementItem,
    decrementItem,
    setItemQuantity,
    removeItem,
    clearCart,
    syncCategories,
  } = useCart()

  const [categories, setCategories] = useState([])
  const [addresses, setAddresses] = useState([])
  const [loadingMeta, setLoadingMeta] = useState(true)
  const [addressId, setAddressId] = useState('')
  const [dateTime, setDateTime] = useState(() => getQuickSlots()[1].value)
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [orderSuccess, setOrderSuccess] = useState(null)

  const addressRef = useRef(null)
  const dateTimeRef = useRef(null)
  const minStr = useMemo(() => getMinPickupStr(), [])
  const quickSlots = useMemo(() => getQuickSlots(), [])

  const fetchMeta = useCallback(() => {
    return Promise.all([
      getCategories().catch(() => ({ data: [] })),
      getAddresses().catch(() => ({ data: [] })),
    ])
      .then(([catRes, addrRes]) => {
        const cats = catRes.data?.results || catRes.data || []
        const addrs = addrRes.data?.results || addrRes.data || []
        setCategories(cats)
        syncCategories(cats)
        setAddresses(addrs)
        setAddressId((prev) => {
          if (prev && addrs.some((a) => a.id === prev)) return prev
          const def = addrs.find((a) => a.is_default) || addrs[0]
          return def?.id || ''
        })
      })
      .finally(() => setLoadingMeta(false))
  }, [syncCategories])

  useEffect(() => {
    fetchMeta()
  }, [fetchMeta])

  const handleRefreshAddresses = () => {
    setLoadingMeta(true)
    fetchMeta()
  }

  const remainingCategories = useMemo(() => {
    const inCart = new Set(items.map((i) => i.id))
    return categories.filter((c) => !inCart.has(c.id))
  }, [categories, items])

  const handleMakeOrder = async (e) => {
    e.preventDefault()
    setError('')

    if (items.length === 0) {
      setError('Your cart is empty. Add at least one scrap item before placing an order.')
      return
    }
    if (addresses.length === 0 || !addressId) {
      setError('Please add and select a pickup address before making an order.')
      addressRef.current?.focus()
      return
    }
    if (!dateTime) {
      setError('Please choose a pickup date and time.')
      dateTimeRef.current?.focus()
      return
    }

    const scheduledDate = new Date(dateTime)
    if (Number.isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
      setError('Pickup date and time must be in the future.')
      dateTimeRef.current?.focus()
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        pickup_address: addressId,
        scheduled_time: scheduledDate.toISOString(),
        notes: notes.trim(),
        items: items.map((item) => ({
          category: item.id,
          estimated_weight_kg: item.quantity,
        })),
      }
      const { data } = await requestPickup(payload)
      clearCart()
      setOrderSuccess(data)
    } catch (err) {
      const d = err?.response?.data
      const msg =
        d?.detail ||
        d?.pickup_address?.[0] ||
        d?.scheduled_time?.[0] ||
        d?.items?.[0] ||
        'Could not place your order. Please try again.'
      setError(typeof msg === 'string' ? msg : 'Could not place your order. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (orderSuccess) {
    const orderItems = orderSuccess.items || []
    const estPayout = Number(orderSuccess.estimated_payout || 0)
    return (
      <div className="page">
        <div className="order-success-card" role="status" aria-live="polite">
          <div className="order-success-icon">🎉</div>
          <h2>Order Confirmed!</h2>
          <p className="order-success-sub">
            Your scrap pickup order <strong>#{String(orderSuccess.id).slice(0, 8).toUpperCase()}</strong> has been placed.
          </p>

          <div className="order-receipt">
            <div className="receipt-row">
              <span>📅 Scheduled Pickup</span>
              <strong>
                {new Date(orderSuccess.scheduled_time).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </strong>
            </div>
            {orderSuccess.pickup_address_detail && (
              <div className="receipt-row">
                <span>📍 Address</span>
                <strong>
                  {orderSuccess.pickup_address_detail.label} — {orderSuccess.pickup_address_detail.address_line1},{' '}
                  {orderSuccess.pickup_address_detail.city}
                </strong>
              </div>
            )}
            {orderItems.length > 0 && (
              <div className="receipt-items">
                <p className="receipt-items-title">Ordered Scrap Items</p>
                {orderItems.map((it) => (
                  <div className="receipt-item-line" key={it.id}>
                    <span>
                      {it.category_name} ({formatQuantity(it.estimated_weight_kg, it.unit)} {it.unit || 'kg'})
                    </span>
                    <strong>₹{formatMoney(it.calculated_price)}</strong>
                  </div>
                ))}
              </div>
            )}
            <div className="receipt-total-row">
              <span>Estimated Total Payout</span>
              <strong>₹{formatMoney(estPayout)}</strong>
            </div>
          </div>

          <div className="order-success-actions">
            <button type="button" className="make-order-btn" onClick={() => navigate('/pickups')}>
              🚚 Track My Pickups
            </button>
            <button
              type="button"
              className="btn-secondary-outline"
              onClick={() => {
                setOrderSuccess(null)
                navigate('/catalog')
              }}
            >
              📦 Browse Catalog
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="cart-page-header">
        <div>
          <h2 className="page-heading">🛒 Your Scrap Cart</h2>
          <p className="page-subtitle" style={{ marginBottom: 0 }}>
            Adjust quantities, review your estimated payout total, and place your pickup order.
          </p>
        </div>
        {itemCount > 0 && (
          <button type="button" className="btn-clear-cart" onClick={clearCart}>
            Clear Cart
          </button>
        )}
      </div>

      {itemCount === 0 ? (
        <div className="state-box cart-empty-box">
          <span className="state-icon">🛒</span>
          <strong>Your cart is empty</strong>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#777' }}>
            Add scrap categories from the Catalog or Price List to calculate your payout and make an order.
          </p>
          <div className="cart-empty-actions">
            <button type="button" className="schedule-cta-btn" onClick={() => navigate('/catalog')}>
              📦 Browse Catalog
            </button>
            <button type="button" className="btn-secondary-outline" onClick={() => navigate('/prices')}>
              💰 View Price List
            </button>
          </div>
        </div>
      ) : (
        <div className="cart-layout">
          {/* Left: Cart Items */}
          <div className="cart-items-col">
            <div className="cart-panel">
              <div className="cart-panel-head">
                <h3>Selected Items ({itemCount})</h3>
                <button type="button" className="btn-link" onClick={() => navigate('/catalog')}>
                  + Add from Catalog
                </button>
              </div>

              <div className="cart-items-list">
                {items.map((item) => {
                  const lineTotal = roundMoney(item.unitPrice * item.quantity)
                  return (
                    <div className="cart-item-row" key={item.id}>
                      <div className="cart-item-info">
                        <div className="cart-item-icon">
                          {item.icon ? (
                            <img src={item.icon} alt="" width={36} height={36} style={{ objectFit: 'contain' }} />
                          ) : (
                            catEmoji(item.name)
                          )}
                        </div>
                        <div>
                          <h4 className="cart-item-name">{item.name}</h4>
                          <p className="cart-item-rate">
                            ₹{formatMoney(item.unitPrice)}
                            <span>{UNIT_LABELS[item.unit] || `/${item.unit}`}</span>
                          </p>
                        </div>
                      </div>

                      <div className="cart-item-controls">
                        <QuantityStepper
                          name={item.name}
                          unit={item.unit}
                          quantity={item.quantity}
                          onIncrement={() => incrementItem(item.id)}
                          onDecrement={() => decrementItem(item.id)}
                          onChangeQuantity={(q) => setItemQuantity(item.id, q)}
                        />
                      </div>

                      <div className="cart-item-subtotal-col">
                        <span className="cart-item-subtotal">₹{formatMoney(lineTotal)}</span>
                        <button
                          type="button"
                          className="cart-remove-btn"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.name} from cart`}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {remainingCategories.length > 0 && (
              <div className="cart-panel quick-add-panel">
                <h4>Quick Add More Scrap</h4>
                <div className="quick-add-chips">
                  {remainingCategories.map((cat) => (
                    <button
                      type="button"
                      key={cat.id}
                      className="quick-add-chip"
                      onClick={() => incrementItem(cat)}
                    >
                      <span>{catEmoji(cat.name)}</span>
                      <span>{cat.name}</span>
                      <span className="quick-add-price">₹{formatMoney(cat.base_price_per_kg)}</span>
                      <span className="quick-add-plus">+</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Summary & Make Order Form */}
          <aside className="cart-order-col">
            <div className="cart-panel order-summary-panel">
              <h3>Order Summary</h3>
              <div className="summary-lines">
                <div className="summary-line">
                  <span>Scrap Categories</span>
                  <span>{itemCount}</span>
                </div>
                <div className="summary-line">
                  <span>Estimated Scrap Value</span>
                  <span>₹{formatMoney(totalCost)}</span>
                </div>
                <div className="summary-line">
                  <span>Doorstep Pickup Fee</span>
                  <span className="free-tag">FREE</span>
                </div>
                <div className="summary-total">
                  <span>Estimated Payout Total</span>
                  <strong>₹{formatMoney(totalCost)}</strong>
                </div>
              </div>
              <p className="summary-note">
                ⚖️ Final payout is confirmed on-site after our collector weighs your scrap.
              </p>

              <form onSubmit={handleMakeOrder} className="order-form" noValidate aria-label="Place pickup order">
                <div className="form-group">
                  <div className="label-row">
                    <label htmlFor="cart-address">Pickup Address *</label>
                    <button type="button" className="btn-inline-refresh" onClick={handleRefreshAddresses}>
                      ↻ Refresh
                    </button>
                  </div>
                  {loadingMeta ? (
                    <p className="field-hint">Loading saved addresses…</p>
                  ) : addresses.length === 0 ? (
                    <div className="error-banner" style={{ marginBottom: 0 }}>
                      No saved address found. Add one in your profile to place an order.
                      <button
                        type="button"
                        className="btn-add-addr"
                        onClick={() => navigate('/profile')}
                      >
                        ➕ Add Address in Profile
                      </button>
                    </div>
                  ) : (
                    <select
                      id="cart-address"
                      ref={addressRef}
                      name="pickup_address"
                      value={addressId}
                      onChange={(e) => setAddressId(e.target.value)}
                      required
                    >
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label} — {a.address_line1}, {a.city}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="cart-scheduled-time">Preferred Date & Time *</label>
                  <div className="quick-slots" role="group" aria-label="Quick time slots">
                    {quickSlots.map((slot) => (
                      <button
                        type="button"
                        key={slot.label}
                        className={`slot-chip${dateTime === slot.value ? ' active' : ''}`}
                        onClick={() => setDateTime(slot.value)}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>
                  <input
                    id="cart-scheduled-time"
                    ref={dateTimeRef}
                    name="scheduled_time"
                    type="datetime-local"
                    min={minStr}
                    value={dateTime}
                    onChange={(e) => setDateTime(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="cart-notes">
                    Pickup Notes <span style={{ fontWeight: 400, color: '#888' }}>(optional)</span>
                  </label>
                  <textarea
                    id="cart-notes"
                    name="notes"
                    rows={2}
                    placeholder="e.g. Call on arrival, 2nd floor, bundled newspapers"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                {error && (
                  <div className="error-banner" role="alert" aria-live="polite" style={{ marginBottom: 0 }}>
                    {error}
                  </div>
                )}

                <button type="submit" className="make-order-btn" disabled={submitting}>
                  {submitting ? '⏳ Placing Order…' : `✅ Make Order · ₹${formatMoney(totalCost)}`}
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
