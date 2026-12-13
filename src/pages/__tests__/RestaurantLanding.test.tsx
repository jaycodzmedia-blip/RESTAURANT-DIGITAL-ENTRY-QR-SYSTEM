import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import RestaurantLanding from '../public/RestaurantLanding'
import { CartProvider } from '../../context/CartContext'
import type { Restaurant } from '../../lib/types'

const insertVisit = vi.fn().mockResolvedValue({ error: null })

vi.mock('../../lib/supabase', () => ({
  publicBaseUrl: () => 'http://localhost:3000',
  supabase: {
    from: vi.fn((table: string) => {
      if (table === 'restaurants') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({ data: mockRestaurant, error: null }),
            }),
          }),
        }
      }
      if (table === 'restaurant_tables') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: () => Promise.resolve({ data: mockTable, error: null }),
                }),
              }),
            }),
          }),
        }
      }
      if (table === 'visit_events') {
        return { insert: insertVisit }
      }
      if (table === 'offers') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                lte: () => ({
                  or: () => ({
                    order: () => ({
                      limit: () => Promise.resolve({ data: [], error: null }),
                    }),
                  }),
                }),
              }),
            }),
          }),
        }
      }
      if (table === 'menu_items') {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                order: () => ({
                  order: () => Promise.resolve({ data: mockMenuItems, error: null }),
                }),
              }),
            }),
          }),
        }
      }
      throw new Error(`unexpected table ${table}`)
    }),
  },
}))

const mockRestaurant: Restaurant = {
  id: 'rest-1',
  owner_id: 'owner-1',
  slug: 'sunset-lounge',
  name: 'Sunset Lounge',
  description: 'Rooftop dining in Wa.',
  logo_url: null,
  cover_url: null,
  address: 'High Street, Wa',
  phone: '+233 20 000 0000',
  email: 'hello@sunsetlounge.test',
  website_url: '',
  opening_hours: {
    mon: { open: '10:00', close: '22:00', closed: false },
    tue: { open: '10:00', close: '22:00', closed: false },
    wed: { open: '10:00', close: '22:00', closed: false },
    thu: { open: '10:00', close: '22:00', closed: false },
    fri: { open: '10:00', close: '23:00', closed: false },
    sat: { open: '10:00', close: '23:00', closed: false },
    sun: { open: '10:00', close: '21:00', closed: false },
  },
  social_links: {},
  branding: {},
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const mockTable = {
  id: 'table-1',
  restaurant_id: 'rest-1',
  label: 'Table 3',
  code: 'T-A1B2C3',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
}

const mockMenuItems = [
  {
    id: 'item-1',
    restaurant_id: 'rest-1',
    category: 'Mains',
    name: 'Grilled Lemon Chicken',
    description: 'Charcoal-grilled chicken breast with lemon herbs.',
    price: 85,
    currency: 'GHS',
    image_url: null,
    ingredients: ['Chicken', 'Lemon'],
    allergens: [],
    dietary_labels: ['Gluten-free'],
    is_available: true,
    is_featured: true,
    sort_order: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'item-2',
    restaurant_id: 'rest-1',
    category: 'Mains',
    name: 'Jollof Rice with Beef',
    description: 'Smoky party jollof rice.',
    price: 75,
    currency: 'GHS',
    image_url: null,
    ingredients: ['Rice', 'Beef'],
    allergens: [],
    dietary_labels: ['Spicy'],
    is_available: false,
    is_featured: false,
    sort_order: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <CartProvider>
        <Routes>
          <Route path="/r/:slug" element={<RestaurantLanding />} />
          <Route path="/r/:slug/t/:code" element={<RestaurantLanding />} />
        </Routes>
      </CartProvider>
    </MemoryRouter>
  )
}

beforeEach(() => {
  insertVisit.mockClear()
  sessionStorage.clear()
})

describe('RestaurantLanding', () => {
  it('renders the scanned restaurant and its details', async () => {
    renderAt('/r/sunset-lounge')
    expect(await screen.findByRole('heading', { name: 'Sunset Lounge' })).toBeInTheDocument()
    expect(screen.getByText('Rooftop dining in Wa.')).toBeInTheDocument()
    expect(screen.getByText(/High Street, Wa/)).toBeInTheDocument()
  })

  it('records an anonymous visit event for the restaurant', async () => {
    renderAt('/r/sunset-lounge')
    await screen.findByRole('heading', { name: 'Sunset Lounge' })
    await waitFor(() => expect(insertVisit).toHaveBeenCalledTimes(1))
    const payload = insertVisit.mock.calls[0][0]
    expect(payload.restaurant_id).toBe('rest-1')
    expect(payload.table_id).toBeNull()
  })

  it('resolves a table QR and records the table with the visit', async () => {
    renderAt('/r/sunset-lounge/t/T-A1B2C3')
    expect(await screen.findByText('Table 3')).toBeInTheDocument()
    await waitFor(() => expect(insertVisit).toHaveBeenCalledTimes(1))
    expect(insertVisit.mock.calls[0][0].table_id).toBe('table-1')
  })

  it('renders the real menu from the database with prices', async () => {
    renderAt('/r/sunset-lounge')
    const chicken = await screen.findAllByText('Grilled Lemon Chicken')
    expect(chicken.length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('GHS 85.00').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText("Chef's picks")).toBeInTheDocument()
    expect(screen.getAllByText('Gluten-free').length).toBeGreaterThanOrEqual(1)
  })

  it('marks sold-out items instead of presenting them as available', async () => {
    renderAt('/r/sunset-lounge')
    await screen.findAllByText('Grilled Lemon Chicken')
    expect(screen.getByText('Sold out')).toBeInTheDocument()
    expect(screen.getByText('Jollof Rice with Beef')).toBeInTheDocument()
  })

  it('shows a not-found state for an unknown slug', async () => {
    // override restaurant lookup for this test
    const { supabase } = await import('../../lib/supabase')
    vi.mocked(supabase.from).mockImplementationOnce((() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
        }),
      }),
    })) as never)
    renderAt('/r/does-not-exist')
    expect(
      await screen.findByText('Restaurant not found')
    ).toBeInTheDocument()
    expect(insertVisit).not.toHaveBeenCalled()
  })
})
