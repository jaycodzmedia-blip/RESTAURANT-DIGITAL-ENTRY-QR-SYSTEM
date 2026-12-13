import { Leaf, Flame, WheatOff, BadgeCheck } from 'lucide-react'
import { FoodImage, FoodImagePlaceholder } from './FoodImage'
import { formatPrice, type MenuItem } from '../lib/types'

const dietaryIcons: Record<string, { icon: typeof Leaf; className: string }> = {
  Vegetarian: { icon: Leaf, className: 'text-emerald-300 bg-emerald-500/15' },
  Vegan: { icon: Leaf, className: 'text-emerald-300 bg-emerald-500/15' },
  'Gluten-free': { icon: WheatOff, className: 'text-amber-300 bg-amber-500/15' },
  Spicy: { icon: Flame, className: 'text-red-300 bg-red-500/15' },
  Halal: { icon: BadgeCheck, className: 'text-sky-300 bg-sky-500/15' },
}

export function FoodCard({ item, onOpen }: { item: MenuItem; onOpen?: (item: MenuItem) => void }) {
  const body = (
    <article
      className={`group overflow-hidden rounded-2xl border border-night-600 bg-night-800/70 shadow-card transition hover:border-brand-500/40 ${
        item.is_available ? '' : 'opacity-70'
      } ${onOpen ? 'cursor-pointer' : ''}`}
    >
      <div className="relative h-36 w-full overflow-hidden">
        <FoodImage src={item.image_url} alt={item.name} />
        {item.is_featured && item.is_available && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-brand-600/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-glow">
            Chef's pick
          </span>
        )}
        {!item.is_available && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-[2px]">
            <span className="rounded-full border border-red-400/40 bg-red-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-red-200">
              Sold out
            </span>
          </div>
        )}
        <span className="absolute bottom-2.5 right-2.5 rounded-full bg-night-950/85 px-3 py-1 text-sm font-extrabold text-brand-200 backdrop-blur">
          {formatPrice(item.price, item.currency)}
        </span>
      </div>
      <div className="space-y-2 p-4">
        <h3 className="font-bold leading-tight text-white">{item.name}</h3>
        {item.description && (
          <p className="line-clamp-2 text-xs leading-relaxed text-brand-100/60">{item.description}</p>
        )}
        {(item.dietary_labels.length > 0 || item.allergens.length > 0) && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {item.dietary_labels.map((label) => {
              const cfg = dietaryIcons[label]
              const Icon = cfg?.icon ?? Leaf
              return (
                <span
                  key={label}
                  className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${cfg?.className ?? 'bg-night-700 text-brand-200'}`}
                >
                  <Icon size={10} /> {label}
                </span>
              )
            })}
            {item.allergens.length > 0 && (
              <span className="rounded-full bg-night-700 px-2 py-0.5 text-[10px] font-semibold text-brand-200/70">
                Contains: {item.allergens.join(', ')}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  )
  if (!onOpen) return body
  return (
    <button type="button" onClick={() => onOpen(item)} className="w-full text-left">
      {body}
    </button>
  )
}

export function MenuSection({
  id,
  title,
  items,
  onOpen,
}: {
  id: string
  title: string
  items: MenuItem[]
  onOpen?: (item: MenuItem) => void
}) {
  if (items.length === 0) return null
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-white">
        {title}
        <span className="rounded-full bg-night-700 px-2 py-0.5 text-xs font-bold text-brand-200">
          {items.length}
        </span>
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <FoodCard key={item.id} item={item} onOpen={onOpen} />
        ))}
      </div>
    </section>
  )
}

export function MenuEmptyState() {
  return (
    <div className="rounded-2xl border border-night-600 bg-night-800/60 p-8 text-center">
      <FoodImagePlaceholder label="Menu" />
      <p className="mt-3 text-sm text-brand-200/50">
        The menu is being prepared. Please check back soon.
      </p>
    </div>
  )
}
