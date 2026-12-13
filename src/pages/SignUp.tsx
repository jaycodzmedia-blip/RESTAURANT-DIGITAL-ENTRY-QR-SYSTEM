import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { UtensilsCrossed } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Alert, Button, Field, Input } from '../components/ui'

export default function SignUp() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const confirmEmail = (location.state as { confirmEmail?: boolean; email?: string } | null)?.confirmEmail === true
  const confirmEmailAddress = (location.state as { email?: string } | null)?.email
  const [fullName, setFullName] = useState('')
  const [restaurantName, setRestaurantName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setLoading(true)
    const { error: signUpError, needsEmailConfirmation } = await signUp(
      email,
      password,
      fullName,
      restaurantName
    )
    setLoading(false)
    if (signUpError) {
      setError(signUpError)
      return
    }
    if (needsEmailConfirmation) {
      navigate('/signup', { state: { confirmEmail: true, email }, replace: true })
    } else {
      navigate('/dashboard', { replace: true })
    }
  }

  return (
    <div className="glow-bg flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 shadow-glow">
            <UtensilsCrossed className="text-white" size={26} />
          </div>
          <h1 className="text-2xl font-bold text-white">Create your restaurant account</h1>
          <p className="mt-1 text-sm text-brand-200/50">Your digital menu and QR codes start here</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-night-600 bg-night-800/70 p-6 shadow-card">
          {confirmEmail && (
            <Alert kind="success">
              Account created{confirmEmailAddress ? ` for ${confirmEmailAddress}` : ''}. We sent you a
              confirmation link — open it in your email, then sign in below. You can also disable
              "Confirm email" in Supabase (Authentication → Providers → Email) for instant sign-ups
              during development.
            </Alert>
          )}
          {error && <Alert kind="error">{error}</Alert>}
          <Alert kind="info">
            By creating an account you agree that your restaurant profile is visible to customers who
            scan your QR codes.
          </Alert>
          <Field label="Your full name" htmlFor="fullName">
            <Input
              id="fullName"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ama Mensah"
            />
          </Field>
          <Field label="Restaurant name" htmlFor="restaurantName">
            <Input
              id="restaurantName"
              required
              value={restaurantName}
              onChange={(e) => setRestaurantName(e.target.value)}
              placeholder="Sunset Lounge"
            />
          </Field>
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@restaurant.com"
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
            />
          </Field>
          <Button type="submit" loading={loading} className="w-full">
            Create account
          </Button>
          <p className="text-center text-sm text-brand-200/50">
            Already have an account?{' '}
            <Link to="/signin" className="font-semibold text-brand-300 hover:text-brand-200">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
