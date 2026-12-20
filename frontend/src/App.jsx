import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { getMe } from './api/services'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Catalog from './pages/Catalog'
import Pickups from './pages/Pickups'
import Wallet from './pages/Wallet'
import PriceList from './pages/PriceList'
import Profile from './pages/Profile'
import WasteIntel from './pages/WasteIntel'
import CollectorPortal from './pages/CollectorPortal'
import Analytics from './pages/Analytics'
import Cart from './pages/Cart'
import Navbar from './components/Navbar'

function PrivateLayout() {
  const token = localStorage.getItem('access_token')
  const isGuest = localStorage.getItem('guest_mode') === 'true'
  const [role, setRole] = useState(() => localStorage.getItem('user_role') || 'CUSTOMER')
  const [roleReady, setRoleReady] = useState(() => !token || Boolean(localStorage.getItem('user_role')))

  useEffect(() => {
    if (!token) return
    let mounted = true
    getMe()
      .then(({ data }) => {
        if (!mounted) return
        const nextRole = data?.role || 'CUSTOMER'
        localStorage.setItem('user_role', nextRole)
        setRole(nextRole)
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setRoleReady(true)
      })
    return () => {
      mounted = false
    }
  }, [token])

  if (!token && !isGuest) {
    return <Navigate to="/login" replace />
  }

  if (token && !roleReady) {
    return null
  }

  const effectiveRole = token ? role : 'CUSTOMER'
  const isCollector = effectiveRole === 'COLLECTOR'

  return (
    <>
      <Navbar role={effectiveRole} />
      {isCollector ? (
        <Routes>
          <Route path="/collector" element={<CollectorPortal />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/prices" element={<PriceList />} />
          <Route path="*" element={<Navigate to="/collector" replace />} />
        </Routes>
      ) : (
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/waste-intel" element={<WasteIntel />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/pickups" element={<Pickups />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/prices" element={<PriceList />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/collector" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/*" element={<PrivateLayout />} />
      </Routes>
    </BrowserRouter>
  )
}
