# Restaurant Intelligence Platform

A multi-restaurant platform that automates the restaurant customer journey — from QR-code entry through AI menus, ordering, loyalty, referrals and automated marketing.

Built with **React + TypeScript (Vite)**, **Tailwind CSS** and **Supabase** (PostgreSQL, Auth, Row Level Security).

## Current status: Phase 2 — Welcome Offer & Customer Information Capture

### Phase 1 — Restaurant Digital Entry & QR System
- Restaurant digital profiles (name, logo, cover, description, address, contact, hours, socials)
- Restaurant-specific public URLs: `/r/<slug>` and table-specific `/r/<slug>/t/<tableCode>`
- Unique QR codes per restaurant and per table
- QR download in PNG and SVG, plus a print layout
- Anonymous visit events with campaign/source (UTM) tracking
- Mobile-first public landing experience, dark purple premium design system
- Role-based access (`super_admin`, `restaurant_owner`, `staff`) with tenant isolation via RLS

### Phase 2 — Welcome Offer & Customer Information Capture
- Configurable welcome offers: free appetizer, percentage discount, fixed discount, custom reward
- Offer controls: reward headline, validity period, max redemptions, expiry, pause/activate
- "A gift before your order" claim flow on the customer landing page
- Registration form: full name, phone, email, birthday with full client- and server-side validation
- Consent management: required terms consent (reward processing) and optional marketing consent, recorded separately with timestamps
- Duplicate-safe reward claiming via a security-definer RPC (`claim_welcome_offer`): existing customers are matched by email or phone and never receive duplicate active rewards
- Single-use reward codes with expiry, redemption tracking, verifiable in the database
- Owner dashboard: Offers management and Customers list (searchable, consent status visible)
- Overview analytics extended with customer count and active rewards

### Phase 3 (menu display pulled forward) — Digital Menu
- Database-backed menu items per restaurant (`menu_items`): category, name, description, price, image, ingredients, allergens, dietary labels, availability, featured flag
- Professional customer menu page: hero cover, sticky category chips with smooth scroll, Chef's picks section, food-card grid with real images and elegant SVG placeholders for missing photos
- Sold-out items visibly marked, never presented as available
- Owner dashboard Menu manager: full CRUD, image URLs, allergen/dietary tagging, sold-out toggle, clearly-labeled sample-menu loader (deletable)
- Full tenant isolation on menu data via RLS

## Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Run the migrations:** open the Supabase SQL Editor and run, in order:
   - [`supabase/migrations/0001_phase1_init.sql`](supabase/migrations/0001_phase1_init.sql)
   - [`supabase/migrations/0002_phase2_welcome_offers.sql`](supabase/migrations/0002_phase2_welcome_offers.sql)
3. **Configure the environment:**

   ```bash
   cp .env.example .env
   ```

   Then set:

   - `VITE_SUPABASE_URL` — your project URL
   - `VITE_SUPABASE_ANON_KEY` — your anon/public key (safe for the browser; RLS protects data)
   - `VITE_PUBLIC_BASE_URL` — optional; the public origin encoded into QR codes when not
     running from the deployment origin itself

   The anon key is public by design and never grants write access beyond what RLS allows.
   The `service_role` key must never be placed in frontend code.

4. **Email confirmation:** to test sign-up immediately, either disable email confirmation
   (Supabase Dashboard → Authentication → Providers → Email → "Confirm email" off) or confirm
   the address from the inbox.

5. **Run:**

   ```bash
   npm install
   npm run dev       # local dev server
   npm test          # unit + component tests
   npm run build     # production build
   ```

## Architecture

```
src/
  lib/          Supabase client, types, QR URL building, formatting, slug helpers
  context/      Auth context (session, profile, restaurant)
  components/   Design-system primitives (Button, Input, Card, …), QrCard, RequireAuth
  pages/
    public/     Customer-facing landing experience (/r/:slug)
    dashboard/  Owner dashboard: overview, profile, QR codes, print layout
supabase/
  migrations/   SQL schema + RLS policies (run in Supabase SQL Editor)
```

## Multi-tenant isolation

Every restaurant only ever sees its own data. This is enforced in PostgreSQL via
row level security: owners can read/update only the restaurant row they own, its tables and
its visit events. Anonymous visitors can insert visit events but can never read any data.
The `guard_profile_update` trigger prevents role escalation through the profiles table.

## Roadmap

- Phase 3 — AI digital menu
- Phase 4 — AI menu intelligence & ordering
- Phase 5 — Google reviews & customer feedback
- Phase 6 — Automated birthday campaigns & reminders
- Phase 7 — Loyalty & reward growth
- Phase 8 — Referral & bring-a-friend system
- Phase 9 — Continuous customer journey & automation engine
