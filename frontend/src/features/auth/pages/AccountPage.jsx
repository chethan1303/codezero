import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/button.jsx'
import { useAuth } from '../hooks/useAuth.js'

export function AccountPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [isSigningOut, setIsSigningOut] = useState(false)

  async function handleLogout() {
    setError('')
    setIsSigningOut(true)

    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (logoutError) {
      setError(logoutError.message)
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
      <section className="w-full max-w-md space-y-6 rounded-xl border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
        <header className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">You’re signed in</h1>
          <p className="text-sm text-muted-foreground">Resident account</p>
        </header>
        <dl className="space-y-3 rounded-lg border bg-muted/40 p-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Name</dt>
            <dd className="font-medium">{user.name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="font-medium">{user.email}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Residence code</dt>
            <dd className="font-medium">{user.residenceCode}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Room number</dt>
            <dd className="font-medium">{user.roomNo}</dd>
          </div>
        </dl>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="h-10 w-full" disabled={isSigningOut} onClick={handleLogout} variant="outline">
          {isSigningOut ? 'Signing out…' : 'Sign out'}
        </Button>
      </section>
    </main>
  )
}
