import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  Clock,
  Facebook,
  Gift,
  Instagram,
  MapPin,
  Music2,
  Phone,
  Mail,
  Globe,
  MessageCircle,
  Search,
  ShoppingBag,
  Twitter,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { formatDayHours, todayKey } from '../../lib/format'
import { useCart } from '../../context/CartContext'
import ItemDetailModal from '../../components/ItemDetailModal'
import {
  describeReward,
  DAYS,
  type MenuItem,
  type Offer,
  type Restaurant,
  type RestaurantTable,
  type SocialLinks,
} from '../../lib/types'
import { PageLoader } from '../../components/ui'
import ClaimOfferModal from '../../components/ClaimOfferModal'
import { MenuEmptyState, MenuSection } from '../../components/menu'

type LoadState = 'loading' | 'ready' | 'not_found'

interface LoadResult {
  state: LoadState
  restaurant: Restaurant | null
  table: RestaurantTable | null
}

async function loadRestaurant(slug: string, code: string | undefined): Promise<LoadResult> {
  const { data: restaurantData } = await supabase
    .from('restaurants')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()

  const restaurant = (restaurantData as Restaurant | null) ?? null
  if (!restaurant || !restaurant.is_active) return { state: 'not_found', restaurant: null, table: null }

  let table: RestaurantTable | null = null
  if (code) {
    const { data: tableData } = await supabase
      .from('restaurant_tables')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .eq('code', code)
      .eq('is_active', true)
      .maybeSingle()
    table = (tableData as RestaurantTable | null) ?? null
  }
  return { state: 'ready', restaurant, table }
}

async function loadWelcomeOffer(restaurantId: string): Promise<Offer | null> {
  const { data } = await supabase
    .from('offers')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('is_active', true)
    .lte('starts_at', new Date().toISOString())
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order('created_at', { ascending: false })
    .limit(1)
  return (data as Offer[] | null)?.[0] ?? null
}

async function loadMenu(restaurantId: string): Promise<MenuItem[]> {
  const { data } = await supabase
    .from('menu_items')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('category')
    .order('sort_order')
    .order('name')
  return (data as MenuItem[] | null) ?? []
}

function recordVisit(restaurant: Restaurant, table: RestaurantTable | null) {
  const key = `visit:${restaurant.id}:${table?.id ?? 'venue'}`
  try {
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
  } catch {
    // sessionStorage unavailable; still record the visit
  }
  const params = new URLSearchParams(window.location.search)
  void supabase.from('visit_events').insert({
    restaurant_id: restaurant.id,
    table_id: table?.id ?? null,
    source: params.get('src') ?? 'direct',
    utm_source: params.get('utm_source'),
    utm_medium: params.get('utm_medium'),
    utm_campaign: params.get('utm_campaign'),
    utm_content: params.get('utm_content'),
    referrer: document.referrer || null,
  })
}

function socialIcon(key: keyof SocialLinks) {
  switch (key) {
    case 'instagram':
      return <Instagram size={18} />
    case 'facebook':
      return <Facebook size={18} />
    case 'tiktok':
      return <Music2 size={18} />
    case 'whatsapp':
      return <MessageCircle size={18} />
    case 'x':
      return <Twitter size={18} />
  }
}

const socialLabels: Record<keyof SocialLinks, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  whatsapp: 'WhatsApp',
  x: 'X (Twitter)',
}

export default function RestaurantLanding() {
  const { slug, code } = useParams<{ slug: string; code: string }>()
  const [result, setResult] = useState<LoadResult>({ state: 'loading', restaurant: null, table: null })
  const [welcomeOffer, setWelcomeOffer] = useState<Offer | null>(null)
  const [menu, setMenu] = useState<MenuItem[] | null>(null)
  const [claimOpen, setClaimOpen] = useState(false)
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null)
  const cart = useCart()

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    loadRestaurant(slug, code).then(async (res) => {
      if (cancelled) return
      setResult(res)
      if (res.state === 'ready' && res.restaurant) {
        recordVisit(res.restaurant, res.table)
        if (res.table) sessionStorage.setItem('orderTableId', res.table.id)
        else sessionStorage.removeItem('orderTableId')
        const [offer, menuItems] = await Promise.all([
          loadWelcomeOffer(res.restaurant.id),
          loadMenu(res.restaurant.id),
        ])
        if (!cancelled) {
          setWelcomeOffer(offer)
          setMenu(menuItems)
        }
      }
    })
    return () => {
      cancelled = true
    }
  }, [slug, code])

  const categories = useMemo(() => {
    if (!menu) return []
    return [...new Set(menu.map((item) => item.category))]
  }, [menu])

  const featured = useMemo(
    () => menu?.filter((item) => item.is_featured && item.is_available) ?? [],
    [menu]
  )

  const searchFiltered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return null
    return (menu ?? []).filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.ingredients.some((ing) => ing.toLowerCase().includes(q))
    )
  }, [menu, search])

  const itemsByCategory = useMemo(() => {
    const grouped = new Map<string, MenuItem[]>()
    for (const item of menu ?? []) {
      const list = grouped.get(item.category) ?? []
      list.push(item)
      grouped.set(item.category, list)
    }
    return grouped
  }, [menu])

  if (result.state === 'loading') return <PageLoader />

  if (result.state === 'not_found') {
    return (
      <div className="glow-bg flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <h1 className="text-2xl font-bold text-white">Restaurant not found</h1>
        <p className="mt-2 text-sm text-brand-200/50">
          This QR code does not belong to an active restaurant. Please contact the venue directly.
        </p>
      </div>
    )
  }

  const restaurant = result.restaurant!
  const hours = restaurant.opening_hours
  const today = hours?.[todayKey()]
  const isOpen = today ? !today.closed : false
  const scrollToCategory = (category: string) => {
    setActiveCategory(category)
    document.getElementById(`cat-${category}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="glow-bg min-h-screen pb-28">
      {claimOpen && welcomeOffer && restaurant && (
        <ClaimOfferModal restaurant={restaurant} offer={welcomeOffer} onClose={() => setClaimOpen(false)} />
      )}
      {selectedItem && (
        <ItemDetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />
      )}

      {cart.itemCount > 0 && (
        <Link
          to={`/r/${restaurant.slug}/cart`}
          className="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2.5rem)] max-w-md -translate-x-1/2 items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-500 py-4 text-sm font-bold text-white shadow-glow"
        >
          <ShoppingBag size={18} />
          View cart · {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}
        </Link>
      )}

      <div className="relative h-56 w-full overflow-hidden">
        {restaurant.cover_url ? (
          <img src={restaurant.cover_url} alt={restaurant.name} className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-brand-800 via-night-700 to-night-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-night-950 via-night-950/40 to-transparent" />
        {restaurant.logo_url && (
          <img
            src={restaurant.logo_url}
            alt={`${restaurant.name} logo`}
            className="absolute bottom-4 left-5 h-16 w-16 rounded-2xl border border-white/10 object-cover shadow-card"
          />
        )}
      </div>

      <main className="mx-auto -mt-2 max-w-lg px-5">
        <div className="animate-fade-up">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-white">{restaurant.name}</h1>
            <span
              className={`ml-auto rounded-full px-2.5 py-1 text-xs font-semibold ${
                isOpen ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
              }`}
            >
              {isOpen ? 'Open now' : 'Closed'}
            </span>
          </div>
          {result.table && (
            <p className="mt-1 text-sm font-semibold text-brand-300">{result.table.label}</p>
          )}
          {restaurant.description && (
            <p className="mt-3 text-sm leading-relaxed text-brand-100/70">{restaurant.description}</p>
          )}

          {welcomeOffer && (
            <div className="mt-6 overflow-hidden rounded-2xl border border-brand-500/40 bg-gradient-to-br from-brand-900/60 via-night-800 to-night-800 shadow-glow">
              <div className="p-5">
                <p className="text-xs font-bold uppercase tracking-widest text-brand-300">
                  A gift before your order
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-white">
                  {welcomeOffer.reward_label || welcomeOffer.title}
                </h2>
                <p className="mt-1 text-sm text-brand-100/60">
                  {describeReward(welcomeOffer)} — claim it before you order.
                </p>
                <button
                  onClick={() => setClaimOpen(true)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-brand-400 py-3 text-sm font-bold text-white transition hover:from-brand-400 hover:to-brand-300"
                >
                  <Gift size={16} /> Claim reward
                </button>
              </div>
            </div>
          )}

          <section className="mt-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white">Our menu</h2>
              {categories.length > 0 && (
                <span className="text-xs text-brand-200/40">
                  {menu?.filter((i) => i.is_available).length ?? 0} items available
                </span>
              )}
            </div>

            {categories.length > 0 && (
              <div className="relative mb-4">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-200/40" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dishes, ingredients…"
                  aria-label="Search the menu"
                  className="w-full rounded-full border border-night-600 bg-night-800/80 py-3 pl-11 pr-4 text-sm text-white placeholder:text-brand-200/30 outline-none focus:border-brand-500"
                />
              </div>
            )}

            {searchFiltered !== null ? (
              <div className="space-y-4">
                {searchFiltered.length === 0 ? (
                  <p className="rounded-2xl border border-night-600 bg-night-800/60 p-6 text-center text-sm text-brand-200/50">
                    Nothing matches "{search}". Try another dish or ingredient.
                  </p>
                ) : (
                  <MenuSection id="cat-search" title={`Results for "${search}"`} items={searchFiltered} onOpen={setSelectedItem} />
                )}
              </div>
            ) : (
              <>
                {categories.length > 1 && (
                  <nav className="sticky top-2 z-20 -mx-5 mb-5 overflow-x-auto px-5 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <div className="flex w-max gap-2 rounded-full border border-night-600 bg-night-900/90 p-1.5 backdrop-blur">
                      {categories.map((category) => (
                        <button
                          key={category}
                          onClick={() => scrollToCategory(category)}
                          className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            activeCategory === category
                              ? 'bg-brand-600 text-white shadow-glow'
                              : 'text-brand-100/60 hover:bg-night-700 hover:text-brand-100'
                          }`}
                        >
                          {category}
                        </button>
                      ))}
                    </div>
                  </nav>
                )}

                {featured.length > 0 && (
                  <MenuSection id="cat-featured" title="Chef's picks" items={featured} onOpen={setSelectedItem} />
                )}

                {menu === null ? null : categories.length === 0 ? (
                  <MenuEmptyState />
                ) : (
                  <div className="space-y-8">
                    {categories.map((category) => (
                      <div key={category} id={`cat-${category}`} className="scroll-mt-20">
                        <MenuSection
                          id={`items-${category}`}
                          title={category}
                          items={itemsByCategory.get(category) ?? []}
                          onOpen={setSelectedItem}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>

          <section className="mt-10 space-y-3 rounded-2xl border border-night-600 bg-night-800/60 p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-brand-200/70">
              <Clock size={15} /> Opening hours
            </h2>
            <ul className="space-y-1.5 text-sm">
              {DAYS.map(({ key, label }) => {
                const isToday = key === todayKey()
                return (
                  <li
                    key={key}
                    className={`flex justify-between ${isToday ? 'font-semibold text-brand-200' : 'text-brand-100/60'}`}
                  >
                    <span>{label}</span>
                    <span>{formatDayHours(hours?.[key])}</span>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="mt-4 space-y-3 rounded-2xl border border-night-600 bg-night-800/60 p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/70">Contact</h2>
            {restaurant.address && (
              <a
                href={`https://maps.google.com/?q=${encodeURIComponent(restaurant.address)}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 text-sm text-brand-100/70 hover:text-brand-200"
              >
                <MapPin size={16} className="shrink-0 text-brand-400" /> {restaurant.address}
              </a>
            )}
            {restaurant.phone && (
              <a href={`tel:${restaurant.phone}`} className="flex items-center gap-3 text-sm text-brand-100/70 hover:text-brand-200">
                <Phone size={16} className="shrink-0 text-brand-400" /> {restaurant.phone}
              </a>
            )}
            {restaurant.email && (
              <a href={`mailto:${restaurant.email}`} className="flex items-center gap-3 text-sm text-brand-100/70 hover:text-brand-200">
                <Mail size={16} className="shrink-0 text-brand-400" /> {restaurant.email}
              </a>
            )}
            {restaurant.website_url && (
              <a
                href={restaurant.website_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 text-sm text-brand-100/70 hover:text-brand-200"
              >
                <Globe size={16} className="shrink-0 text-brand-400" /> {restaurant.website_url}
              </a>
            )}
          </section>

          {Object.entries(restaurant.social_links ?? {}).filter(([, url]) => Boolean(url)).length > 0 && (
            <section className="mt-4 rounded-2xl border border-night-600 bg-night-800/60 p-5">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-brand-200/70">Follow us</h2>
              <div className="flex flex-wrap gap-2">
                {(Object.entries(restaurant.social_links) as Array<[keyof SocialLinks, string]>)
                  .filter(([, url]) => Boolean(url))
                  .map(([key, url]) => (
                    <a
                      key={key}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 rounded-full border border-night-600 bg-night-700 px-4 py-2 text-xs font-semibold text-brand-100 hover:border-brand-500/50 hover:text-brand-200"
                    >
                      {socialIcon(key)} {socialLabels[key]}
                    </a>
                  ))}
              </div>
            </section>
          )}

          <p className="mt-8 text-center text-xs text-brand-200/30">
            Powered by Restaurant Intelligence Platform
          </p>
        </div>
      </main>
    </div>
  )
}
