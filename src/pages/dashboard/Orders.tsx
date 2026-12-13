import { useEffect, useState } from 'react'
import { Receipt, UserX, UserCheck, CheckCircle2, XCircle } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { formatDateTime } from '../../lib/format'
import { orderStatusLabels, type Order, type RewardClaimInfo } from '../../lib/types'
import { Alert, Button, Card } from '../../components/ui'

const nextStatusActions: Partial<Record<Order['status'], { label: string; to: Order['status'] }[]>> = {
  pending: [
    { label: 'Accept', to: 'confirmed' },
    { label: 'Reject', to: 'cancelled' },
  ],
  confirmed: [{ label: 'Start preparing', to: 'preparing' }],
  preparing: [{ label: 'Mark ready', to: 'ready' }],
  ready: [{ label: 'Complete', to: 'completed' }],
}

type OrderWithItems = Omit<Order, 'order_items'> & {
  order_items?: Array<{ name: string; quantity: number }>
}

export default function Orders() {
  const { restaurant } = useAuth()
  const [orders, setOrders] = useState<OrderWithItems[]>([])
  const [claims, setClaims] = useState<Array<RewardClaimInfo & { token: string; customer_id: string | null }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!restaurant) return
    const restaurantId = restaurant.id
    let cancelled = false
    setLoading(true)

    ;(async () => {
      const [ordersRes, itemsRes, claimsRes] = await Promise.all([
        supabase.from('orders').select('*').eq('restaurant_id', restaurantId).order('created_at', { ascending: false }).limit(50),
        supabase
          .from('order_items')
          .select('order_id, name, quantity')
          .in('order_id', (await supabase.from('orders').select('id').eq('restaurant_id', restaurantId).limit(50)).data?.map((o: { id: string }) => o.id) ?? ['00000000-0000-0000-0000-000000000000']),
        supabase
          .from('reward_claims')
          .select('token, status, reward_points, customer_id, created_at, expires_at, orders(order_number, total)')
          .eq('restaurant_id', restaurantId)
          .order('created_at', { ascending: false })
          .limit(50),
      ])
      if (cancelled) return
      if (ordersRes.error || itemsRes.error || claimsRes.error) {
        setError(ordersRes.error?.message ?? itemsRes.error?.message ?? claimsRes.error?.message ?? 'Failed to load orders.')
        setLoading(false)
        return
      }
      const itemsByOrder = new Map<string, Array<{ name: string; quantity: number }>>()
      for (const item of (itemsRes.data as Array<{ order_id: string; name: string; quantity: number }>) ?? []) {
        const list = itemsByOrder.get(item.order_id) ?? []
        list.push({ name: item.name, quantity: item.quantity })
        itemsByOrder.set(item.order_id, list)
      }
      setOrders(
        ((ordersRes.data as OrderWithItems[]) ?? []).map((order) => ({
          ...order,
          order_items: itemsByOrder.get(order.id) ?? [],
        }))
      )
      setClaims(
        ((claimsRes.data as unknown as Array<Record<string, unknown>>) ?? []).map((row) => ({
          token: row.token as string,
          customer_id: row.customer_id as string | null,
          status: row.status,
          reward_points: row.reward_points,
          expires_at: row.expires_at as string,
          restaurant_name: restaurant.name,
          restaurant_slug: restaurant.slug,
          order_number: (row.orders as { order_number: string } | null)?.order_number ?? '',
          order_total: (row.orders as { total: number } | null)?.total ?? 0,
        })) as Array<RewardClaimInfo & { token: string; customer_id: string | null }>
      )
      setLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [restaurant])

  if (!restaurant) return null

  const updateStatus = async (order: OrderWithItems, status: Order['status']) => {
    setError(null)
    const { error: updateError } = await supabase.from('orders').update({ status }).eq('id', order.id)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)))
  }

  const markPaid = async (order: OrderWithItems) => {
    setError(null)
    const { error: updateError } = await supabase.from('orders').update({ payment_status: 'paid' }).eq('id', order.id)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, payment_status: 'paid' } : o)))
  }

  const activeOrders = orders.filter((o) => !['completed', 'cancelled'].includes(o.status))
  const pastOrders = orders.filter((o) => ['completed', 'cancelled'].includes(o.status))

  const renderOrder = (order: OrderWithItems) => {
    const actions = nextStatusActions[order.status] ?? []
    return (
      <Card key={order.id} className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold tracking-wide text-white">{order.order_number}</span>
              <span className="rounded-full bg-night-700 px-2 py-0.5 text-xs font-semibold text-brand-200">
                {orderStatusLabels[order.status]}
              </span>
              {order.customer_id ? (
                <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                  <UserCheck size={11} /> Registered
                </span>
              ) : (
                <span className="flex items-center gap-1 rounded-full bg-night-700 px-2 py-0.5 text-xs font-semibold text-brand-200/70">
                  <UserX size={11} /> Guest
                </span>
              )}
              {order.payment_status === 'paid' && (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                  Paid
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-brand-200/50">
              {order.customer_name} · {order.customer_phone} · {formatDateTime(order.created_at)}
            </p>
          </div>
          <p className="text-lg font-extrabold text-brand-300">GHS {Number(order.total).toFixed(2)}</p>
        </div>
        <ul className="text-sm text-brand-100/70">
          {(order.order_items ?? []).map((item, index) => (
            <li key={index}>
              {item.quantity} × {item.name}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <Button
              key={action.to}
              variant={action.to === 'cancelled' ? 'danger' : 'primary'}
              className="px-3 py-1.5 text-xs"
              onClick={() => updateStatus(order, action.to)}
            >
              {action.to === 'cancelled' ? <XCircle size={13} /> : <CheckCircle2 size={13} />}
              {action.label}
            </Button>
          ))}
          {order.payment_method === 'cash' && order.payment_status !== 'paid' && (
            <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => markPaid(order)}>
              Cash received — mark paid
            </Button>
          )}
        </div>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Orders</h1>
        <p className="mt-1 text-sm text-brand-200/50">
          Live incoming orders — guests and registered customers.
        </p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {loading && <Alert kind="info">Loading orders…</Alert>}

      {!loading && orders.length === 0 && (
        <Card>
          <div className="flex items-center gap-3">
            <Receipt className="text-brand-300" size={22} />
            <p className="text-sm text-brand-200/60">
              No orders yet. Orders placed from your customer page appear here instantly.
            </p>
          </div>
        </Card>
      )}

      {activeOrders.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">Active orders</h2>
          {activeOrders.map(renderOrder)}
        </section>
      )}

      {claims.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">Reward claims</h2>
          <Card className="divide-y divide-night-600 !py-0">
            {claims.map((claim) => (
              <div key={claim.token} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold text-white">
                    {claim.order_number} · +{claim.reward_points} pts
                  </p>
                  <p className="text-xs text-brand-200/50">
                    {claim.customer_id ? 'Claimed — attached to customer profile' : 'Unclaimed — waiting for registration'}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                    claim.status === 'claimed'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : claim.status === 'pending'
                        ? 'bg-brand-600/20 text-brand-200'
                        : 'bg-night-700 text-brand-200/50'
                  }`}
                >
                  {claim.status}
                </span>
              </div>
            ))}
          </Card>
        </section>
      )}

      {pastOrders.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">History</h2>
          {pastOrders.map(renderOrder)}
        </section>
      )}
    </div>
  )
}
