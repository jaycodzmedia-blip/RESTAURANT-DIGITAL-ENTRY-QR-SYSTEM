import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Gift, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { validateClaimForm, validateEmail, validateFullName, validatePhone, type ClaimFormData } from '../../lib/validation'
import { Alert, Button, Card, Field, Input } from '../../components/ui'

export default function ClaimRewardPage() {
  const { slug, token } = useParams<{ slug: string; token: string }>()
  const [form, setForm] = useState<ClaimFormData>({
    fullName: '',
    phone: '',
    email: '',
    birthday: '',
    termsAccepted: false,
  })
  const [password, setPassword] = useState('')
  const [marketingConsent, setMarketingConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState<{ pointsAdded: number; totalPoints: number; signedIn: boolean } | null>(null)

  const set = (patch: Partial<ClaimFormData>) => setForm((prev) => ({ ...prev, ...patch }))

  const handleRegisterAuthAccount = async (): Promise<boolean> => {
    const email = form.email.trim()
    if (!email || !validateEmail(email).valid) return false
    if (password && password.length < 8) {
      setError('Password must be at least 8 characters, or leave it empty.')
      return false
    }
    if (password) {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            account_type: 'customer',
            full_name: form.fullName.trim(),
            phone: form.phone.trim(),
            birthday: form.birthday,
          },
        },
      })
      if (signUpError) {
        setError(signUpError.message)
        return false
      }
      if (data.session) {
        const { error: claimError } = await supabase.rpc('claim_reward_with_account', { p_token: token })
        if (claimError) {
          setError(claimError.message)
          return false
        }
        setDone({ pointsAdded: 0, totalPoints: 0, signedIn: true })
        return true
      }
      setError(
        'Account created — confirm your email, sign in, then reopen this link to attach your reward.'
      )
      return false
    }
    return false
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const validation = validateClaimForm(form)
    if (!validation.valid) {
      setError(validation.message)
      return
    }
    if (form.email && !validateEmail(form.email).valid) {
      setError('Please enter a valid email address, or leave it empty.')
      return
    }
    if (validateFullName(form.fullName).message?.includes('too long')) {
      setError(validateFullName(form.fullName).message)
      return
    }
    if (!validatePhone(form.phone).valid) {
      setError(validatePhone(form.phone).message)
      return
    }
    setSubmitting(true)
    try {
      if (password) {
        const authOk = await handleRegisterAuthAccount()
        if (authOk) {
          setSubmitting(false)
          return
        }
        if (error) {
          setSubmitting(false)
          return
        }
      }
      const { data, error: rpcError } = await supabase.rpc('register_customer_claim', {
        p_token: token,
        p_full_name: form.fullName.trim(),
        p_phone: form.phone.trim(),
        p_birthday: form.birthday,
        p_email: form.email.trim() || null,
        p_marketing_consent: marketingConsent,
      })
      if (rpcError) throw new Error(rpcError.message)
      const result = data as { points_added: number; total_points: number }
      setDone({ pointsAdded: result.points_added, totalPoints: result.total_points, signedIn: false })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim the reward. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="glow-bg flex min-h-screen flex-col items-center justify-center px-5 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15">
          <Gift className="text-emerald-300" size={30} />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-white">You're in!</h1>
        <p className="mt-2 max-w-sm text-sm text-brand-200/60">
          Your profile is created, your order is saved to it and{' '}
          <span className="font-bold text-brand-200">+{done.pointsAdded} points</span> were added to
          your balance.
        </p>
        <div className="mt-6 w-full max-w-xs space-y-3">
          <Link to={`/r/${slug}/me`}>
            <Button className="w-full">View my profile & rewards</Button>
          </Link>
          <Link to={`/r/${slug}`}>
            <Button variant="secondary" className="w-full">
              Back to the menu
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="glow-bg min-h-screen pb-16">
      <main className="mx-auto max-w-md px-5 pt-8">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-glow">
            <Gift className="text-white" size={26} />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-white">Claim your reward</h1>
          <p className="mt-1 text-sm text-brand-200/60">
            Create your free customer profile to save your points and rewards.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && <Alert kind="error">{error}</Alert>}
          <Card className="space-y-4">
            <Field label="Full name" htmlFor="reg-name">
              <Input id="reg-name" required value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} />
            </Field>
            <Field label="Phone number" htmlFor="reg-phone">
              <Input id="reg-phone" type="tel" required value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="0244 123 456" />
            </Field>
            <Field label="Date of birth" htmlFor="reg-birthday">
              <Input
                id="reg-birthday"
                type="date"
                required
                max={new Date().toISOString().split('T')[0]}
                value={form.birthday}
                onChange={(e) => set({ birthday: e.target.value })}
              />
            </Field>
            <Field label="Email (optional — enables sign-in)" htmlFor="reg-email">
              <Input
                id="reg-email"
                type="email"
                value={form.email}
                onChange={(e) => set({ email: e.target.value })}
                placeholder="you@example.com"
              />
            </Field>
            <Field label="Password (optional)" htmlFor="reg-password">
              <Input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave empty for passwordless sign-in"
                minLength={8}
              />
            </Field>
          </Card>

          <Card className="space-y-3">
            <label className="flex items-start gap-3 text-xs text-brand-100/70">
              <input
                type="checkbox"
                checked={form.termsAccepted}
                onChange={(e) => set({ termsAccepted: e.target.checked })}
                className="mt-0.5 accent-brand-500"
              />
              <span>
                I agree to the restaurant processing my details to provide my account, rewards and
                order history. <span className="text-brand-300">(required)</span>
              </span>
            </label>
            <label className="flex items-start gap-3 text-xs text-brand-100/70">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="mt-0.5 accent-brand-500"
              />
              <span>
                Send me offers, birthday rewards and news.{' '}
                <span className="text-brand-300">(optional, separate from my account)</span>
              </span>
            </label>
            <p className="flex items-center gap-2 text-xs text-brand-200/40">
              <ShieldCheck size={13} /> With an email you can sign in with a secure magic link — no
              password needed.
            </p>
          </Card>

          <Button type="submit" loading={submitting} className="w-full py-4 text-base">
            Create my account & claim reward
          </Button>
          <Link to={`/r/${slug}/reward/${token}`} className="block pb-4 text-center text-xs text-brand-200/40 hover:text-brand-200">
            Back
          </Link>
        </form>
      </main>
    </div>
  )
}
