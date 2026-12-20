import { useEffect, useMemo, useState, useCallback } from 'react'
import { CartContext } from './cartState'
import { normalizeQuantity, roundMoney } from '../utils/scrapUtils'

const STORAGE_KEY = 'trashhood_cart_v1'

function loadInitialCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && item.id && Number(item.quantity) > 0)
      .map((item) => ({
        id: item.id,
        name: item.name || 'Scrap Item',
        unit: item.unit || 'kg',
        unitPrice: roundMoney(item.unitPrice),
        icon: item.icon || null,
        quantity: normalizeQuantity(item.quantity, item.unit || 'kg'),
      }))
      .filter((item) => item.quantity > 0)
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadInitialCart)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Ignore storage quota errors
    }
  }, [items])

  const addItem = useCallback((category, qty = 1) => {
    if (!category?.id) return
    const unit = category.unit || 'kg'
    const step = normalizeQuantity(qty, unit) || 1
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === category.id)
      if (idx >= 0) {
        const next = [...prev]
        const current = next[idx]
        next[idx] = {
          ...current,
          name: category.name ?? current.name,
          unit,
          unitPrice: roundMoney(category.base_price_per_kg ?? current.unitPrice),
          icon: category.icon ?? current.icon,
          quantity: normalizeQuantity(current.quantity + step, unit),
        }
        return next
      }
      return [
        ...prev,
        {
          id: category.id,
          name: category.name,
          unit,
          unitPrice: roundMoney(category.base_price_per_kg),
          icon: category.icon || null,
          quantity: step,
        },
      ]
    })
  }, [])

  const incrementItem = useCallback((categoryOrId) => {
    const id = typeof categoryOrId === 'object' ? categoryOrId?.id : categoryOrId
    if (!id) return
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id)
      if (idx >= 0) {
        const next = [...prev]
        const current = next[idx]
        next[idx] = {
          ...current,
          quantity: normalizeQuantity(current.quantity + 1, current.unit),
        }
        return next
      }
      if (typeof categoryOrId === 'object') {
        const unit = categoryOrId.unit || 'kg'
        return [
          ...prev,
          {
            id: categoryOrId.id,
            name: categoryOrId.name,
            unit,
            unitPrice: roundMoney(categoryOrId.base_price_per_kg),
            icon: categoryOrId.icon || null,
            quantity: 1,
          },
        ]
      }
      return prev
    })
  }, [])

  const decrementItem = useCallback((id) => {
    setItems((prev) =>
      prev.flatMap((item) => {
        if (item.id !== id) return [item]
        const nextQty = normalizeQuantity(item.quantity - 1, item.unit)
        return nextQty > 0 ? [{ ...item, quantity: nextQty }] : []
      })
    )
  }, [])

  const setItemQuantity = useCallback((id, quantity) => {
    setItems((prev) =>
      prev.flatMap((item) => {
        if (item.id !== id) return [item]
        const nextQty = normalizeQuantity(quantity, item.unit)
        return nextQty > 0 ? [{ ...item, quantity: nextQty }] : []
      })
    )
  }, [])

  const removeItem = useCallback((id) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const clearCart = useCallback(() => {
    setItems([])
  }, [])

  const syncCategories = useCallback((categories) => {
    if (!Array.isArray(categories) || categories.length === 0) return
    const map = new Map(categories.map((c) => [c.id, c]))
    setItems((prev) =>
      prev.map((item) => {
        const fresh = map.get(item.id)
        if (!fresh) return item
        return {
          ...item,
          name: fresh.name,
          unit: fresh.unit || item.unit,
          unitPrice: roundMoney(fresh.base_price_per_kg),
          icon: fresh.icon || item.icon,
        }
      })
    )
  }, [])

  const value = useMemo(() => {
    const itemCount = items.length
    const totalQuantity = normalizeQuantity(
      items.reduce((sum, item) => sum + item.quantity, 0),
      'kg'
    )
    const totalCost = roundMoney(
      items.reduce((sum, item) => sum + roundMoney(item.unitPrice * item.quantity), 0)
    )
    const getItemQuantity = (id) => items.find((i) => i.id === id)?.quantity || 0

    return {
      items,
      itemCount,
      totalQuantity,
      totalCost,
      getItemQuantity,
      addItem,
      incrementItem,
      decrementItem,
      setItemQuantity,
      removeItem,
      clearCart,
      syncCategories,
    }
  }, [
    items,
    addItem,
    incrementItem,
    decrementItem,
    setItemQuantity,
    removeItem,
    clearCart,
    syncCategories,
  ])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
