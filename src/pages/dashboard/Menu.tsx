import { useEffect, useState, type FormEvent } from 'react'
import { ImagePlus, Plus, Sparkles, Trash2, Pencil } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { FoodImage } from '../../components/FoodImage'
import { formatPrice, MENU_CATEGORIES, COMMON_ALLERGENS, DIETARY_LABELS, type MenuItem } from '../../lib/types'
import { Alert, Button, Card, Field, Input, Select, Textarea } from '../../components/ui'

interface ItemFormState {
  name: string
  category: string
  description: string
  price: string
  image_url: string
  ingredients: string
  allergens: string[]
  dietary_labels: string[]
  is_available: boolean
  is_featured: boolean
}

const emptyForm: ItemFormState = {
  name: '',
  category: 'Mains',
  description: '',
  price: '',
  image_url: '',
  ingredients: '',
  allergens: [],
  dietary_labels: [],
  is_available: true,
  is_featured: false,
}

const sampleItems = [
  {
    category: 'Appetizers',
    name: 'Crispy Spring Rolls',
    description: 'Vegetable spring rolls with sweet chili dip.',
    price: 25,
    image_url: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&q=80',
    ingredients: ['Cabbage', 'Carrot', 'Pastry', 'Sweet chili'],
    allergens: ['Gluten', 'Soy'],
    dietary_labels: ['Vegetarian'],
    is_featured: false,
  },
  {
    category: 'Appetizers',
    name: 'Grilled Chicken Wings',
    description: 'Six wings glazed in smoky barbecue sauce.',
    price: 45,
    image_url: 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=600&q=80',
    ingredients: ['Chicken', 'Barbecue glaze', 'Spices'],
    allergens: [],
    dietary_labels: ['Spicy'],
    is_featured: false,
  },
  {
    category: 'Mains',
    name: 'Grilled Lemon Chicken',
    description: 'Charcoal-grilled chicken breast with lemon herbs, served with rice.',
    price: 85,
    image_url: 'https://images.unsplash.com/photo-1598103442097-8b74394b95c6?w=600&q=80',
    ingredients: ['Chicken', 'Lemon', 'Herbs', 'Rice'],
    allergens: [],
    dietary_labels: ['Gluten-free'],
    is_featured: true,
  },
  {
    category: 'Mains',
    name: 'Jollof Rice with Beef',
    description: 'Smoky party jollof rice with tender beef strips.',
    price: 75,
    image_url: 'https://images.unsplash.com/photo-1607922749097-353d17b2b54f?w=600&q=80',
    ingredients: ['Rice', 'Tomato', 'Beef', 'Peppers'],
    allergens: [],
    dietary_labels: ['Spicy'],
    is_featured: true,
  },
  {
    category: 'Pizza',
    name: 'Margherita Pizza',
    description: 'Classic tomato, mozzarella and fresh basil on stone-baked crust.',
    price: 95,
    image_url: 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=600&q=80',
    ingredients: ['Tomato', 'Mozzarella', 'Basil', 'Wheat crust'],
    allergens: ['Gluten', 'Dairy'],
    dietary_labels: ['Vegetarian'],
    is_featured: false,
  },
  {
    category: 'Pasta',
    name: 'Creamy Chicken Pasta',
    description: 'Penne in a creamy garlic sauce with grilled chicken.',
    price: 90,
    image_url: 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=600&q=80',
    ingredients: ['Penne', 'Cream', 'Chicken', 'Garlic'],
    allergens: ['Gluten', 'Dairy'],
    dietary_labels: [],
    is_featured: false,
  },
  {
    category: 'Desserts',
    name: 'Chocolate Lava Cake',
    description: 'Warm chocolate cake with a molten center and vanilla ice cream.',
    price: 40,
    image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&q=80',
    ingredients: ['Chocolate', 'Eggs', 'Flour', 'Butter', 'Ice cream'],
    allergens: ['Gluten', 'Dairy', 'Eggs'],
    dietary_labels: ['Vegetarian'],
    is_featured: false,
  },
  {
    category: 'Drinks',
    name: 'Fresh Mango Juice',
    description: 'Chilled blended mango with a hint of lime.',
    price: 20,
    image_url: 'https://images.unsplash.com/photo-1546173159-315724a31696?w=600&q=80',
    ingredients: ['Mango', 'Lime', 'Ice'],
    allergens: [],
    dietary_labels: ['Vegan'],
    is_featured: false,
  },
]

export default function Menu() {
  const { restaurant } = useAuth()
  const [items, setItems] = useState<MenuItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ItemFormState>(emptyForm)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!restaurant) return
    setLoading(true)
    supabase
      .from('menu_items')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .order('category')
      .order('sort_order')
      .order('name')
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message)
        else setItems((data as MenuItem[]) ?? [])
        setLoading(false)
      })
  }, [restaurant])

  if (!restaurant) return null

  const openCreate = () => {
    setForm(emptyForm)
    setEditingId(null)
    setShowForm(true)
    setError(null)
  }

  const openEdit = (item: MenuItem) => {
    setForm({
      name: item.name,
      category: item.category,
      description: item.description,
      price: String(item.price),
      image_url: item.image_url ?? '',
      ingredients: item.ingredients.join(', '),
      allergens: item.allergens,
      dietary_labels: item.dietary_labels,
      is_available: item.is_available,
      is_featured: item.is_featured,
    })
    setEditingId(item.id)
    setShowForm(true)
    setError(null)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    if (!Number(form.price)) {
      setError('Please enter a valid price.')
      return
    }
    const payload = {
      restaurant_id: restaurant.id,
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim(),
      price: Number(form.price),
      image_url: form.image_url.trim() || null,
      ingredients: form.ingredients.split(',').map((s) => s.trim()).filter(Boolean),
      allergens: form.allergens,
      dietary_labels: form.dietary_labels,
      is_available: form.is_available,
      is_featured: form.is_featured,
    }
    setSaving(true)
    const { data, error: saveError } = editingId
      ? await supabase.from('menu_items').update(payload).eq('id', editingId).select().single()
      : await supabase.from('menu_items').insert(payload).select().single()
    setSaving(false)
    if (saveError) {
      setError(saveError.message)
      return
    }
    const saved = data as MenuItem
    setItems((prev) =>
      editingId
        ? prev.map((i) => (i.id === saved.id ? saved : i))
        : [...prev, saved].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
    )
    setShowForm(false)
    setNotice(editingId ? 'Item updated.' : 'Item added — it is now visible on your customer page.')
  }

  const handleDelete = async (item: MenuItem) => {
    setError(null)
    const { error: deleteError } = await supabase.from('menu_items').delete().eq('id', item.id)
    if (deleteError) {
      setError(deleteError.message)
      return
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id))
  }

  const handleToggleAvailable = async (item: MenuItem) => {
    setError(null)
    const { data, error: updateError } = await supabase
      .from('menu_items')
      .update({ is_available: !item.is_available })
      .eq('id', item.id)
      .select()
      .single()
    if (updateError) {
      setError(updateError.message)
      return
    }
    setItems((prev) => prev.map((i) => (i.id === item.id ? (data as MenuItem) : i)))
  }

  const handleLoadSample = async () => {
    setError(null)
    setNotice(null)
    const payload = sampleItems.map((item, index) => ({
      restaurant_id: restaurant.id,
      ...item,
      sort_order: index,
    }))
    const { data, error: insertError } = await supabase.from('menu_items').insert(payload).select()
    if (insertError) {
      setError(insertError.message)
      return
    }
    setItems((prev) =>
      [...prev, ...((data as MenuItem[]) ?? [])].sort(
        (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
      )
    )
    setNotice('Sample menu loaded — a realistic starting point you can freely edit or delete.')
  }

  const set = (patch: Partial<ItemFormState>) => setForm((prev) => ({ ...prev, ...patch }))

  const toggleArrayValue = (field: 'allergens' | 'dietary_labels', value: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((v) => v !== value)
        : [...prev[field], value],
    }))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Menu</h1>
          <p className="mt-1 text-sm text-brand-200/50">
            {items.length} items · shown instantly on your customer page
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {items.length === 0 && !showForm && (
            <Button variant="secondary" onClick={handleLoadSample}>
              <Sparkles size={16} /> Load sample menu
            </Button>
          )}
          {!showForm && (
            <Button onClick={openCreate}>
              <Plus size={16} /> Add item
            </Button>
          )}
        </div>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}
      {loading && <Alert kind="info">Loading menu…</Alert>}

      {showForm && (
        <Card>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-brand-200/60">
            {editingId ? 'Edit item' : 'Add menu item'}
          </h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="item-name">
                <Input id="item-name" required value={form.name} onChange={(e) => set({ name: e.target.value })} />
              </Field>
              <Field label="Category" htmlFor="item-category">
                <Select
                  id="item-category"
                  value={form.category}
                  onChange={(e) => set({ category: e.target.value })}
                >
                  {MENU_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Description" htmlFor="item-description">
              <Textarea
                id="item-description"
                rows={2}
                value={form.description}
                onChange={(e) => set({ description: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Price (GHS)" htmlFor="item-price">
                <Input
                  id="item-price"
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={form.price}
                  onChange={(e) => set({ price: e.target.value })}
                />
              </Field>
              <Field label="Image URL" htmlFor="item-image">
                <Input
                  id="item-image"
                  type="url"
                  value={form.image_url}
                  onChange={(e) => set({ image_url: e.target.value })}
                  placeholder="https://…/photo.jpg"
                />
              </Field>
            </div>
            <Field label="Ingredients (comma-separated)" htmlFor="item-ingredients">
              <Input
                id="item-ingredients"
                value={form.ingredients}
                onChange={(e) => set({ ingredients: e.target.value })}
                placeholder="Chicken, Lemon, Herbs"
              />
            </Field>
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-brand-200/60">Allergens</p>
              <div className="flex flex-wrap gap-2">
                {COMMON_ALLERGENS.map((allergen) => (
                  <button
                    type="button"
                    key={allergen}
                    onClick={() => toggleArrayValue('allergens', allergen)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      form.allergens.includes(allergen)
                        ? 'bg-red-500/20 text-red-200 border border-red-500/40'
                        : 'bg-night-700 text-brand-200/60 hover:text-brand-100'
                    }`}
                  >
                    {allergen}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-brand-200/60">Dietary labels</p>
              <div className="flex flex-wrap gap-2">
                {DIETARY_LABELS.map((label) => (
                  <button
                    type="button"
                    key={label}
                    onClick={() => toggleArrayValue('dietary_labels', label)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      form.dietary_labels.includes(label)
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                        : 'bg-night-700 text-brand-200/60 hover:text-brand-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-sm text-brand-100/80">
                <input
                  type="checkbox"
                  checked={form.is_available}
                  onChange={(e) => set({ is_available: e.target.checked })}
                  className="accent-brand-500"
                />
                Available
              </label>
              <label className="flex items-center gap-2 text-sm text-brand-100/80">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => set({ is_featured: e.target.checked })}
                  className="accent-brand-500"
                />
                Featured (Chef's pick)
              </label>
            </div>
            <div className="flex gap-3">
              <Button type="submit" loading={saving}>
                {editingId ? 'Save changes' : 'Add item'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {!loading && items.length === 0 && !showForm && (
        <Card>
          <div className="flex items-center gap-3">
            <ImagePlus className="text-brand-300" size={22} />
            <p className="text-sm text-brand-200/60">
              Your menu is empty. Add items manually or load the sample menu to see the design, then
              replace it with your real dishes.
            </p>
          </div>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Card key={item.id} className="!p-0 overflow-hidden">
            <div className="relative h-36 w-full">
              <FoodImage src={item.image_url} alt={item.name} />
              {!item.is_available && (
                <span className="absolute right-2 top-2 rounded-full bg-red-500/80 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                  Sold out
                </span>
              )}
              {item.is_featured && item.is_available && (
                <span className="absolute left-2 top-2 rounded-full bg-brand-600/90 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                  Featured
                </span>
              )}
            </div>
            <div className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-brand-300">{item.category}</p>
                  <h3 className="font-bold text-white">{item.name}</h3>
                </div>
                <p className="whitespace-nowrap text-sm font-extrabold text-brand-200">
                  {formatPrice(item.price, item.currency)}
                </p>
              </div>
              {item.description && (
                <p className="line-clamp-2 text-xs text-brand-100/60">{item.description}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={() => openEdit(item)}>
                  <Pencil size={13} /> Edit
                </Button>
                <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => handleToggleAvailable(item)}>
                  {item.is_available ? 'Mark sold out' : 'Mark available'}
                </Button>
                <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={() => handleDelete(item)}>
                  <Trash2 size={13} /> Delete
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
