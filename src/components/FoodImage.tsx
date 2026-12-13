import { useState } from 'react'
import { UtensilsCrossed } from 'lucide-react'

export function FoodImagePlaceholder({ label }: { label: string }) {
  return (
    <div
      role="img"
      aria-label={`${label} — photo coming soon`}
      className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-night-700 via-night-800 to-brand-900/40"
    >
      <UtensilsCrossed className="text-brand-300/40" size={28} />
      <span className="px-2 text-center text-[10px] font-semibold uppercase tracking-widest text-brand-200/30">
        Photo coming soon
      </span>
    </div>
  )
}

export function FoodImage({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <FoodImagePlaceholder label={alt} />
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  )
}
