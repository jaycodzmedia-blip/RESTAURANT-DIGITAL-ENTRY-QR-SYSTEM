import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useCart } from '../../context/CartContext'
import { loadRestaurantBySlug } from '../../lib/restaurants'
import { formatPrice, type Restaurant, type RestaurantSettings } from '../../lib/types'
import { Alert, PageLoader, Button, Card } from '../../components/ui'

export default function CartPage() {
  const { slug } = useParams<{ slug: string }>()
  const cart = useCart()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [settings, setSettings] = useState<RestaurantSettings | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'not_found'>('loading')

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    loadRestaurantBySlug(slug).then((res) => {
      if (cancelled) return
      if (!res.restaurant) {
        setState('not_found')
        return
      }
      setRestaurant(res.restaurant)
      setSettings(res.settings)
      setState('ready')
    })
    return () => {
      cancelled = true
    }
  }, [slug])

  if (state === 'loading') return <PageLoader />
  if (state === 'not_found' || !restaurant) {
    return (
      <div className="glow-bg flex min-h-screen items-center justify-center px-6 text-center">
        <p className="text-sm text-brand-200/60">Restaurant not found.</p>
      </div>
    )
  }

  const serviceCharge = settings ? (cart.subtotal * settings.service_charge_percent) / 100 : 0
  const total = cart.subtotal + serviceCharge

  return (
    <div className="glow-bg min-h-screen pb-32">
      <header className="flex items-center gap-3 border-b border-night-600 px-5 py-4">
        <Link to={`/r/${restaurant.slug}`} className="text-brand-200/60 hover:text-white" aria-label="Back to menu">
          ←
        </Link>
        <h1 className="text-lg font-extrabold text-white">Your cart</h1>
        <span className="ml-auto text-xs text-brand-200/40">{restaurant.name}</span>
      </header>

      <main className="mx-auto max-w-lg px-5 pt-6">
        {cart.lines.length === 0 ? (
          <Card className="text-center">
            <ShoppingBag className="mx-auto text-brand-300/50" size={32} />
            <p className="mt-3 font-semibold text-white">Your cart is empty</p>
            <p className="mt-1 text-sm text-brand-200/50">Add something delicious from the menu.</p>
            <Link to={`/r/${restaurant.slug}`}>
              <Button className="mt-4">Browse the menu</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-3">
            {cart.lines.map((line) => (
              <div key={line.menuItemId} className="flex gap-3 rounded-2xl border border-night-600 bg-night-800/70 p-3">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                  {line.imageUrl ? (
                    <img src={line.imageUrl} alt={line.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-night-700 to-brand-900/40" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{line.name}</h3>
                    <p className="whitespace-nowrap text-sm font-extrabold text-brand-300">
                      {formatPrice(line.unitPrice * line.quantity, line.currency)}
                    </p>
                  </div>
                  {line.specialInstructions && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-brand-200/50">“{line.specialInstructions}”</p>
                  )}
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex items-center gap-2 rounded-full border border-night-600 bg-night-900 px-1.5 py-0.5">
                      <button
                        aria-label={`Decrease ${line.name} quantity`}
                        onClick={() => cart.updateQuantity(line.menuItemId, line.quantity - 1)}
                        className="rounded-full p-1 text-brand-200 hover:bg-night-700"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="w-5 text-center text-sm font-bold text-white">{line.quantity}</span>
                      <button
                        aria-label={`Increase ${line.name} quantity`}
                        onClick={() => cart.updateQuantity(line.menuItemId, line.quantity + 1)}
                        className="rounded-full p-1 text-brand-200 hover:bg-night-700"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <button
                      onClick={() => cart.removeLine(line.menuItemId)}
                      className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-red-300/70 hover:bg-red-500/10 hover:text-red-300"
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}

            <Card className="space-y-2">
              <div className="flex justify-between text-sm text-brand-100/70">
                <span>Subtotal</span>
                <span>{formatPrice(cart.subtotal)}</span>
              </div>
              {serviceCharge > 0 && (
                <div className="flex justify-between text-sm text-brand-100/70">
                  <span>Service charge ({settings?.service_charge_percent}%)</span>
                  <span>{formatPrice(serviceCharge)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-night-600 pt-2 text-base font-extrabold text-white">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </Card>

            {settings && (
              <Alert kind="info">
                You'll earn about {Math.floor(total * settings.points_per_currency)} loyalty points with
                this order.
              </Alert>
            )}
          </div>
        )}
      </main>

      {cart.lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-night-600 bg-night-950/95 p-4 backdrop-blur">
          <div className="mx-auto max-w-lg">
            <Link to={`/r/${restaurant.slug}/checkout`} className="block">
              <Button className="w-full py-4 text-base">
                Continue to checkout <ArrowRight size={18} />
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
