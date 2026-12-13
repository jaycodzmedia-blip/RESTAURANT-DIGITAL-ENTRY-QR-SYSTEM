import { useEffect, useMemo, useState } from 'react'
import { Search, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { formatDateTime } from '../../lib/format'
import type { Customer } from '../../lib/types'
import { Alert, Card, Input, Spinner } from '../../components/ui'

export default function Customers() {
  const { restaurant } = useAuth()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!restaurant) return
    setLoading(true)
    supabase
      .from('customers')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .order('created_at', { ascending: false })
      .limit(500)
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message)
        else setCustomers((data as Customer[]) ?? [])
        setLoading(false)
      })
  }, [restaurant])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return customers
    return customers.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q) ||
        c.phone.replace(/[^0-9]/g, '').includes(q.replace(/[^0-9]/g, ''))
    )
  }, [customers, search])

  if (!restaurant) return null

  const marketingCount = customers.filter((c) => c.marketing_consent).length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Customers</h1>
        <p className="mt-1 text-sm text-brand-200/50">
          {customers.length} registered · {marketingCount} with marketing consent
        </p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {loading && <Spinner />}

      {!loading && (
        <>
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-200/40" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email or phone…"
              className="pl-10"
            />
          </div>

          {filtered.length === 0 ? (
            <Card>
              <div className="flex items-center gap-3">
                <Users className="text-brand-300" size={22} />
                <p className="text-sm text-brand-200/60">
                  {customers.length === 0
                    ? 'No customers yet. Once someone claims your welcome offer via a QR code, they appear here.'
                    : 'No customers match your search.'}
                </p>
              </div>
            </Card>
          ) : (
            <Card className="overflow-x-auto p-0">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-night-600 text-xs uppercase tracking-wide text-brand-200/50">
                    <th className="px-5 py-3 font-semibold">Name</th>
                    <th className="px-5 py-3 font-semibold">Type</th>
                    <th className="px-5 py-3 font-semibold">Phone</th>
                    <th className="px-5 py-3 font-semibold">Email</th>
                    <th className="px-5 py-3 font-semibold">Points</th>
                    <th className="px-5 py-3 font-semibold">Birthday</th>
                    <th className="px-5 py-3 font-semibold">Marketing</th>
                    <th className="px-5 py-3 font-semibold">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-night-600">
                  {filtered.map((customer) => (
                    <tr key={customer.id} className="hover:bg-night-700/40">
                      <td className="px-5 py-3 font-medium text-white">{customer.full_name}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            customer.auth_user_id
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-night-700 text-brand-200/60'
                          }`}
                        >
                          {customer.auth_user_id ? 'Registered' : 'Guest'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-brand-100/70">{customer.phone}</td>
                      <td className="px-5 py-3 text-brand-100/70">{customer.email ?? '—'}</td>
                      <td className="px-5 py-3 font-bold text-brand-300">{customer.loyalty_points}</td>
                      <td className="px-5 py-3 text-brand-100/70">{customer.birthday}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            customer.marketing_consent
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-night-700 text-brand-200/50'
                          }`}
                        >
                          {customer.marketing_consent ? 'Opted in' : 'Not opted in'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs text-brand-200/40">
                        {formatDateTime(customer.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
