import { useLocation, useNavigate } from 'react-router-dom'
import { useCart } from '../context/cartState'
import { formatMoney } from '../utils/scrapUtils'
import './FloatingCartBar.css'

export default function FloatingCartBar() {
  const { itemCount, totalCost } = useCart()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  if (itemCount === 0 || pathname === '/cart') return null

  return (
    <div className="floating-cart-wrap" role="region" aria-label="Cart summary">
      <div className="floating-cart-bar">
        <div className="floating-cart-info">
          <span className="floating-cart-badge">🛒 {itemCount}</span>
          <div>
            <p className="floating-cart-title">
              {itemCount} scrap {itemCount === 1 ? 'item' : 'items'} in cart
            </p>
            <p className="floating-cart-total">Est. Payout: ₹{formatMoney(totalCost)}</p>
          </div>
        </div>
        <button
          type="button"
          className="floating-cart-btn"
          onClick={() => navigate('/cart')}
        >
          View Cart &amp; Make Order →
        </button>
      </div>
    </div>
  )
}
