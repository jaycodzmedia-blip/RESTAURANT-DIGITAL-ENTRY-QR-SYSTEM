export interface MenuItem {
  id: string
  restaurant_id: string
  category: string
  name: string
  description: string
  price: number
  currency: string
  image_url: string | null
  ingredients: string[]
  allergens: string[]
  dietary_labels: string[]
  is_available: boolean
  is_featured: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export const MENU_CATEGORIES = [
  'Appetizers',
  'Mains',
  'Pizza',
  'Pasta',
  'Desserts',
  'Drinks',
  'Specials',
] as const

export const COMMON_ALLERGENS = [
  'Gluten',
  'Dairy',
  'Eggs',
  'Peanuts',
  'Tree nuts',
  'Soy',
  'Fish',
  'Shellfish',
  'Sesame',
] as const

export const DIETARY_LABELS = [
  'Vegetarian',
  'Vegan',
  'Gluten-free',
  'Spicy',
  'Halal',
] as const

export function formatPrice(price: number | string, currency = 'GHS'): string {
  const value = typeof price === 'string' ? Number(price) : price
  return `${currency} ${value.toFixed(2)}`
}

export type UserRole = 'super_admin' | 'restaurant_owner' | 'staff'

export type RewardType = 'free_appetizer' | 'percent_discount' | 'fixed_discount' | 'custom'

export interface Offer {
  id: string
  restaurant_id: string
  title: string
  description: string
  reward_type: RewardType
  reward_value: number
  reward_label: string
  validity_days: number
  max_redemptions: number | null
  redemption_count: number
  is_active: boolean
  starts_at: string
  expires_at: string | null
  created_at: string
}

export interface Customer {
  id: string
  restaurant_id: string
  full_name: string
  phone: string
  email: string | null
  birthday: string
  auth_user_id: string | null
  loyalty_points: number
  referral_code: string | null
  marketing_consent: boolean
  marketing_consent_at: string | null
  terms_accepted_at: string
  created_at: string
  updated_at: string
}

export interface OrderItem {
  id: string
  order_id: string
  menu_item_id: string | null
  name: string
  unit_price: number
  quantity: number
  customizations: string[]
  special_instructions: string | null
  line_total: number
}

export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed' | 'cancelled'
export type PaymentMethod = 'cash' | 'momo' | 'card'
export type PaymentStatus = 'pending' | 'paid' | 'failed'

export interface Order {
  id: string
  restaurant_id: string
  order_number: string
  customer_id: string | null
  table_id: string | null
  customer_name: string
  customer_phone: string
  status: OrderStatus
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  subtotal: number
  service_charge: number
  total: number
  notes: string | null
  estimated_ready_at: string | null
  created_at: string
  updated_at: string
  order_items?: OrderItem[]
}

export interface RewardClaimInfo {
  status: 'pending' | 'claimed' | 'expired'
  reward_points: number
  expires_at: string
  restaurant_name: string
  restaurant_slug: string
  order_number: string
  order_total: number
}

export interface PlaceOrderResult {
  order_number: string
  total: number
  points_earned: number
  reward_token: string | null
  estimated_ready_at: string
}

export interface RestaurantSettings {
  restaurant_id: string
  points_per_currency: number
  signup_bonus_points: number
  service_charge_percent: number
  prep_time_minutes: number
  updated_at: string
}

export interface LoyaltyTransaction {
  id: string
  customer_id: string
  order_id: string | null
  points_delta: number
  reason: string
  created_at: string
}

export const orderStatusLabels: Record<OrderStatus, string> = {
  pending: 'Placed',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export interface CustomerReward {
  id: string
  customer_id: string
  offer_id: string
  code: string
  status: 'active' | 'redeemed' | 'expired'
  claimed_at: string
  expires_at: string
  redeemed_at: string | null
  redeemed_by: string | null
}

export interface ClaimResult {
  already_claimed: boolean
  reward_code: string
  reward_title: string
  expires_at: string
}

export const rewardTypeLabels: Record<RewardType, string> = {
  free_appetizer: 'Free appetizer',
  percent_discount: 'Percentage discount',
  fixed_discount: 'Fixed discount',
  custom: 'Custom reward',
}

export function describeReward(offer: Pick<Offer, 'reward_type' | 'reward_value' | 'reward_label'>): string {
  if (offer.reward_label) return offer.reward_label
  switch (offer.reward_type) {
    case 'free_appetizer':
      return 'Free appetizer'
    case 'percent_discount':
      return `${offer.reward_value}% off`
    case 'fixed_discount':
      return `GHS ${offer.reward_value} off`
    default:
      return 'Special reward'
  }
}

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
