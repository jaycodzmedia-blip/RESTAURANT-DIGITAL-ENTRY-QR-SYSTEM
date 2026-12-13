export type UserRole = 'super_admin' | 'restaurant_owner' | 'staff'

export interface Profile {
  id: string
  full_name: string
  role: UserRole
  restaurant_id: string | null
  created_at: string
}

export interface DayHours {
  open: string
  close: string
  closed: boolean
}

export type OpeningHours = Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', DayHours>

export interface SocialLinks {
  instagram?: string
  facebook?: string
  tiktok?: string
  whatsapp?: string
  x?: string
}

export interface Branding {
  accent_color?: string
}

export interface Restaurant {
  id: string
  owner_id: string
  slug: string
  name: string
  description: string
  logo_url: string | null
  cover_url: string | null
  address: string
  phone: string
  email: string
  website_url: string
  opening_hours: OpeningHours
  social_links: SocialLinks
  branding: Branding
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface RestaurantTable {
  id: string
  restaurant_id: string
  label: string
  code: string
  is_active: boolean
  created_at: string
}

export interface VisitEvent {
  id: string
  restaurant_id: string
  table_id: string | null
  source: string
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  utm_content: string | null
  referrer: string | null
  visited_at: string
}

export const DAYS: Array<{ key: keyof OpeningHours; label: string }> = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
]

export const defaultOpeningHours = (): OpeningHours => ({
  mon: { open: '09:00', close: '22:00', closed: false },
  tue: { open: '09:00', close: '22:00', closed: false },
  wed: { open: '09:00', close: '22:00', closed: false },
  thu: { open: '09:00', close: '22:00', closed: false },
  fri: { open: '09:00', close: '23:00', closed: false },
  sat: { open: '09:00', close: '23:00', closed: false },
  sun: { open: '09:00', close: '21:00', closed: false },
})
