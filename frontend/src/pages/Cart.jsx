import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getCart, removeFromCart, setCartQuantity } from '../utils/cart'
import './Page.css'
import './Cart.css'

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount)

export default function Cart() {
  const [cart, setCart] = useState(() => {
    try {
      return { items: getCart(), error: '' }
    } catch (err) {
      return { items: [], error: err.message || 'Could not load your cart.' }
    }
  })

  const refreshCart = () => {
    try {
      setCart({ items: getCart(), error: '' })
    } catch (err) {
      setCart({ items: [], error: err.message || 'Could not load your cart.' })
    }
  }

  const updateQuantity = (item, change) => {
    try {
      setCartQuantity(item.id, Math.max(0.5, item.quantity + change))
      refreshCart()
    } catch (err) {
      setCart((currentCart) => ({
        ...currentCart,
        error: err.message || 'Could not update the item quantity.',
      }))
    }
  }

  const removeItem = (id) => {
    try {
      removeFromCart(id)
      refreshCart()
    } catch (err) {
      setCart((currentCart) => ({
        ...currentCart,
        error: err.message || 'Could not remove the item.',
      }))
    }
  }

  const { items, error } = cart
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

  return (
    <div className="page cart-page">
      <div className="page-header-row">
        <div>
          <h2 className="page-heading">Your Cart</h2>
          <p className="page-subtitle">Review your scrap categories and estimated value.</p>
        </div>
      </div>

      {error && <div className="error-banner" role="alert">{error}</div>}

      {!error && items.length === 0 ? (
        <div className="cart-empty">
          <p>Your cart is empty.</p>
          <Link className="cart-action-btn" to="/catalog">Browse Catalog</Link>
        </div>
      ) : (
        !error && (
          <>
            <div className="cart-items">
              {items.map((item) => (
                <article className="cart-item" key={item.id}>
                  <div className="cart-item-info">
                    <h3>{item.name}</h3>
                    <p>{formatCurrency(item.price)} / {item.unit}</p>
                  </div>
                  <div className="cart-item-controls">
                    <div className="cart-quantity">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.name} quantity`}
                        onClick={() => updateQuantity(item, -0.5)}
                        disabled={item.quantity <= 0.5}
                      >
                        −
                      </button>
                      <span>{item.quantity} {item.unit}</span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.name} quantity`}
                        onClick={() => updateQuantity(item, 0.5)}
                      >
                        +
                      </button>
                    </div>
                    <strong>{formatCurrency(item.price * item.quantity)}</strong>
                    <button
                      type="button"
                      className="cart-remove-btn"
                      onClick={() => removeItem(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="cart-summary">
              <span>Estimated total</span>
              <strong>{formatCurrency(total)}</strong>
            </div>
            <p className="cart-disclaimer">
              Final payout is based on the verified weight and current rates at pickup.
            </p>
            <Link className="cart-action-btn" to="/catalog">Continue Browsing</Link>
          </>
        )
      )}
    </div>
  )
}
