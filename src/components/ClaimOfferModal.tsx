import { useState, type FormEvent } from 'react'
import { Gift, PartyPopper, X, Copy, Check } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { validateClaimForm, type ClaimFormData } from '../lib/validation'
import type { ClaimResult, Offer, Restaurant } from '../lib/types'
import { Alert, Button, Field, Input } from './ui'

interface ClaimOfferModalProps {
  restaurant: Restaurant
  offer: Offer
  onClose: () => void
}

type Step = 'offer' | 'form' | 'success'

export default function ClaimOfferModal({ restaurant, offer, onClose }: ClaimOfferModalProps) {
  const [step, setStep] = useState<Step>('offer')
  const [form, setForm] = useState<ClaimFormData>({
    fullName: '',
    phone: '',
    email: '',
    birthday: '',
    termsAccepted: false,
  })
  const [marketingConsent, setMarketingConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<ClaimResult | null>(null)
  const [copied, setCopied] = useState(false)

  const set = (patch: Partial<ClaimFormData>) => setForm((prev) => ({ ...prev, ...patch }))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const validation = validateClaimForm(form)
    if (!validation.valid) {
      setError(validation.message)
      return
    }
    setSubmitting(true)
    const { data, error: rpcError } = await supabase.rpc('claim_welcome_offer', {
      p_restaurant_id: restaurant.id,
      p_offer_id: offer.id,
      p_full_name: form.fullName.trim(),
      p_phone: form.phone.trim(),
      p_email: form.email.trim(),
      p_birthday: form.birthday,
      p_marketing_consent: marketingConsent,
    })
    setSubmitting(false)
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    const claimResult = data as ClaimResult
    setResult(claimResult)
    setStep('success')
  }

  const handleCopy = async () => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.reward_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-night-600 bg-night-900 p-6 shadow-card sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-glow">
              <Gift size={20} className="text-white" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-300">
                A gift before your order
              </p>
              <p className="text-sm text-brand-100/60">{restaurant.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-brand-200/40 hover:text-white" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {step === 'offer' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-brand-500/30 bg-gradient-to-br from-brand-900/50 to-night-800 p-5 text-center">
              <h2 className="text-xl font-extrabold text-white">
                {offer.reward_label || offer.title}
              </h2>
              {offer.description && (
                <p className="mt-2 text-sm text-brand-100/70">{offer.description}</p>
              )}
            </div>
            <p className="text-center text-xs text-brand-200/50">
              Claim it with your name, phone, email and birthday. Takes 30 seconds.
            </p>
            <Button className="w-full" onClick={() => setStep('form')}>
              <Gift size={16} /> Claim reward
            </Button>
            <button onClick={onClose} className="w-full text-center text-xs text-brand-200/40 hover:text-brand-200">
              No thanks, continue without a reward
            </button>
          </div>
        )}

        {step === 'form' && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert kind="error">{error}</Alert>}
            <Field label="Full name" htmlFor="claim-name">
              <Input
                id="claim-name"
                required
                value={form.fullName}
                onChange={(e) => set({ fullName: e.target.value })}
                placeholder="Ama Mensah"
              />
            </Field>
            <Field label="Phone number" htmlFor="claim-phone">
              <Input
                id="claim-phone"
                type="tel"
                required
                value={form.phone}
                onChange={(e) => set({ phone: e.target.value })}
                placeholder="0244 123 456"
              />
            </Field>
            <Field label="Email address" htmlFor="claim-email">
              <Input
                id="claim-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => set({ email: e.target.value })}
                placeholder="you@example.com"
              />
            </Field>
            <Field label="Birthday" htmlFor="claim-birthday">
              <Input
                id="claim-birthday"
                type="date"
                required
                max={new Date().toISOString().split('T')[0]}
                value={form.birthday}
                onChange={(e) => set({ birthday: e.target.value })}
              />
            </Field>
            <p className="text-xs leading-relaxed text-brand-200/50">
              We use this to identify your reward and send your birthday treat. Birthday details are
              needed to process your birthday reward.
            </p>
            <label className="flex items-start gap-3 text-xs text-brand-100/70">
              <input
                type="checkbox"
                checked={form.termsAccepted}
                onChange={(e) => set({ termsAccepted: e.target.checked })}
                className="mt-0.5 accent-brand-500"
              />
              <span>
                I agree to {restaurant.name} processing my details to provide and verify my reward.{' '}
                <span className="text-brand-300">(required)</span>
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
                Send me offers, birthday rewards and news from {restaurant.name}.{' '}
                <span className="text-brand-300">(optional)</span>
              </span>
            </label>
            <Button type="submit" loading={submitting} className="w-full">
              Claim my reward
            </Button>
            <button
              type="button"
              onClick={() => setStep('offer')}
              className="w-full text-center text-xs text-brand-200/40 hover:text-brand-200"
            >
              Back
            </button>
          </form>
        )}

        {step === 'success' && result && (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15">
              <PartyPopper className="text-emerald-300" size={26} />
            </div>
            <h2 className="text-xl font-extrabold text-white">
              {result.already_claimed ? 'You already have this reward!' : 'Reward claimed!'}
            </h2>
            <p className="text-sm text-brand-100/70">{result.reward_title}</p>
            <div className="rounded-2xl border border-brand-500/40 bg-night-800 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-200/50">
                Your reward code
              </p>
              <button
                onClick={handleCopy}
                className="mt-1 flex w-full items-center justify-center gap-2 text-2xl font-extrabold tracking-widest text-brand-300"
              >
                {result.reward_code} {copied ? <Check size={18} /> : <Copy size={16} />}
              </button>
              <p className="mt-1 text-xs text-brand-200/40">
                Valid until {new Date(result.expires_at).toLocaleDateString()} · show this code when
                ordering
              </p>
            </div>
            <Button className="w-full" onClick={onClose}>
              Continue
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
