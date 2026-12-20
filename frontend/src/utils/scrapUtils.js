export const UNIT_LABELS = {
  kg: '/kg',
  unit: '/unit',
  litre: '/litre',
}

export function catEmoji(name = '') {
  const n = name.toLowerCase()
  if (n.includes('iron') || n.includes('steel')) return '🔩'
  if (n.includes('paper') || n.includes('newspaper') || n.includes('card')) return '📰'
  if (n.includes('plastic')) return '🧴'
  if (n.includes('copper')) return '🟤'
  if (n.includes('aluminium') || n.includes('aluminum')) return '🥫'
  if (n.includes('e-waste') || n.includes('electron')) return '💻'
  if (n.includes('glass')) return '🫙'
  if (n.includes('rubber') || n.includes('tyre')) return '⚙️'
  if (n.includes('wood')) return '🪵'
  return '♻️'
}

export function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100
}

export function formatMoney(value) {
  return roundMoney(value).toFixed(2)
}

export function normalizeQuantity(value, unit = 'kg') {
  const num = Number(value)
  if (!Number.isFinite(num) || num <= 0) return 0
  if (unit === 'unit') {
    return Math.max(0, Math.round(num))
  }
  return Math.round((num + Number.EPSILON) * 100) / 100
}

export function formatQuantity(value, unit = 'kg') {
  const q = normalizeQuantity(value, unit)
  if (unit === 'unit') return String(q)
  return Number.isInteger(q) ? String(q) : String(q)
}
