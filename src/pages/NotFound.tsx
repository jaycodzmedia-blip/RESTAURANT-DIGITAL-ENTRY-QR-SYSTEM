import { Link } from 'react-router-dom'
import { UtensilsCrossed } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="glow-bg flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-night-800 border border-night-600">
        <UtensilsCrossed className="text-brand-400" size={26} />
      </div>
      <h1 className="text-3xl font-bold text-white">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-brand-200/50">
        The page you are looking for does not exist, or the restaurant link is invalid.
      </p>
      <Link to="/" className="mt-6 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">
        Go home
      </Link>
    </div>
  )
}
