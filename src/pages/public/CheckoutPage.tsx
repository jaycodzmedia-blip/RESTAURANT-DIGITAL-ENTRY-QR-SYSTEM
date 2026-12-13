import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Banknote, Smartphone, CreditCard, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useCart } from '../../context/CartContext'
import { loadRestaurantBySlug } from '../../lib/restaurants'
import { formatPrice, type PlaceOrderResult, type Restaurant, type RestaurantSettings } from '../../lib/types'
import { Alert, Button, Card, Field, Input, PageLoader } from '../../components/ui'

type PaymentChoice = 'cash' | 'momo' | 'card'

export default function CheckoutPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const cart = useCart()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [settings, setSettings] = useState<RestaurantSettings | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'not_found'>('loading')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [payment, setPayment] = useState<PaymentChoice>('cash')
  const [error, setError] = useState<string | null>(null)
  const [placing, setPlacing] = useState(false)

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

  if (cart.lines.length === 0) {
    return (
      <div className="glow-bg flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <p className="font-semibold text-white">Your cart is empty</p>
        <Link to={`/r/${restaurant.slug}`} className="mt-4">
          <Button>Back to menu</Button>
        </Link>
      </div>
    )
  }

  const serviceCharge = settings ? (cart.subtotal * settings.service_charge_percent) / 100 : 0
  const total = cart.subtotal + serviceCharge

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setPlacing(true)
    try {
      const { data, error: rpcError } = await supabase.rpc('place_guest_order', {
        p_restaurant_id: restaurant.id,
        p_table_id: sessionStorage.getItem('orderTableId') || null,
        p_customer_name: name.trim(),
        p_customer_phone: phone.trim(),
        p_items: cart.lines.map((line) => ({
          menu_item_id: line.menuItemId,
          quantity: line.quantity,
          special_instructions: line.specialInstructions,
          customizations: [],
        })),
        p_payment_method: payment,
        p_notes: notes.trim(),
      })
      if (rpcError) throw new Error(rpcError.message)
      const result = data as PlaceOrderResult
      cart.clear()
      if (result.reward_token) {
        navigate(`/r/${restaurant.slug}/reward/${result.reward_token}`, {
          state: { orderNumber: result.order_number },
          replace: true,
        })
      } else {
        navigate(`/r/${restaurant.slug}/order/${result.order_number}`, {
          state: { phone: phone.trim() },
          replace: true,
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place the order. Please try again.')
      setPlacing(false)
    }
  }

  const paymentOptions: Array<{ id: PaymentChoice; label: string; hint: string; icon: typeof Banknote; available: boolean }> = [
    { id: 'cash', label: 'Cash', hint: 'Pay at the counter when collecting', icon: Banknote, available: true },
    { id: 'momo', label: 'Mobile Money', hint: 'Coming soon', icon: Smartphone, available: false },
    { id: 'card', label: 'Card', hint: 'Coming soon', icon: CreditCard, available: false },
  ]

  return (
    <div className="glow-bg min-h-screen pb-16">
      <header className="flex items-center gap-3 border-b border-night-600 px-5 py-4">
        <Link to={`/r/${restaurant.slug}/cart`} className="text-brand-200/60 hover:text-white" aria-label="Back to cart">
          ←
        </Link>
        <h1 className="text-lg font-extrabold text-white">Checkout</h1>
        <span className="ml-auto text-xs text-brand-200/40">{restaurant.name}</span>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-5 pt-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert kind="error">{error}</Alert>}

          <Card className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">Your details</h2>
            <Field label="Name" htmlFor="checkout-name">
              <Input
                id="checkout-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="So we can call you when it's ready"
              />
            </Field>
            <Field label="Phone number" htmlFor="checkout-phone">
              <Input
                id="checkout-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0244 123 456"
              />
            </Field>
            <Field label="Order notes (optional)" htmlFor="checkout-notes">
              <Input
                id="checkout-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Allergies, delivery details…"
              />
            </Field>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">Payment method</h2>
            {paymentOptions.map(({ id, label, hint, icon: Icon, available }) => (
              <button
                key={id}
                type="button"
                disabled={!available}
                onClick={() => available && setPayment(id)}
                className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                  payment === id && available
                    ? 'border-brand-500/60 bg-brand-600/15'
                    : available
                      ? 'border-night-600 bg-night-800/60 hover:border-night-600/80'
                      : 'cursor-not-allowed border-night-600/50 bg-night-800/30 opacity-50'
                }`}
              >
                <Icon size={20} className={payment === id && available ? 'text-brand-300' : 'text-brand-200/40'} />
                <span className="flex-1">
                  <span className="block text-sm font-bold text-white">{label}</span>
                  <span className="block text-xs text-brand-200/50">{hint}</span>
                </span>
                {payment === id && available && (
                  <span className="h-4 w-4 rounded-full border-4 border-brand-400" aria-label="Selected" />
                )}
              </button>
            ))}
            <p className="flex items-center gap-2 text-xs text-brand-200/40">
              <ShieldCheck size={13} /> Payment is verified by the restaurant before your order is marked
              as paid.
            </p>
          </Card>

          <Card className="space-y-2">
            {cart.lines.map((line) => (
              <div key={line.menuItemId} className="flex justify-between text-sm text-brand-100/70">
                <span>
                  {line.quantity} × {line.name}
                </span>
                <span>{formatPrice(line.unitPrice * line.quantity, line.currency)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-night-600 pt-2 text-sm text-brand-100/70">
              <span>Subtotal</span>
              <span>{formatPrice(cart.subtotal)}</span>
            </div>
            {serviceCharge > 0 && (
              <div className="flex justify-between text-sm text-brand-100/70">
                <span>Service charge ({settings?.service_charge_percent}%)</span>
                <span>{formatPrice(serviceCharge)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-white">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </div>
          </Card>

          <Button type="submit" loading={placing} className="w-full py-4 text-base">
            Place order · {formatPrice(total)}
          </Button>
          <p className="pb-4 text-center text-xs text-brand-200/40">
            No account needed — you can unlock a reward after your order.
          </p>
        </form>
      </main>
    </div>
  )
}
