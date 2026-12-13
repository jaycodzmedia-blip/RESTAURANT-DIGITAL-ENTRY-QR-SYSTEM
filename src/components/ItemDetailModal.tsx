import { useState } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import { FoodImage } from './FoodImage'
import { useCart, cartMenuItemToLine } from '../context/CartContext'
import { formatPrice, type MenuItem } from '../lib/types'
import { Button } from './ui'

interface ItemDetailModalProps {
  item: MenuItem
  onClose: () => void
}

export default function ItemDetailModal({ item, onClose }: ItemDetailModalProps) {
  const cart = useCart()
  const [quantity, setQuantity] = useState(1)
  const [instructions, setInstructions] = useState('')
  const [added, setAdded] = useState(false)

  const handleAdd = () => {
    const line = cartMenuItemToLine(item)
    cart.addLine({ ...line, specialInstructions: instructions.trim() }, quantity)
    setAdded(true)
    setTimeout(onClose, 700)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-night-600 bg-night-900 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-52 w-full">
          <FoodImage src={item.image_url} alt={item.name} />
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 rounded-full bg-black/60 p-2 text-white backdrop-blur"
          >
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xl font-extrabold text-white">{item.name}</h2>
            <p className="whitespace-nowrap text-lg font-extrabold text-brand-300">
              {formatPrice(item.price, item.currency)}
            </p>
          </div>
          {item.description && <p className="text-sm text-brand-100/70">{item.description}</p>}
          {item.ingredients.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-brand-200/50">Ingredients</p>
              <p className="mt-1 text-sm text-brand-100/70">{item.ingredients.join(', ')}</p>
            </div>
          )}
          {item.allergens.length > 0 && (
            <p className="rounded-xl bg-night-800 px-3 py-2 text-xs text-brand-200/70">
              <span className="font-semibold">Allergens:</span> {item.allergens.join(', ')}
            </p>
          )}
          <div>
            <label htmlFor="item-instructions" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-brand-200/50">
              Special instructions
            </label>
            <textarea
              id="item-instructions"
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. extra spicy, no onions"
              className="w-full rounded-xl border border-night-600 bg-night-800 px-3.5 py-2.5 text-sm text-white placeholder:text-brand-200/30 outline-none focus:border-brand-500"
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 rounded-full border border-night-600 bg-night-800 px-2 py-1">
              <button
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="rounded-full p-1.5 text-brand-200 hover:bg-night-700"
              >
                <Minus size={16} />
              </button>
              <span className="w-6 text-center font-bold text-white">{quantity}</span>
              <button
                onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                aria-label="Increase quantity"
                className="rounded-full p-1.5 text-brand-200 hover:bg-night-700"
              >
                <Plus size={16} />
              </button>
            </div>
            <Button onClick={handleAdd} loading={added}>
              {added ? 'Added ✓' : `Add · ${formatPrice(Number(item.price) * quantity, item.currency)}`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
