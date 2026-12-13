import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CheckCircle, Gift, PartyPopper, Star, TrendingUp } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import type { RewardClaimInfo } from '../../lib/types'
import { Button, Card, PageLoader } from '../../components/ui'

export default function RewardPage() {
  const { slug, token } = useParams<{ slug: string; token: string }>()
  const navigate = useNavigate()
  const [claim, setClaim] = useState<RewardClaimInfo | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'invalid'>('loading')

  useEffect(() => {
    if (!token) return
    let cancelled = false
    supabase
      .rpc('get_reward_claim', { p_token: token })
      .then(({ data, error: rpcError }) => {
        if (cancelled) return
        if (rpcError || !data) {
          setState('invalid')
          return
        }
        setClaim(data as RewardClaimInfo)
        setState('ready')
      })
    return () => {
      cancelled = true
    }
  }, [token])

  if (state === 'loading') return <PageLoader />

  if (state === 'invalid') {
    return (
      <div className="glow-bg flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <Gift className="text-brand-300/40" size={40} />
        <h1 className="mt-4 text-xl font-bold text-white">Reward link not found</h1>
        <p className="mt-2 max-w-sm text-sm text-brand-200/50">
          This reward link is invalid or has expired. Rewards are unlocked by placing an order.
        </p>
        <Link to={`/r/${slug}`}>
          <Button className="mt-6">Back to the menu</Button>
        </Link>
      </div>
    )
  }

  if (!claim) return <PageLoader />

  const handleClaim = () => {
    navigate(`/r/${slug}/reward/${token}/claim`)
  }

  return (
    <div className="glow-bg flex min-h-screen flex-col items-center justify-center px-5 py-10">
      {claim.status === 'pending' && (
        <div className="w-full max-w-md animate-fade-up text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-glow">
            <PartyPopper className="text-white" size={36} />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-brand-300">
            Order {claim.order_number} · successful
          </p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight text-white">
            Congratulations!
            <br />
            You've unlocked a reward!
          </h1>

          <Card className="mt-6 space-y-3 text-left">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-brand-600/20 p-2.5 text-brand-300">
                <Star size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-200/50">Loyalty points earned</p>
                <p className="text-2xl font-extrabold text-white">+{claim.reward_points} points</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-brand-600/20 p-2.5 text-brand-300">
                <TrendingUp size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-200/50">
                  Loyalty programme
                </p>
                <p className="text-sm text-brand-100/70">
                  Join {claim.restaurant_name}'s loyalty programme to keep your points, unlock birthday
                  rewards and climb the tiers.
                </p>
              </div>
            </div>
          </Card>

          <Button onClick={handleClaim} className="mt-6 w-full py-4 text-base">
            <Gift size={18} /> Claim my reward
          </Button>
          <p className="mt-3 text-xs text-brand-200/40">
            Claiming saves your points and this reward to your customer profile.
          </p>
          <Link to={`/r/${slug}/order/${claim.order_number}`} className="mt-4 block text-xs text-brand-200/40 hover:text-brand-200">
            View order details instead
          </Link>
        </div>
      )}

      {claim.status === 'claimed' && (
        <div className="w-full max-w-md text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15">
            <CheckCircle className="text-emerald-300" size={30} />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-white">Reward already claimed</h1>
          <p className="mt-2 text-sm text-brand-200/60">
            This reward from order {claim.order_number} has been claimed and added to a customer
            profile with {claim.reward_points} points.
          </p>
          <Link to={`/r/${slug}/me`}>
            <Button className="mt-6">View my profile</Button>
          </Link>
        </div>
      )}

      {claim.status === 'expired' && (
        <div className="w-full max-w-md text-center">
          <h1 className="text-2xl font-extrabold text-white">Reward link expired</h1>
          <p className="mt-2 text-sm text-brand-200/60">
            Reward links are valid for 14 days after your order.
          </p>
          <Link to={`/r/${slug}`}>
            <Button className="mt-6">Back to the menu</Button>
          </Link>
        </div>
      )}
    </div>
  )
}
