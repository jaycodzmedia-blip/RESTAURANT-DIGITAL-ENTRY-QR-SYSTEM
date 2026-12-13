import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Power, Trash2, Pencil, Ticket, Settings2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { describeReward, rewardTypeLabels, type Offer, type RestaurantSettings, type RewardType } from '../../lib/types'
import { Alert, Button, Card, Field, Input, Select, Textarea } from '../../components/ui'

interface OfferFormState {
  title: string
  description: string
  reward_type: RewardType
  reward_value: string
  reward_label: string
  validity_days: string
  max_redemptions: string
  expires_at: string
}

const emptyForm: OfferFormState = {
  title: 'Welcome gift',
  description: 'A little something before your first order.',
  reward_type: 'free_appetizer',
  reward_value: '0',
  reward_label: 'FREE APPETIZER',
  validity_days: '30',
  max_redemptions: '',
  expires_at: '',
}

export default function Offers() {
  const { restaurant } = useAuth()
  const [offers, setOffers] = useState<Offer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<OfferFormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [settings, setSettings] = useState<RestaurantSettings | null>(null)
  const [settingsSaving, setSettingsSaving] = useState(false)

  useEffect(() => {
    if (!restaurant) return
    supabase
      .from('restaurant_settings')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .maybeSingle()
      .then(({ data }) => setSettings((data as RestaurantSettings) ?? null))
  }, [restaurant])

  useEffect(() => {
    if (!restaurant) return
    setLoading(true)
    supabase
      .from('offers')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .order('created_at', { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message)
        else setOffers((data as Offer[]) ?? [])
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

  const openEdit = (offer: Offer) => {
    setForm({
      title: offer.title,
      description: offer.description,
      reward_type: offer.reward_type,
      reward_value: String(offer.reward_value ?? 0),
      reward_label: offer.reward_label,
      validity_days: String(offer.validity_days),
      max_redemptions: offer.max_redemptions === null ? '' : String(offer.max_redemptions),
      expires_at: offer.expires_at ? offer.expires_at.split('T')[0] : '',
    })
    setEditingId(offer.id)
    setShowForm(true)
    setError(null)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    const payload = {
      restaurant_id: restaurant.id,
      title: form.title.trim(),
      description: form.description.trim(),
      reward_type: form.reward_type,
      reward_value: Number(form.reward_value) || 0,
      reward_label: form.reward_label.trim(),
      validity_days: Math.max(1, Number(form.validity_days) || 30),
      max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : null,
      expires_at: form.expires_at ? new Date(`${form.expires_at}T23:59:59`).toISOString() : null,
    }
    setSaving(true)
    const { data, error: saveError } = editingId
      ? await supabase.from('offers').update(payload).eq('id', editingId).select().single()
      : await supabase.from('offers').insert(payload).select().single()
    setSaving(false)
    if (saveError) {
      setError(saveError.message)
      return
    }
    const saved = data as Offer
    setOffers((prev) =>
      editingId ? prev.map((o) => (o.id === saved.id ? saved : o)) : [saved, ...prev]
    )
    setShowForm(false)
    setNotice(editingId ? 'Offer updated.' : 'Offer created — customers can now claim it on your page.')
  }

  const handleToggle = async (offer: Offer) => {
    setError(null)
    const { data, error: updateError } = await supabase
      .from('offers')
      .update({ is_active: !offer.is_active })
      .eq('id', offer.id)
      .select()
      .single()
    if (updateError) {
      setError(updateError.message)
      return
    }
    setOffers((prev) => prev.map((o) => (o.id === offer.id ? (data as Offer) : o)))
  }

  const handleDelete = async (offer: Offer) => {
    setError(null)
    const { error: deleteError } = await supabase.from('offers').delete().eq('id', offer.id)
    if (deleteError) {
      setError(deleteError.message)
      return
    }
    setOffers((prev) => prev.filter((o) => o.id !== offer.id))
  }

  const set = (patch: Partial<OfferFormState>) => setForm((prev) => ({ ...prev, ...patch }))

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault()
    if (!restaurant || !settings) return
    setError(null)
    setNotice(null)
    setSettingsSaving(true)
    const { data, error: updateError } = await supabase
      .from('restaurant_settings')
      .update({
        points_per_currency: Number(settings.points_per_currency) || 0,
        signup_bonus_points: Math.max(0, Number(settings.signup_bonus_points) || 0),
        service_charge_percent: Math.max(0, Number(settings.service_charge_percent) || 0),
        prep_time_minutes: Math.max(1, Number(settings.prep_time_minutes) || 20),
      })
      .eq('restaurant_id', restaurant.id)
      .select()
      .single()
    setSettingsSaving(false)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setSettings(data as RestaurantSettings)
    setNotice('Loyalty and ordering settings saved.')
  }

  const updateSetting = (patch: Partial<RestaurantSettings>) =>
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Welcome offers</h1>
          <p className="mt-1 text-sm text-brand-200/50">
            The gift new customers see when they scan your QR code.
          </p>
        </div>
        {!showForm && (
          <Button onClick={openCreate}>
            <Plus size={16} /> New offer
          </Button>
        )}
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}
      {loading && <Alert kind="info">Loading offers…</Alert>}

      {showForm && (
        <Card>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-brand-200/60">
            {editingId ? 'Edit offer' : 'Create offer'}
          </h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" htmlFor="offer-title">
                <Input id="offer-title" required value={form.title} onChange={(e) => set({ title: e.target.value })} />
              </Field>
              <Field label="Reward headline (shown to customers)" htmlFor="offer-label">
                <Input
                  id="offer-label"
                  value={form.reward_label}
                  onChange={(e) => set({ reward_label: e.target.value })}
                  placeholder="FREE APPETIZER"
                />
              </Field>
            </div>
            <Field label="Description" htmlFor="offer-description">
              <Textarea
                id="offer-description"
                rows={2}
                value={form.description}
                onChange={(e) => set({ description: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Reward type" htmlFor="offer-type">
                <Select
                  id="offer-type"
                  value={form.reward_type}
                  onChange={(e) => set({ reward_type: e.target.value as RewardType })}
                >
                  {(Object.keys(rewardTypeLabels) as RewardType[]).map((type) => (
                    <option key={type} value={type}>
                      {rewardTypeLabels[type]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label={form.reward_type === 'percent_discount' ? 'Percent (%)' : form.reward_type === 'fixed_discount' ? 'Amount (GHS)' : 'Value'}
                htmlFor="offer-value"
              >
                <Input
                  id="offer-value"
                  type="number"
                  min={0}
                  step="0.5"
                  value={form.reward_value}
                  onChange={(e) => set({ reward_value: e.target.value })}
                  disabled={form.reward_type === 'free_appetizer' || form.reward_type === 'custom'}
                />
              </Field>
              <Field label="Reward validity (days)" htmlFor="offer-validity">
                <Input
                  id="offer-validity"
                  type="number"
                  min={1}
                  required
                  value={form.validity_days}
                  onChange={(e) => set({ validity_days: e.target.value })}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Max redemptions (empty = unlimited)" htmlFor="offer-max">
                <Input
                  id="offer-max"
                  type="number"
                  min={1}
                  value={form.max_redemptions}
                  onChange={(e) => set({ max_redemptions: e.target.value })}
                />
              </Field>
              <Field label="Offer expires on (empty = no expiry)" htmlFor="offer-expires">
                <Input
                  id="offer-expires"
                  type="date"
                  value={form.expires_at}
                  onChange={(e) => set({ expires_at: e.target.value })}
                />
              </Field>
            </div>
            <div className="flex gap-3">
              <Button type="submit" loading={saving}>
                {editingId ? 'Save changes' : 'Create offer'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {!loading && offers.length === 0 && !showForm && (
        <Card>
          <div className="flex items-center gap-3">
            <Ticket className="text-brand-300" size={22} />
            <p className="text-sm text-brand-200/60">
              No offers yet. Create your welcome offer so customers who scan your QR code get a gift
              before ordering.
            </p>
          </div>
        </Card>
      )}

      {settings && (
        <Card>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-brand-200/60">
              <Settings2 size={15} /> Loyalty & ordering
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Points per GHS spent" htmlFor="set-ppc">
                <Input
                  id="set-ppc"
                  type="number"
                  min={0}
                  step="0.1"
                  value={settings.points_per_currency}
                  onChange={(e) => updateSetting({ points_per_currency: Number(e.target.value) })}
                />
              </Field>
              <Field label="Signup bonus points" htmlFor="set-bonus">
                <Input
                  id="set-bonus"
                  type="number"
                  min={0}
                  value={settings.signup_bonus_points}
                  onChange={(e) => updateSetting({ signup_bonus_points: Number(e.target.value) })}
                />
              </Field>
              <Field label="Service charge (%)" htmlFor="set-service">
                <Input
                  id="set-service"
                  type="number"
                  min={0}
                  step="0.5"
                  value={settings.service_charge_percent}
                  onChange={(e) => updateSetting({ service_charge_percent: Number(e.target.value) })}
                />
              </Field>
              <Field label="Prep time (minutes)" htmlFor="set-prep">
                <Input
                  id="set-prep"
                  type="number"
                  min={1}
                  value={settings.prep_time_minutes}
                  onChange={(e) => updateSetting({ prep_time_minutes: Number(e.target.value) })}
                />
              </Field>
            </div>
            <p className="text-xs text-brand-200/40">
              Guests earn points when they claim their post-order reward. Points are calculated from
              the order total and never awarded twice for the same order.
            </p>
            <Button type="submit" loading={settingsSaving}>
              Save settings
            </Button>
          </form>
        </Card>
      )}

      <div className="grid gap-4">
        {offers.map((offer) => (
          <Card key={offer.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-white">{offer.reward_label || offer.title}</h3>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      offer.is_active
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-night-700 text-brand-200/50'
                    }`}
                  >
                    {offer.is_active ? 'Active' : 'Paused'}
                  </span>
                </div>
                <p className="mt-1 text-sm text-brand-100/60">{offer.title}</p>
                <p className="mt-2 text-xs text-brand-200/50">
                  {describeReward(offer)} · valid {offer.validity_days} days after claiming ·{' '}
                  {offer.redemption_count} claimed
                  {offer.max_redemptions !== null ? ` / ${offer.max_redemptions} max` : ' (unlimited)'}
                  {offer.expires_at ? ` · offer ends ${new Date(offer.expires_at).toLocaleDateString()}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" className="px-3 py-2 text-xs" onClick={() => openEdit(offer)}>
                  <Pencil size={14} /> Edit
                </Button>
                <Button variant="secondary" className="px-3 py-2 text-xs" onClick={() => handleToggle(offer)}>
                  <Power size={14} /> {offer.is_active ? 'Pause' : 'Activate'}
                </Button>
                <Button variant="danger" className="px-3 py-2 text-xs" onClick={() => handleDelete(offer)}>
                  <Trash2 size={14} /> Delete
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
