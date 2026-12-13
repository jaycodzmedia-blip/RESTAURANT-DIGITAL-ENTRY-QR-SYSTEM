import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { CartProvider, useCart } from '../CartContext'

function Probe() {
  const cart = useCart()
  return (
    <div>
      <span data-testid="count">{cart.itemCount}</span>
      <span data-testid="subtotal">{cart.subtotal}</span>
      <button onClick={() => cart.addLine({ menuItemId: 'i1', name: 'Jollof', unitPrice: 75, currency: 'GHS', imageUrl: null, specialInstructions: '' }, 2)}>
        add
      </button>
      <button onClick={() => cart.updateQuantity('i1', 1)}>reduce</button>
      <button onClick={() => cart.removeLine('i1')}>remove</button>
      <button onClick={() => cart.clear()}>clear</button>
    </div>
  )
}

describe('CartContext', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('adds lines and computes totals', () => {
    render(<CartProvider><Probe /></CartProvider>)
    act(() => { screen.getByText('add').click() })
    expect(screen.getByTestId('count').textContent).toBe('2')
    expect(screen.getByTestId('subtotal').textContent).toBe('150')
  })

  it('merges duplicate items and updates quantities', () => {
    render(<CartProvider><Probe /></CartProvider>)
    act(() => { screen.getByText('add').click() })
    act(() => { screen.getByText('add').click() })
    expect(screen.getByTestId('count').textContent).toBe('4')
    act(() => { screen.getByText('reduce').click() })
    expect(screen.getByTestId('count').textContent).toBe('1')
    expect(screen.getByTestId('subtotal').textContent).toBe('75')
  })

  it('removes lines and clears the cart', () => {
    render(<CartProvider><Probe /></CartProvider>)
    act(() => { screen.getByText('add').click() })
    act(() => { screen.getByText('remove').click() })
    expect(screen.getByTestId('count').textContent).toBe('0')
    act(() => { screen.getByText('add').click() })
    act(() => { screen.getByText('clear').click() })
    expect(screen.getByTestId('subtotal').textContent).toBe('0')
  })
})
