import axios from 'axios'

const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach JWT token to every request automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (config.data instanceof FormData) {
    // Let the browser set multipart/form-data with the exact boundary string
    delete config.headers['Content-Type']
    if (typeof config.headers.delete === 'function') {
      config.headers.delete('Content-Type')
    }
  }
  return config
})

// Auto-handle 401 – clear tokens and redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isReadOnlyGuest =
        localStorage.getItem('guest_mode') === 'true' && !localStorage.getItem('access_token')
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      if (!isReadOnlyGuest && window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
