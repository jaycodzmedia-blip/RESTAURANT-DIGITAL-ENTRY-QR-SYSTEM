import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import QRCode from 'qrcode'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { buildQrTarget } from '../../lib/qr'
import type { RestaurantTable } from '../../lib/types'
import { Alert, Button, Spinner } from '../../components/ui'

interface PrintEntry {
  id: string
  label: string
  dataUrl: string
  target: string
}

export default function QrPrint() {
  const { restaurant } = useAuth()
  const [entries, setEntries] = useState<PrintEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!restaurant) return
    let cancelled = false
    const run = async () => {
      const { data, error: fetchError } = await supabase
        .from('restaurant_tables')
        .select('*')
        .eq('restaurant_id', restaurant.id)
        .eq('is_active', true)
        .order('created_at')

      if (cancelled) return
      if (fetchError) {
        setError(fetchError.message)
        setLoading(false)
        return
      }
      const tables = (data as RestaurantTable[]) ?? []
      const withMain: PrintEntry[] = []
      const mainTarget = buildQrTarget({ slug: restaurant.slug })
      withMain.push({
        id: 'main',
        label: restaurant.name,
        dataUrl: await QRCode.toDataURL(mainTarget, { width: 512, margin: 2, color: { dark: '#0b0910', light: '#ffffff' } }),
        target: mainTarget,
      })
      for (const table of tables) {
        const target = buildQrTarget({ slug: restaurant.slug, tableCode: table.code })
        withMain.push({
          id: table.id,
          label: table.label,
          dataUrl: await QRCode.toDataURL(target, { width: 512, margin: 2, color: { dark: '#0b0910', light: '#ffffff' } }),
          target,
        })
      }
      if (!cancelled) {
        setEntries(withMain)
        setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [restaurant])

  if (!restaurant) return null

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Print layout</h1>
          <p className="mt-1 text-sm text-brand-200/50">
            Table cards ready to print and place on tables.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/dashboard/qr">
            <Button variant="secondary">
              <ArrowLeft size={16} /> Back
            </Button>
          </Link>
          <Button onClick={() => window.print()}>
            <Printer size={16} /> Print
          </Button>
        </div>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {loading && <Spinner />}

      {!loading && entries.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="print-card flex flex-col items-center rounded-2xl border border-night-600 bg-night-800/60 p-6 text-center"
            >
              <p className="text-lg font-bold text-white">{entry.label}</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-brand-300">
                Scan to view menu
              </p>
              <img src={entry.dataUrl} alt={`QR code for ${entry.label}`} className="mt-4 h-44 w-44 rounded-lg bg-white p-2" />
              <p className="mt-3 break-all text-[10px] text-brand-200/40">{entry.target}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
