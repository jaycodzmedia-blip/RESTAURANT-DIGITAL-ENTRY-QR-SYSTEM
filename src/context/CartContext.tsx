import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { MenuItem } from '../lib/types'

export interface CartLine {
  menuItemId: string
  name: string
  unitPrice: number
  currency: string
  quantity: number
  specialInstructions: string
  imageUrl: string | null
}

interface CartState {
  lines: CartLine[]
  itemCount: number
  subtotal: number
  addLine: (line: Omit<CartLine, 'quantity'>, quantity: number) => void
  updateQuantity: (menuItemId: string, quantity: number) => void
  removeLine: (menuItemId: string) => void
  clear: () => void
  hasItem: (menuItemId: string) => boolean
}

const CartContext = createContext<CartState | undefined>(undefined)

const STORAGE_KEY = 'cart'

function loadCart(): CartLine[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as CartLine[]) : []
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(loadCart)

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
    } catch {
      // storage unavailable
    }
  }, [lines])

  const value = useMemo<CartState>(() => {
    const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0)
    return {
      lines,
      itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      subtotal,
      addLine: (line, quantity) =>
        setLines((prev) => {
          const existing = prev.find((l) => l.menuItemId === line.menuItemId)
          if (existing) {
            return prev.map((l) =>
              l.menuItemId === line.menuItemId
                ? { ...l, quantity: Math.min(50, l.quantity + quantity), specialInstructions: line.specialInstructions || l.specialInstructions }
                : l
            )
          }
          return [...prev, { ...line, quantity: Math.min(50, quantity) }]
        }),
      updateQuantity: (menuItemId, quantity) =>
        setLines((prev) =>
          quantity <= 0
            ? prev.filter((l) => l.menuItemId !== menuItemId)
            : prev.map((l) => (l.menuItemId === menuItemId ? { ...l, quantity: Math.min(50, quantity) } : l))
        ),
      removeLine: (menuItemId) => setLines((prev) => prev.filter((l) => l.menuItemId !== menuItemId)),
      clear: () => setLines([]),
      hasItem: (menuItemId) => lines.some((l) => l.menuItemId === menuItemId),
    }
  }, [lines])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartState {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}

export function cartMenuItemToLine(item: MenuItem): Omit<CartLine, 'quantity'> {
  return {
    menuItemId: item.id,
    name: item.name,
    unitPrice: Number(item.price),
    currency: item.currency,
    imageUrl: item.image_url,
    specialInstructions: '',
  }
}
