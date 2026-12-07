import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { PageLoader } from '../ui/primitives'

export function RequireAuth() {
  const { isAuthenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoader text="Проверяем сессию…" />
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <Outlet />
}

export function RequireAdmin() {
  const { isAuthenticated, isAdmin, loading } = useAuth()

  if (loading) return <PageLoader text="Проверяем доступ…" />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/app" replace />
  return <Outlet />
}

export function GuestOnly() {
  const { isAuthenticated, loading } = useAuth()

  if (loading) return <PageLoader text="Проверяем сессию…" />
  if (isAuthenticated) return <Navigate to="/app" replace />
  return <Outlet />
}
