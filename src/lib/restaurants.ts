import { supabase } from './supabase'
import type { Restaurant, RestaurantSettings } from './types'

export async function loadRestaurantBySlug(
  slug: string
): Promise<{ restaurant: Restaurant | null; settings: RestaurantSettings | null }> {
  const { data: restaurantData } = await supabase
    .from('restaurants')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  const restaurant = (restaurantData as Restaurant | null) ?? null
  if (!restaurant) return { restaurant: null, settings: null }

  const { data: settingsData } = await supabase
    .from('restaurant_settings')
    .select('*')
    .eq('restaurant_id', restaurant.id)
    .maybeSingle()
  return { restaurant, settings: (settingsData as RestaurantSettings | null) ?? null }
}
