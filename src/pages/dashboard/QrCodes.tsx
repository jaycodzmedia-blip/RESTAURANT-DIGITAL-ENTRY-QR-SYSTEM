import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Printer, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { buildQrTarget } from '../../lib/qr'
import { generateTableCode } from '../../lib/slug'
import type { RestaurantTable } from '../../lib/types'
import { Alert, Button, Card, Field, Input } from '../../components/ui'
import QrCard from '../../components/QrCard'

export default function QrCodes() {
  const { restaurant } = useAuth()
  const [tables, setTables] = useState<RestaurantTable[]>([])
  const [newLabel, setNewLabel] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!restaurant) return
    setLoading(true)
    supabase
      .from('restaurant_tables')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .order('created_at')
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message)
        else setTables((data as RestaurantTable[]) ?? [])
        setLoading(false)
      })
  }, [restaurant])

  if (!restaurant) return null

  const restaurantQrTarget = buildQrTarget({ slug: restaurant.slug })

  const handleAddTable = async (e: FormEvent) => {
    e.preventDefault()
    const label = newLabel.trim()
    if (!label) return
    setError(null)
    const { data, error: insertError } = await supabase
      .from('restaurant_tables')
      .insert({ restaurant_id: restaurant.id, label, code: generateTableCode() })
      .select()
      .single()
    if (insertError) {
      setError(insertError.message)
      return
    }
    setTables((prev) => [...prev, data as RestaurantTable])
    setNewLabel('')
  }

  const handleToggleActive = async (table: RestaurantTable) => {
    const { error: updateError } = await supabase
      .from('restaurant_tables')
      .update({ is_active: !table.is_active })
      .eq('id', table.id)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setTables((prev) => prev.map((t) => (t.id === table.id ? { ...t, is_active: !t.is_active } : t)))
  }

  const handleDelete = async (table: RestaurantTable) => {
    const { error: deleteError } = await supabase
      .from('restaurant_tables')
      .delete()
      .eq('id', table.id)
    if (deleteError) {
      setError(deleteError.message)
      return
    }
    setTables((prev) => prev.filter((t) => t.id !== table.id))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">QR codes</h1>
          <p className="mt-1 text-sm text-brand-200/50">
            Every code leads to {restaurant.name}'s own page — never to another restaurant.
          </p>
        </div>
        <Link to="/dashboard/qr/print">
          <Button variant="secondary">
            <Printer size={16} /> Print layout
          </Button>
        </Link>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {loading && <Alert kind="info">Loading tables…</Alert>}

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-brand-200/60">Main restaurant QR</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <QrCard
            value={restaurantQrTarget}
            filenameBase={`qr-${restaurant.slug}`}
            title={restaurant.name}
            subtitle="Scans record a general visit"
          />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-brand-200/60">Table QR codes</h2>
        <Card className="mb-4">
          <form onSubmit={handleAddTable} className="flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <Field label="Table label" htmlFor="tableLabel">
                <Input
                  id="tableLabel"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="e.g. Table 1, Terrace 2, Bar"
                />
              </Field>
            </div>
            <Button type="submit">
              <Plus size={16} /> Add table
            </Button>
          </form>
        </Card>

        {tables.length === 0 && !loading ? (
          <p className="text-sm text-brand-200/40">
            No table QR codes yet. Add tables above to get a unique QR code for each table.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tables.map((table) => (
              <div key={table.id} className="relative">
                <QrCard
                  value={buildQrTarget({ slug: restaurant.slug, tableCode: table.code })}
                  filenameBase={`qr-${restaurant.slug}-${table.code}`}
                  title={table.label}
                  subtitle={`Code ${table.code} · ${table.is_active ? 'Active' : 'Inactive'}`}
                />
                <div className="mt-2 flex justify-center gap-2">
                  <Button
                    variant="ghost"
                    className="px-3 py-1.5 text-xs"
                    onClick={() => handleToggleActive(table)}
                  >
                    {table.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={() => handleDelete(table)}>
                    <Trash2 size={14} /> Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
