import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Gift, History, LogIn, Sparkles, Star, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { orderStatusLabels, type Customer, type LoyaltyTransaction, type Order } from '../../lib/types'
import { Alert, Button, Card, Field, Input, PageLoader } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { formatDateTime } from '../../lib/format'

export default function ProfilePage() {
  const { slug } = useParams<{ slug: string }>()
  const { session, user } = useAuth()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([])
  const [state, setState] = useState<'loading' | 'anon' | 'ready' | 'no_profile'>('loading')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [magicSent, setMagicSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session || !user) {
      setState('anon')
      return
    }
    let cancelled = false
    setState('loading')
    ;(async () => {
      const { data: customerData } = await supabase
        .from('customers')
        .select('*')
        .eq('auth_user_id', user.id)
        .maybeSingle()
      if (cancelled) return
      if (!customerData) {
        setState('no_profile')
        return
      }
      setCustomer(customerData as Customer)
      const [ordersRes, txRes] = await Promise.all([
        supabase.from('orders').select('*').eq('customer_id', (customerData as Customer).id).order('created_at', { ascending: false }).limit(20),
        supabase.from('loyalty_transactions').select('*').eq('customer_id', (customerData as Customer).id).order('created_at', { ascending: false }).limit(20),
      ])
      if (cancelled) return
      setOrders((ordersRes.data as Order[]) ?? [])
      setTransactions((txRes.data as LoyaltyTransaction[]) ?? [])
      setState('ready')
    })()
    return () => {
      cancelled = true
    }
  }, [session, user])

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password) {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
      if (signInError) {
        setError(signInError.message)
        return
      }
    } else {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: { data: { account_type: 'customer' } },
      })
      if (otpError) {
        setError(otpError.message)
        return
      }
      setMagicSent(true)
    }
  }

  if (state === 'loading') return <PageLoader />

  if (state === 'anon' || state === 'no_profile') {
    return (
      <div className="glow-bg min-h-screen pb-16">
        <main className="mx-auto max-w-md px-5 pt-10">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-glow">
              <LogIn className="text-white" size={24} />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-white">Welcome back</h1>
            <p className="mt-1 text-sm text-brand-200/60">
              Sign in to see your points, rewards and order history.
            </p>
          </div>
          <form onSubmit={handleSignIn} className="mt-6 space-y-4">
            {error && <Alert kind="error">{error}</Alert>}
            {magicSent && (
              <Alert kind="success">
                Magic link sent! Open the email on this device and you'll be signed in.
              </Alert>
            )}
            <Card className="space-y-4">
              <Field label="Email" htmlFor="profile-email">
                <Input
                  id="profile-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </Field>
              <Field label="Password (optional)" htmlFor="profile-password">
                <Input
                  id="profile-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Leave empty for a magic link"
                />
              </Field>
              <Button type="submit" className="w-full">
                {password ? 'Sign in' : 'Send magic link'}
              </Button>
            </Card>
            <p className="pb-8 text-center text-xs text-brand-200/40">
              New here? Place an order — your reward and account are unlocked after your first order.
            </p>
          </form>
        </main>
      </div>
    )
  }

  if (!customer) return <PageLoader />

  return (
    <div className="glow-bg min-h-screen pb-16">
      <main className="mx-auto max-w-lg space-y-4 px-5 pt-8">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-xl font-extrabold text-white">
            {customer.full_name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white">{customer.full_name}</h1>
            <p className="text-xs text-brand-200/50">Member · {customer.phone}</p>
          </div>
        </div>

        <Card className="flex items-center gap-4">
          <div className="flex-1 text-center">
            <p className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-200/50">
              <Star size={13} /> Points
            </p>
            <p className="text-3xl font-extrabold text-brand-300">{customer.loyalty_points}</p>
          </div>
          <div className="h-10 w-px bg-night-600" />
          <div className="flex-1 text-center">
            <p className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-200/50">
              <History size={13} /> Orders
            </p>
            <p className="text-3xl font-extrabold text-white">{orders.length}</p>
          </div>
        </Card>

        <section>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-brand-200/60">
            <History size={14} /> Order history
          </h2>
          {orders.length === 0 ? (
            <Card>
              <p className="text-sm text-brand-200/50">No orders yet on your profile.</p>
            </Card>
          ) : (
            <div className="space-y-2">
              {orders.map((order) => (
                <Link key={order.id} to={`/r/${slug}/order/${order.order_number}`}>
                  <Card className="flex items-center justify-between !py-3.5 transition hover:border-brand-500/40">
                    <div>
                      <p className="text-sm font-bold text-white">{order.order_number}</p>
                      <p className="text-xs text-brand-200/50">{formatDateTime(order.created_at)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-brand-200">GHS {Number(order.total).toFixed(2)}</p>
                      <p className="text-xs text-brand-200/50">{orderStatusLabels[order.status]}</p>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-brand-200/60">
            <Sparkles size={14} /> Points activity
          </h2>
          {transactions.length === 0 ? (
            <Card>
              <p className="text-sm text-brand-200/50">Claim a reward after your next order to earn points.</p>
            </Card>
          ) : (
            <Card className="divide-y divide-night-600 !py-0">
              {transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="text-brand-100/80">{tx.reason}</p>
                    <p className="text-xs text-brand-200/40">{formatDateTime(tx.created_at)}</p>
                  </div>
                  <span className={`font-extrabold ${tx.points_delta >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                    {tx.points_delta >= 0 ? '+' : ''}
                    {tx.points_delta}
                  </span>
                </div>
              ))}
            </Card>
          )}
        </section>

        <Link to={`/r/${slug}/refer`}>
          <Card className="flex items-center gap-3 transition hover:border-brand-500/40">
            <Users className="text-brand-300" size={20} />
            <div>
              <p className="flex items-center gap-1.5 font-semibold text-white">
                Bring a friend <Gift size={14} className="text-brand-300" />
              </p>
              <p className="text-xs text-brand-200/50">Share your referral link</p>
            </div>
          </Card>
        </Link>
      </main>
    </div>
  )
}
