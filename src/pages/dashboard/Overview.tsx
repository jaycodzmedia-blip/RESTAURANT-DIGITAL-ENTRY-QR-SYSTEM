import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, QrCode as QrIcon, Store, Ticket, Users, TrendingUp } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { formatDateTime } from '../../lib/format'
import type { VisitEvent } from '../../lib/types'
import { Alert, Card } from '../../components/ui'

export default function Overview() {
  const { restaurant } = useAuth()
  const [totalVisits, setTotalVisits] = useState<number | null>(null)
  const [weekVisits, setWeekVisits] = useState<number | null>(null)
  const [qrVisits, setQrVisits] = useState<number | null>(null)
  const [customerCount, setCustomerCount] = useState<number | null>(null)
  const [activeRewards, setActiveRewards] = useState<number | null>(null)
  const [recent, setRecent] = useState<VisitEvent[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!restaurant) return
    const restaurantId = restaurant.id
    let cancelled = false
    setError(null)

    const run = async () => {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

      const [total, week, qr, recentEvents, customersCount, rewardsCount] = await Promise.all([
        supabase.from('visit_events').select('id', { count: 'exact', head: true }).eq('restaurant_id', restaurantId),
        supabase
          .from('visit_events')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', restaurantId)
          .gte('visited_at', weekAgo),
        supabase
          .from('visit_events')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', restaurantId)
          .eq('source', 'qr'),
        supabase
          .from('visit_events')
          .select('*')
          .eq('restaurant_id', restaurantId)
          .order('visited_at', { ascending: false })
          .limit(8),
        supabase.from('customers').select('id', { count: 'exact', head: true }).eq('restaurant_id', restaurantId),
        supabase
          .from('customer_rewards')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'active'),
      ])

      if (cancelled) return
      if (total.error || week.error || qr.error || recentEvents.error || customersCount.error || rewardsCount.error) {
        setError('Could not load analytics.')
        return
      }
      setTotalVisits(total.count ?? 0)
      setWeekVisits(week.count ?? 0)
      setQrVisits(qr.count ?? 0)
      setCustomerCount(customersCount.count ?? 0)
      setActiveRewards(rewardsCount.count ?? 0)
      setRecent((recentEvents.data as VisitEvent[]) ?? [])
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [restaurant])

  if (!restaurant) {
    return <Alert kind="info">Loading your restaurant…</Alert>
  }

  const publicUrl = `${window.location.origin}/r/${restaurant.slug}`

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Overview</h1>
        <p className="mt-1 text-sm text-brand-200/50">QR entry performance for {restaurant.name}</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-brand-600/20 p-2.5 text-brand-300">
              <Users size={20} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-200/50">Customers</p>
              <p className="text-2xl font-bold text-white">{customerCount ?? '—'}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-brand-600/20 p-2.5 text-brand-300">
              <Ticket size={20} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-200/50">Active rewards</p>
              <p className="text-2xl font-bold text-white">{activeRewards ?? '—'}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-brand-600/20 p-2.5 text-brand-300">
              <Eye size={20} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-200/50">Total visits</p>
              <p className="text-2xl font-bold text-white">{totalVisits ?? '—'}</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-brand-600/20 p-2.5 text-brand-300">
              <TrendingUp size={20} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-200/50">Visits last 7 days</p>
              <p className="text-2xl font-bold text-white">{weekVisits ?? '—'}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-brand-600/20 p-2.5 text-brand-300">
              <QrIcon size={20} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-200/50">From QR scans</p>
              <p className="text-2xl font-bold text-white">{qrVisits ?? '—'}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">Your public link</h2>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <code className="rounded-lg bg-night-900 px-3 py-2 text-sm text-brand-200">{publicUrl}</code>
          <Link
            to="/dashboard/qr"
            className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500"
          >
            Get your QR codes
          </Link>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-brand-200/60">Recent visits</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-brand-200/40">
            No visits recorded yet. Print your QR codes and put them on tables — scans appear here.
          </p>
        ) : (
          <ul className="divide-y divide-night-600">
            {recent.map((event) => (
              <li key={event.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="flex items-center gap-2 text-brand-100/80">
                  <QrIcon size={14} className="text-brand-400" />
                  {event.source === 'qr' ? 'QR scan' : event.source}
                  {event.utm_medium === 'table' && ' (table)'}
                </span>
                <span className="text-xs text-brand-200/40">{formatDateTime(event.visited_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link to="/dashboard/profile" className="group">
          <Card className="transition group-hover:border-brand-500/50">
            <div className="flex items-center gap-3">
              <Store className="text-brand-300" size={22} />
              <div>
                <p className="font-semibold text-white">Restaurant profile</p>
                <p className="text-sm text-brand-200/50">Logo, cover image, hours, contact and socials</p>
              </div>
            </div>
          </Card>
        </Link>
        <Link to="/dashboard/qr" className="group">
          <Card className="transition group-hover:border-brand-500/50">
            <div className="flex items-center gap-3">
              <QrIcon className="text-brand-300" size={22} />
              <div>
                <p className="font-semibold text-white">QR codes</p>
                <p className="text-sm text-brand-200/50">Generate, download PNG/SVG and print table codes</p>
              </div>
            </div>
          </Card>
        </Link>
      </div>
    </div>
  )
}
