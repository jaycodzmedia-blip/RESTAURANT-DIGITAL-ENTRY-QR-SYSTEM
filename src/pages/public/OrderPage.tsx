import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, Clock, Receipt } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { orderStatusLabels, type OrderStatus } from '../../lib/types'
import { Alert, Button, Card, Field, Input, PageLoader } from '../../components/ui'

interface TrackedOrder {
  order_number: string
  status: OrderStatus
  payment_status: 'pending' | 'paid' | 'failed'
  payment_method: string
  subtotal: number
  service_charge: number
  total: number
  estimated_ready_at: string | null
  customer_name: string
  items: Array<{ name: string; quantity: number; line_total: number; special_instructions: string | null }>
  restaurant_name: string
}

export default function OrderPage() {
  const { slug, orderNumber } = useParams<{ slug: string; orderNumber: string }>()
  const [order, setOrder] = useState<TrackedOrder | null>(null)
  const [state, setState] = useState<'loading' | 'phone' | 'ready'>('loading')
  const [phone, setPhone] = useState(sessionStorage.getItem('lastOrderPhone') ?? '')
  const [error, setError] = useState<string | null>(null)

  const fetchOrder = useCallback(
    async (phoneValue: string, silent = false) => {
      try {
        const { data, error: rpcError } = await supabase.rpc('get_order_by_number', {
          p_order_number: orderNumber ?? '',
          p_phone: phoneValue,
        })
        if (rpcError) throw new Error(rpcError.message)
        setOrder(data as TrackedOrder)
        setState('ready')
        sessionStorage.setItem('lastOrderPhone', phoneValue)
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Order not found.')
          setState('phone')
        }
      }
    },
    [orderNumber]
  )

  useEffect(() => {
    const saved = sessionStorage.getItem('lastOrderPhone')
    if (saved) void fetchOrder(saved, true)
    else setState('phone')
  }, [fetchOrder])

  useEffect(() => {
    if (state !== 'ready') return
    const interval = setInterval(() => {
      const saved = sessionStorage.getItem('lastOrderPhone')
      if (saved) void fetchOrder(saved, true)
    }, 15000)
    return () => clearInterval(interval)
  }, [state, fetchOrder])

  if (state === 'loading') return <PageLoader />

  if (state === 'phone') {
    return (
      <div className="glow-bg flex min-h-screen items-center justify-center px-5">
        <Card className="w-full max-w-md">
          <h1 className="text-lg font-extrabold text-white">Track your order</h1>
          <p className="mt-1 text-sm text-brand-200/50">
            Enter the phone number you used for order {orderNumber}.
          </p>
          {error && <div className="mt-3"><Alert kind="error">{error}</Alert></div>}
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              void fetchOrder(phone)
            }}
          >
            <Field label="Phone number" htmlFor="track-phone">
              <Input
                id="track-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
            <Button type="submit" className="w-full">
              Track order
            </Button>
          </form>
        </Card>
      </div>
    )
  }

  if (!order) return <PageLoader />

  const isPaid = order.payment_status === 'paid'

  return (
    <div className="glow-bg min-h-screen pb-16">
      <main className="mx-auto max-w-lg px-5 pt-8">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15">
            <CheckCircle2 className="text-emerald-300" size={32} />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-white">Order confirmed!</h1>
          <p className="mt-1 text-sm text-brand-200/60">
            The restaurant has received your order.
          </p>
        </div>

        <Card className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-brand-200/50">Order number</span>
            <span className="text-lg font-extrabold tracking-wide text-brand-300">{order.order_number}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-brand-200/60">Status</span>
            <span className="rounded-full bg-brand-600/20 px-3 py-1 text-xs font-bold text-brand-200">
              {orderStatusLabels[order.status]}
            </span>
          </div>
          {order.estimated_ready_at && (
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-brand-200/60">
                <Clock size={14} /> Estimated ready
              </span>
              <span className="font-semibold text-brand-100">
                {new Date(order.estimated_ready_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between text-sm">
            <span className="text-brand-200/60">Payment ({order.payment_method})</span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                isPaid ? 'bg-emerald-500/15 text-emerald-300' : 'bg-night-700 text-brand-200/60'
              }`}
            >
              {isPaid ? 'Paid' : 'Payment on collection'}
            </span>
          </div>
          <p className="text-xs text-brand-200/40">
            This page updates automatically — keep it open to follow your order.
          </p>
        </Card>

        <Card className="mt-4">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-brand-200/60">
            <Receipt size={14} /> Your items
          </h2>
          <ul className="divide-y divide-night-600">
            {order.items.map((item, index) => (
              <li key={index} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <div>
                  <span className="font-semibold text-white">
                    {item.quantity} × {item.name}
                  </span>
                  {item.special_instructions && (
                    <p className="text-xs text-brand-200/50">“{item.special_instructions}”</p>
                  )}
                </div>
                <span className="whitespace-nowrap text-brand-200">GHS {Number(item.line_total).toFixed(2)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-1 border-t border-night-600 pt-3 text-sm text-brand-100/70">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>GHS {Number(order.subtotal).toFixed(2)}</span>
            </div>
            {Number(order.service_charge) > 0 && (
              <div className="flex justify-between">
                <span>Service charge</span>
                <span>GHS {Number(order.service_charge).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-white">
              <span>Total</span>
              <span>GHS {Number(order.total).toFixed(2)}</span>
            </div>
          </div>
        </Card>

        <div className="mt-6 grid grid-cols-1 gap-3">
          <Link to={`/r/${slug}/me`}>
            <Button variant="secondary" className="w-full">
              View my profile & rewards
            </Button>
          </Link>
          <Link to={`/r/${slug}`}>
            <Button variant="ghost" className="w-full">
              Back to menu
            </Button>
          </Link>
        </div>
      </main>
    </div>
  )
}
