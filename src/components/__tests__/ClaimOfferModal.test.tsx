import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ClaimOfferModal from '../ClaimOfferModal'
import type { Offer, Restaurant } from '../../lib/types'

const rpc = vi.fn()

vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
  },
}))

const restaurant: Restaurant = {
  id: 'rest-1',
  owner_id: 'owner-1',
  slug: 'sunset-lounge',
  name: 'Sunset Lounge',
  description: '',
  logo_url: null,
  cover_url: null,
  address: '',
  phone: '',
  email: '',
  website_url: '',
  opening_hours: {
    mon: { open: '09:00', close: '22:00', closed: false },
    tue: { open: '09:00', close: '22:00', closed: false },
    wed: { open: '09:00', close: '22:00', closed: false },
    thu: { open: '09:00', close: '22:00', closed: false },
    fri: { open: '09:00', close: '23:00', closed: false },
    sat: { open: '09:00', close: '23:00', closed: false },
    sun: { open: '09:00', close: '21:00', closed: false },
  },
  social_links: {},
  branding: {},
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const offer: Offer = {
  id: 'offer-1',
  restaurant_id: 'rest-1',
  title: 'Welcome gift',
  description: 'A little something before your first order.',
  reward_type: 'free_appetizer',
  reward_value: 0,
  reward_label: 'FREE APPETIZER',
  validity_days: 30,
  max_redemptions: null,
  redemption_count: 0,
  is_active: true,
  starts_at: '2026-01-01T00:00:00Z',
  expires_at: null,
  created_at: '2026-01-01T00:00:00Z',
}

function renderModal() {
  return render(<ClaimOfferModal restaurant={restaurant} offer={offer} onClose={() => {}} />)
}

async function openForm() {
  renderModal()
  await userEvent.click(await screen.findByRole('button', { name: 'Claim reward' }))
}

async function fillValidForm(email = 'ama@example.com', acceptTerms = true) {
  await userEvent.type(screen.getByLabelText('Full name'), 'Ama Mensah')
  await userEvent.type(screen.getByLabelText('Phone number'), '0244123456')
  await userEvent.type(screen.getByLabelText('Email address'), email)
  fireEvent.change(screen.getByLabelText('Birthday'), { target: { value: '1995-04-12' } })
  if (acceptTerms) {
    await userEvent.click(screen.getByRole('checkbox', { name: /i agree/i }))
  }
}

function submitForm() {
  fireEvent.submit(document.querySelector('form')!)
}

beforeEach(() => {
  rpc.mockReset()
})

describe('ClaimOfferModal', () => {
  it('shows the offer details first', async () => {
    renderModal()
    expect(await screen.findByText('FREE APPETIZER')).toBeInTheDocument()
    expect(screen.getByText(/A little something/i)).toBeInTheDocument()
  })

  it('blocks submission until terms are accepted', async () => {
    await openForm()
    await fillValidForm('ama@example.com', false)
    submitForm()
    expect(await screen.findByText(/accept the terms/i)).toBeInTheDocument()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('rejects an invalid email without calling the backend', async () => {
    await openForm()
    await fillValidForm('broken-email')
    submitForm()
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('claims the reward and shows the code on success', async () => {
    rpc.mockResolvedValue({
      data: {
        already_claimed: false,
        reward_code: 'R-AB12CD34',
        reward_title: 'FREE APPETIZER',
        expires_at: '2026-02-01T00:00:00Z',
      },
      error: null,
    })
    await openForm()
    await fillValidForm()
    submitForm()
    await waitFor(() => expect(screen.getByText('Reward claimed!')).toBeInTheDocument())
    expect(screen.getByText('R-AB12CD34')).toBeInTheDocument()
    expect(rpc).toHaveBeenCalledWith(
      'claim_welcome_offer',
      expect.objectContaining({
        p_restaurant_id: 'rest-1',
        p_offer_id: 'offer-1',
        p_full_name: 'Ama Mensah',
        p_marketing_consent: false,
      })
    )
  })

  it('records marketing consent when opted in', async () => {
    rpc.mockResolvedValue({
      data: {
        already_claimed: false,
        reward_code: 'R-ZZ99YY88',
        reward_title: 'FREE APPETIZER',
        expires_at: '2026-02-01T00:00:00Z',
      },
      error: null,
    })
    await openForm()
    await fillValidForm()
    await userEvent.click(screen.getByRole('checkbox', { name: /send me offers/i }))
    submitForm()
    await waitFor(() => expect(screen.getByText('Reward claimed!')).toBeInTheDocument())
    expect(rpc).toHaveBeenCalledWith(
      'claim_welcome_offer',
      expect.objectContaining({ p_marketing_consent: true })
    )
  })

  it('surfaces backend errors verbatim', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'This offer is no longer available.' } })
    await openForm()
    await fillValidForm()
    submitForm()
    expect(await screen.findByText('This offer is no longer available.')).toBeInTheDocument()
  })
})
