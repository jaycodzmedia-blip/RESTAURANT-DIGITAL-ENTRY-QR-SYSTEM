import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { DAYS, defaultOpeningHours, type OpeningHours, type SocialLinks } from '../../lib/types'
import { Alert, Button, Card, Field, Input, Textarea } from '../../components/ui'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export default function RestaurantProfile() {
  const { restaurant, refreshRestaurant } = useAuth()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [coverUrl, setCoverUrl] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [hours, setHours] = useState<OpeningHours>(defaultOpeningHours())
  const [socials, setSocials] = useState<SocialLinks>({})
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!restaurant) return
    setName(restaurant.name)
    setDescription(restaurant.description ?? '')
    setLogoUrl(restaurant.logo_url ?? '')
    setCoverUrl(restaurant.cover_url ?? '')
    setAddress(restaurant.address ?? '')
    setPhone(restaurant.phone ?? '')
    setEmail(restaurant.email ?? '')
    setWebsiteUrl(restaurant.website_url ?? '')
    setHours({ ...defaultOpeningHours(), ...(restaurant.opening_hours ?? {}) })
    setSocials(restaurant.social_links ?? {})
  }, [restaurant])

  if (!restaurant) return null

  const setDay = (key: keyof OpeningHours, patch: Partial<OpeningHours[keyof OpeningHours]>) => {
    setHours((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaveState('saving')
    setErrorMessage('')
    const { error } = await supabase
      .from('restaurants')
      .update({
        name,
        description,
        logo_url: logoUrl || null,
        cover_url: coverUrl || null,
        address,
        phone,
        email,
        website_url: websiteUrl,
        opening_hours: hours,
        social_links: socials,
      })
      .eq('id', restaurant.id)
    if (error) {
      setSaveState('error')
      setErrorMessage(error.message)
      return
    }
    await refreshRestaurant()
    setSaveState('saved')
  }

  const socialFields: Array<{ key: keyof SocialLinks; label: string; placeholder: string }> = [
    { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourrestaurant' },
    { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/yourrestaurant' },
    { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@yourrestaurant' },
    { key: 'whatsapp', label: 'WhatsApp', placeholder: 'https://wa.me/233201234567' },
    { key: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/yourrestaurant' },
  ]

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Restaurant profile</h1>
        <p className="mt-1 text-sm text-brand-200/50">
          This is what customers see when they scan your QR code. Public link:{' '}
          <code className="text-brand-300">/r/{restaurant.slug}</code>
        </p>
      </div>

      {saveState === 'saved' && <Alert kind="success">Profile saved.</Alert>}
      {saveState === 'error' && <Alert kind="error">{errorMessage}</Alert>}

      <Card className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">Identity</h2>
        <Field label="Restaurant name" htmlFor="name">
          <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Description" htmlFor="description">
          <Textarea
            id="description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell customers what makes your restaurant special"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Logo image URL" htmlFor="logoUrl">
            <Input
              id="logoUrl"
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://…"
            />
          </Field>
          <Field label="Cover image URL" htmlFor="coverUrl">
            <Input
              id="coverUrl"
              type="url"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="https://…"
            />
          </Field>
        </div>
        {(logoUrl || coverUrl) && (
          <div className="flex gap-4">
            {logoUrl && (
              <img src={logoUrl} alt="Logo preview" className="h-16 w-16 rounded-xl object-cover" />
            )}
            {coverUrl && (
              <img src={coverUrl} alt="Cover preview" className="h-16 w-32 rounded-xl object-cover" />
            )}
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">Contact</h2>
        <Field label="Address" htmlFor="address">
          <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, city, region" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone" htmlFor="phone">
            <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+233 …" />
          </Field>
          <Field label="Email" htmlFor="contactEmail">
            <Input id="contactEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>
        <Field label="Website" htmlFor="websiteUrl">
          <Input id="websiteUrl" type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://…" />
        </Field>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">Opening hours</h2>
        <div className="space-y-2">
          {DAYS.map(({ key, label }) => (
            <div key={key} className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-sm font-medium text-brand-100/80">{label}</span>
              <label className="flex items-center gap-1.5 text-xs text-brand-200/60">
                <input
                  type="checkbox"
                  checked={hours[key].closed}
                  onChange={(e) => setDay(key, { closed: e.target.checked })}
                  className="accent-brand-500"
                />
                Closed
              </label>
              {!hours[key].closed && (
                <span className="flex items-center gap-2">
                  <Input
                    type="time"
                    value={hours[key].open}
                    onChange={(e) => setDay(key, { open: e.target.value })}
                    className="w-28 px-2 py-1.5"
                  />
                  <span className="text-brand-200/40">–</span>
                  <Input
                    type="time"
                    value={hours[key].close}
                    onChange={(e) => setDay(key, { close: e.target.value })}
                    className="w-28 px-2 py-1.5"
                  />
                </span>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-brand-200/60">Social media</h2>
        {socialFields.map(({ key, label, placeholder }) => (
          <Field key={key} label={label} htmlFor={`social-${key}`}>
            <Input
              id={`social-${key}`}
              type="url"
              value={socials[key] ?? ''}
              onChange={(e) => setSocials((prev) => ({ ...prev, [key]: e.target.value }))}
              placeholder={placeholder}
            />
          </Field>
        ))}
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={saveState === 'saving'}>
          Save profile
        </Button>
      </div>
    </form>
  )
}
