# AGENTS.md

Guidance for coding agents and contributors working in **Whoneed**.

## Project Overview

Whoneed is a non-profit Vietnam charity-mapping platform that connects donors with verified hardship cases from official Vietnamese press sources and active community fundraising campaigns. It never holds or intermediates money.

## Repository Structure

```text
Whoneed/
├── api/index.js                  # Vercel serverless entrypoint (exports Express app)
├── server/
│   ├── index.js                  # Express API, auth, routing, moderation, chat, static serving
│   ├── storage.js                # Dual storage: Neon/Postgres (pg) or local JSON files
│   └── campaignsFetcher.js       # Pure Node.js live fetcher for GiveNow, MoMo, Quỹ Hy Vọng
├── frontend/
│   ├── src/App.tsx               # Main app state, directions, location consent, API loading
│   ├── src/types.ts              # Shared TypeScript interfaces
│   ├── src/components/           # MapView, DiscoverySidebar, CaseModal, CampaignsPage, etc.
│   ├── src/utils/                # vietnamese.ts, locationPrecision.ts, imageCompress.ts
│   └── src/styles/app.css        # Global and responsive styles (320px+)
├── docs/CRAWLING_SPEC.md         # Crawling sources, filter rules, regexes & JSON schema
├── examples/data/                # Fictional demo dataset for fresh clones
├── scripts/seed-demo.js          # Seeds missing files in data/ from examples/data/
└── data/, crawler/               # Git-ignored local runtime data & local-only crawlers
```

## Common Commands

```bash
# Install dependencies
npm ci
npm ci --prefix frontend

# Seed demo data into data/ (only writes missing files)
npm run seed:demo

# Syntax & build checks
node --check server/index.js
node --check server/storage.js
node --check server/campaignsFetcher.js
npm run build   # runs tsc -b && vite build in frontend/

# Start local server (serves API + built frontend/dist on PORT=3001)
npm start
```

For isolated local testing without touching `data/` or Postgres, pass:
`DISABLE_DB=true DATA_DIR=<temp-dir> ADMIN_PASSCODE=<pass> node server/index.js`

## Key Invariants & Architecture Rules

1. **Secrets & Ignored Files**
   - Never commit `.env`, `.env.*` (except `.env.example`), `.vercel/`, `/data/`, `node_modules/`, or `frontend/dist/`.
   - Admin authentication uses `ADMIN_PASSCODE` and `ADMIN_SESSION_SECRET` to issue stateless 24-hour `HMAC-SHA256` tokens (`createAdminToken` / `verifyAdminToken`). Never hardcode fallback passcodes or static tokens.
   - `GET /api/moderation`, `POST /api/moderation/*`, and `POST /api/crawl` require `requireAdmin`. Public endpoints must strip submitter/helper PII (`toPublicCase`).

2. **Coordinate Precision Model**
   - Every case has `locationPrecision`: `'verified' | 'estimated' | 'unverified'`.
   - Unrecognized addresses must return `lat: null, lng: null, locationPrecision: 'unverified'` — **never** fall back to Hanoi or any default city.
   - Legacy records with valid coordinates that lack an explicit `locationPrecision: 'verified'` must be treated as `'estimated'` at read/display time (`inferLocationPrecision` in `server/index.js` and `getLocationPrecision` in `frontend/src/utils/locationPrecision.ts`).
   - Only `'verified'` destinations enable in-app OSRM directions and Google Maps links (`canNavigateToCase`).

3. **Directions & Race Conditions**
   - Switching destinations or changing origin (address search, GPS, or pin drag) must immediately abort any in-flight `/api/route` request, clear stale `routeData`/`routeError`/steps, and guard state updates with `routeRequestIdRef`.
   - The Google Maps link must use the same `(routeOrigin ?? userLocation)` origin as the in-app route.

4. **Manual Address vs. GPS Preference**
   - Manual/dragged locations are persisted in `whoneeds_manual_location`; explicit GPS consent is persisted in `whoneeds_location_preference = 'gps'`.
   - Never auto-trigger `navigator.geolocation.getCurrentPosition` from a manual location or the legacy `whoneeds_location_consent` key.

5. **Real-Time Campaigns**
   - `POST /api/campaigns/refresh` uses `server/campaignsFetcher.js` (pure Node.js `fetch`, no Python dependency) so it works on Vercel serverless.
   - Both `fetchLiveCampaigns` and `filterActiveCampaigns` exclude ended/expired/fully-funded campaigns (`goal > 0 && raised >= goal`, `FinishPercent >= 100`, `IsEndCampaign === true`).

6. **Accessibility & Mobile (320px+)**
   - Keep zero horizontal overflow at `320px`, `390px`, and `1440px`.
   - When `DiscoverySidebar` is collapsed, set `inert` and `aria-hidden="true"` on `#discovery-sidebar-panel`, keep `aria-expanded` accurate on the `"Danh sách"` toggle, and return focus to the toggle if collapsed while focus is inside.
   - Location consent dialog must use `role="dialog"`, `aria-modal="true"`, trap `Tab`/`Shift+Tab`, support `Escape`, and restore focus on close.
