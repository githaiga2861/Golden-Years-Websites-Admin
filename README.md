# Golden Years Admin App

A single unified, installable PWA admin dashboard for both:
- Golden Years Home Health (goldenyearshomehealthllc.com) — Articles, Enquiries, Jobs, Applications
- Golden Years Home Care WA (goldenyearshomecarewa.com) — Leads

## Setup

1. Create a new GitHub repo (e.g. `Golden-Years-Admin-App`), add these files to the root.
2. Import the repo into Vercel (vercel.com → Add New → Project → Import Git Repository).
   No build step needed — it's a static site. Leave build settings as default/none.
3. Vercel will assign a URL like `golden-years-admin-app.vercel.app`. You can add a custom domain later if you want (e.g. `admin.goldenyearshomehealthllc.com`).
4. Password: `25Goldenyears*` (same as both websites' admin pages — change it by editing the `ADMIN_PW` constant near the top of the `<script>` block in index.html).

## How it works

- On open: pick which site to manage.
- Enter the shared password.
- Main Health site dashboard has 4 tabs: Articles (approve/publish/delete), Enquiries (view/reply), Jobs (full add/edit/delete), Applications (view resumes/reply).
- Home Care WA dashboard shows Leads only (view/reply/delete).
- The app nags to install itself (bottom banner) on every load until it's actually installed as a PWA — this is intentional per the design brief. Dismissing the banner only hides it for that session; it returns on the next visit until installed.
- Connects directly to both sites' existing Supabase projects — no new database needed.

## Files
- `index.html` — the whole app (single page)
- `manifest.json` — PWA manifest
- `sw.js` — service worker (enables install + basic offline caching)
- `icons/` — app icons (192px, 512px) using the real Golden Years logo

## Instant phone alerts (added Dec 2026)

- One password on the first screen, entered once per device; then the cards for every dashboard.
- Right after the password, the device asks to allow notifications. Each new submission on any website
  (job application, enquiry, Home Care WA lead, review, email subscriber, first message of a website chat)
  sends a push notification to every device that allowed alerts, even when the app is closed.
- Tapping a notification opens the right dashboard and tab.
- How it works: an `after insert` trigger in each website's Supabase project calls `/api/push-notify`
  (this app, via pg_net). The function asks the Home Health Supabase project for the push keys and the
  list of devices (`gy_push_targets`, protected by a shared secret) and sends the alerts with `web-push`.
- The SQL that sets this up is kept out of this public repo because it contains the secret and keys.
- "Send test alert" on the cards screen checks the whole chain.
