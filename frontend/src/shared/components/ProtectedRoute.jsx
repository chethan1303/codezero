import { Navigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth.js'

export function ProtectedRoute({ children }) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return <p className="p-8 text-center text-sm text-muted-foreground">Checking your session…</p>
  }

  return user ? children : <Navigate to="/login" replace />
}