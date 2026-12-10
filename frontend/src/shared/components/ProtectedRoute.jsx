import { Navigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth.js'

export function ProtectedRoute({ children, requiredRole }) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return <p className="p-8 text-center text-sm text-muted-foreground">Checking your session…</p>
  }

  if (!user) return <Navigate to="/login" replace />

  if (requiredRole && user.role !== requiredRole) {
    return (
      <Navigate
        to={user.role === 'Admin' ? '/admin' : '/account'}
        replace
      />
    )
  }

  return children
}