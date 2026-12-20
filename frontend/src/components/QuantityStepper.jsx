import { useState } from 'react'
import { formatQuantity, normalizeQuantity } from '../utils/scrapUtils'
import './QuantityStepper.css'

export default function QuantityStepper({
  name,
  unit = 'kg',
  quantity,
  onIncrement,
  onDecrement,
  onChangeQuantity,
  compact = false,
}) {
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)

  const displayValue = editing ? draft : formatQuantity(quantity, unit)

  const handleInputChange = (e) => {
    const raw = e.target.value
    const pattern = unit === 'unit' ? /^\d*$/ : /^\d*\.?\d{0,2}$/
    if (!pattern.test(raw)) return
    setDraft(raw)
    if (raw !== '' && raw !== '.') {
      const parsed = normalizeQuantity(raw, unit)
      if (parsed > 0) {
        onChangeQuantity(parsed)
      }
    }
  }

  const commitDraft = () => {
    setEditing(false)
    if (draft === '' || draft === '.') {
      return
    }
    const parsed = normalizeQuantity(draft, unit)
    if (parsed <= 0) {
      onChangeQuantity(0)
    } else {
      onChangeQuantity(parsed)
    }
  }

  const stop = (e) => e.stopPropagation()

  return (
    <div
      className={`qty-stepper${compact ? ' compact' : ''}`}
      role="group"
      aria-label={`Quantity for ${name}`}
      onClick={stop}
      onKeyDown={stop}
    >
      <button
        type="button"
        className="qty-btn qty-dec"
        onClick={onDecrement}
        aria-label={quantity <= 1 ? `Remove ${name} from cart` : `Decrease ${name} quantity`}
        title={quantity <= 1 ? 'Remove item' : 'Decrease quantity'}
      >
        {quantity <= 1 ? '🗑' : '−'}
      </button>

      <div className="qty-input-wrap">
        <input
          type="text"
          className="qty-input"
          inputMode={unit === 'unit' ? 'numeric' : 'decimal'}
          value={displayValue}
          aria-label={`${name} quantity in ${unit}`}
          onFocus={(e) => {
            setDraft(formatQuantity(quantity, unit))
            setEditing(true)
            e.target.select()
          }}
          onChange={handleInputChange}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              onIncrement()
            } else if (e.key === 'ArrowDown') {
              e.preventDefault()
              onDecrement()
            }
          }}
        />
        <span className="qty-unit-suffix" aria-hidden="true">{unit}</span>
      </div>

      <button
        type="button"
        className="qty-btn qty-inc"
        onClick={onIncrement}
        aria-label={`Increase ${name} quantity`}
        title="Increase quantity"
      >
        +
      </button>
    </div>
  )
}
