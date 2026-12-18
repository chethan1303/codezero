import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '../../../components/ui/button.jsx'
import { Input } from '../../../components/ui/input.jsx'
import { Label } from '../../../components/ui/label.jsx'
import { RoomNumberField } from '../../../components/RoomNumberField.jsx'
import { ApiError } from '../../../shared/lib/apiClient.js'
import { useAuth } from '../hooks/useAuth.js'
import { getPasswordStrength } from '../utils/passwordStrength.js'

export function AuthForm({ mode }) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const { login, register } = useAuth()
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [roomBlock, setRoomBlock] = useState('A')
  const [roomDigits, setRoomDigits] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const strength = getPasswordStrength(password)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    const credentials = { ...values }
    const confirmPassword = credentials.confirmPassword
    delete credentials.confirmPassword
    if (isRegister) {
      credentials.roomNo = `${credentials.roomBlock}-${credentials.roomDigits}`
      delete credentials.roomBlock
      delete credentials.roomDigits
    }

    if (isRegister && credentials.password !== confirmPassword) {
      setError('Passwords do not match')
      setIsSubmitting(false)
      return
    }

    try {
      let authenticatedUser
      if (isRegister) {
        authenticatedUser = await register(credentials)
      } else {
        authenticatedUser = await login(credentials)
      }
      navigate(authenticatedUser.role === 'Admin' ? '/admin' : '/account', {
        replace: true,
      })
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'Unable to complete your request')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
      <section className="w-full max-w-md rounded-xl border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
        <header className="mb-8 space-y-2 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
            C
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isRegister ? 'Create your resident account' : 'Welcome back'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isRegister
              ? 'Enter your details to get started.'
              : 'Sign in with your resident email and password.'}
          </p>
        </header>

        {error && (
          <p role="alert" className="mb-5 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <form className="space-y-4" onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  autoComplete="name"
                  id="name"
                  maxLength={80}
                  name="name"
                  required
                />
              </div>
            </>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              autoComplete="email"
              id="email"
              maxLength={254}
              name="email"
              required
              type="email"
            />
          </div>
          {isRegister && (
            <>
              <div className="space-y-2">
                <Label htmlFor="residenceCode">Residence code</Label>
                <Input
                  autoComplete="off"
                  id="residenceCode"
                  inputMode="numeric"
                  maxLength={6}
                  minLength={6}
                  name="residenceCode"
                  pattern="[0-9]{6}"
                  placeholder="6-digit code"
                  required
                  type="text"
                />
              </div>
              <RoomNumberField
                block={roomBlock}
                digits={roomDigits}
                idPrefix="registration-room"
                onBlockChange={setRoomBlock}
                onDigitsChange={setRoomDigits}
              />
            </>
          )}
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                className="pr-10"
                id="password"
                maxLength={isRegister ? 72 : undefined}
                minLength={isRegister ? 12 : undefined}
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type={showPassword ? 'text' : 'password'}
                value={password}
              />
              <button
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setShowPassword((isVisible) => !isVisible)}
                type="button"
              >
                {showPassword
                  ? <EyeOff aria-hidden="true" size={18} />
                  : <Eye aria-hidden="true" size={18} />}
              </button>
            </div>
            {isRegister && (
              <div className="space-y-2" aria-live="polite">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Password strength</span>
                  <span className="font-medium">{strength.label}</span>
                </div>
                <div
                  aria-label={`Password strength: ${strength.label}`}
                  aria-valuemax={strength.maxScore}
                  aria-valuemin={0}
                  aria-valuenow={strength.score}
                  className="flex gap-1"
                  role="progressbar"
                >
                  {strength.rules.map((rule) => (
                    <span
                      className={`h-1.5 flex-1 rounded-full ${rule.passed ? 'bg-primary' : 'bg-muted'}`}
                      key={rule.id}
                    />
                  ))}
                </div>
                <ul className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                  {strength.rules.map((rule) => (
                    <li className={rule.passed ? 'text-foreground' : ''} key={rule.id}>
                      <span aria-hidden="true">{rule.passed ? '✓' : '·'} </span>
                      {rule.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {isRegister && (
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <div className="relative">
                <Input
                  autoComplete="new-password"
                  className="pr-10"
                  id="confirmPassword"
                  name="confirmPassword"
                  required
                  type={showConfirmPassword ? 'text' : 'password'}
                />
                <button
                  aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                  aria-pressed={showConfirmPassword}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setShowConfirmPassword((isVisible) => !isVisible)}
                  type="button"
                >
                  {showConfirmPassword
                    ? <EyeOff aria-hidden="true" size={18} />
                    : <Eye aria-hidden="true" size={18} />}
                </button>
              </div>
            </div>
          )}
          <Button
            className="h-10 w-full"
            disabled={isSubmitting || (isRegister && !strength.isStrong)}
            type="submit"
          >
            {isSubmitting ? 'Please wait…' : isRegister ? 'Create resident account' : 'Sign in'}
          </Button>
        </form>

        <p className="pt-6 text-center text-sm text-muted-foreground">
          {isRegister ? 'Already have an account?' : 'New resident?'}{' '}
          <Link
            className="font-medium text-foreground underline underline-offset-4"
            to={isRegister ? '/login' : '/register'}
          >
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </main>
  )
}