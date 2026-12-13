import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Copy, Check, Gift, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Alert, Button, Card, PageLoader, Spinner } from '../../components/ui'

export default function ReferPage() {
  const { slug } = useParams<{ slug: string }>()
  const { session, user } = useAuth()
  const [referralCode, setReferralCode] = useState<string | null>(null)
  const [state, setState] = useState<'loading' | 'anon' | 'ready'>('loading')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session || !user) {
      setState('anon')
      return
    }
    let cancelled = false
    ;(async () => {
      const { data, error: rpcError } = await supabase.rpc('ensure_referral_code')
      if (cancelled) return
      if (rpcError) {
        setError(rpcError.message)
        setState('ready')
        return
      }
      setReferralCode((data as string) ?? null)
      setState('ready')
    })()
    return () => {
      cancelled = true
    }
  }, [session, user])

  const shareUrl = referralCode
    ? `${window.location.origin}/r/${slug}?ref=${referralCode}&utm_source=referral&utm_medium=customer`
    : null

  const handleCopy = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setError('Could not copy the link.')
    }
  }

  if (state === 'loading') return <PageLoader />

  return (
    <div className="glow-bg min-h-screen pb-16">
      <main className="mx-auto max-w-lg px-5 pt-8">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-glow">
            <Users className="text-white" size={24} />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-white">Bring a friend</h1>
          <p className="mt-1 text-sm text-brand-200/60">
            Share your personal link and introduce friends to the restaurant.
          </p>
        </div>

        {error && <div className="mt-4"><Alert kind="error">{error}</Alert></div>}

        {state === 'anon' ? (
          <Card className="mt-6 text-center">
            <Gift className="mx-auto text-brand-300/60" size={28} />
            <p className="mt-3 text-sm text-brand-200/60">
              Claim a reward after your next order — your personal referral link is created with your
              profile.
            </p>
            <Link to={`/r/${slug}`}>
              <Button className="mt-4">Back to the menu</Button>
            </Link>
          </Card>
        ) : (
          <Card className="mt-6">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-200/50">Your referral link</p>
            {referralCode ? (
              <>
                <div className="mt-2 flex items-center gap-2 rounded-xl bg-night-900 px-3 py-2.5">
                  <code className="min-w-0 flex-1 truncate text-xs text-brand-200">{shareUrl}</code>
                  <button
                    onClick={handleCopy}
                    className="shrink-0 rounded-lg p-1.5 text-brand-300 hover:bg-night-700"
                    aria-label="Copy referral link"
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </div>
                <p className="mt-3 text-xs text-brand-200/40">
                  Referral rewards are credited when your friend's first qualifying order is verified.
                  Referral attribution launches with the full referral programme.
                </p>
                <Button onClick={handleCopy} variant="secondary" className="mt-4 w-full">
                  {copied ? 'Copied!' : 'Copy link to share'}
                </Button>
              </>
            ) : (
              <div className="mt-2 flex items-center gap-2 text-sm text-brand-200/50">
                <Spinner className="h-4 w-4" /> Creating your link…
              </div>
            )}
          </Card>
        )}

        <Link to={`/r/${slug}/me`} className="mt-6 block text-center text-xs text-brand-200/40 hover:text-brand-200">
          ← Back to my profile
        </Link>
      </main>
    </div>
  )
}
