const CART_STORAGE_KEY = 'trashhood_cart'

export function getCart() {
  const savedCart = localStorage.getItem(CART_STORAGE_KEY)
  if (!savedCart) return []

  const cart = JSON.parse(savedCart)
  if (
    !Array.isArray(cart) ||
    !cart.every((item) =>
      item &&
      item.id != null &&
      typeof item.name === 'string' &&
      Number.isFinite(item.price) &&
      item.price >= 0 &&
      Number.isFinite(item.quantity) &&
      item.quantity > 0
    )
  ) {
    throw new Error('Saved cart data is invalid. Clear the cart and try again.')
  }

  return cart
}

function saveCart(cart) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
}

export function addToCart(category) {
  const price = Number(category.base_price_per_kg)
  if (category.id == null || !category.name || !Number.isFinite(price) || price < 0) {
    throw new Error('This category cannot be added to the cart.')
  }

  const cart = getCart()
  const existingItem = cart.find((item) => String(item.id) === String(category.id))

  if (existingItem) {
    existingItem.quantity += 1
  } else {
    cart.push({
      id: category.id,
      name: category.name,
      unit: category.unit || 'kg',
      price,
      quantity: 1,
    })
  }

  saveCart(cart)
}

export function setCartQuantity(id, quantity) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('Quantity must be greater than zero.')
  }

  const cart = getCart()
  const item = cart.find((entry) => String(entry.id) === String(id))
  if (!item) throw new Error('That item is no longer in the cart.')

  item.quantity = quantity
  saveCart(cart)
}

export function removeFromCart(id) {
  const cart = getCart().filter((item) => String(item.id) !== String(id))
  saveCart(cart)
}
