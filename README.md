# ChaiPilaDo ☕ — चाय पिला दो

An Indian take on Buy Me a Coffee. Fans buy their favourite creators a **chai** over **UPI**.
**0% platform fee, forever** — the money goes straight from the supporter's UPI app to the creator's UPI ID; ChaiPilaDo never touches it.

- **Creator pages** at `/<handle>`: cover, about, supporter feed, a chai counter (1 / 3 / 5 / custom) and a UPI checkout (QR + GPay / PhonePe / Paytm deep links).
- **Onboarding wizard** (`/signup`): claim a link → account → your story → UPI & chai price → you're live.
- **Dashboard**: earnings, 30-day chart, supporters (confirm / reject), page editor, UPI settings, share kit & embeddable button.
- **UPI QR generator** (`/tools/upi-qr`): type a UPI ID, get a scan-ready, styled QR (shapes, colours, gradient, logo), PNG / SVG downloads, and a printable "Scan & Pay" poster. Nothing leaves the browser.
- Explore, Pricing (₹0), About, Terms, Privacy.

## Stack

| | |
|---|---|
| Frontend | React 19 + Vite, **plain JavaScript (JSX)**, react-router-dom v7, hand-written CSS with design tokens |
| Backend | Node 24 + Express 5 + SQLite via the built-in `node:sqlite` (no native modules) |
| Tests | Vitest (unit + API integration) · Playwright-driven QA scripts in `scripts/qa` |

## Quick start

Requires **Node 24+**.

```bash
npm install
npm run dev          # API on :8787 + Vite on :5173  → open http://localhost:5173
```

The first run creates `data/chaipilado.db` and seeds 14 **demo creators** (no real UPI IDs — they can never receive money).

| Script | What it does |
|---|---|
| `npm run dev` | API (auto-reload) + Vite dev server with `/api` proxy |
| `npm run build` | Production build into `dist/` |
| `npm start` | Run the API; with `NODE_ENV=production` (or `SERVE_STATIC=1`) it also serves `dist/` + SPA fallback |
| `npm test` | Unit + API tests (160) |
| `npm run seed` / `node server/seed.js --reset` | (Re)seed demo data |
| `node scripts/gen-brand.mjs` | Regenerate favicons, app icons, OG image (needs Chrome/Edge for the text-heavy ones) |

> On Windows run `vitest` from a shell whose current directory uses an **uppercase** drive letter (`A:\…`), otherwise Vitest cannot find its runner.

### Environment variables

`PORT` (8787) · `DB_PATH` (`data/chaipilado.db`, or `:memory:`) · `HOST` (127.0.0.1 in dev, 0.0.0.0 in production) · `NODE_ENV` · `SERVE_STATIC=1` · `SEED=0|1` · `ALLOWED_ORIGINS` (comma-separated, extra same-origin allow-list) · `TRUST_PROXY` (hop count behind a reverse proxy — never `true`) · `RATE_LIMIT_SCALE` (dev/QA only: multiplies every rate limit).

## How payments work (honestly)

UPI has no payment-gateway callback for peer-to-peer transfers, so ChaiPilaDo does **not** pretend to verify payments:

1. A supporter picks N chai → the server computes `N × chaiPrice` and returns a `upi://pay?…` link + QR for the **creator's own UPI ID**.
2. The supporter pays in their UPI app, comes back and taps **"I've paid"** → the message appears on the page as *awaiting confirmation*.
3. The creator checks their UPI app and taps **Confirm** in the dashboard. Only **confirmed** chai count toward public stats, rankings and earnings.

## Project layout

```
server/            Express API (routes/, lib/, db.js, seed.js) + API & QR tests
src/
  lib/             api client, auth context, UPI helpers (shared with the server), QR engine (lib/upiqr)
  components/ui/   Navbar, Footer, Layout, Button, Field, Avatar, QrCode, toast…
  components/support/  Support widget + UPI pay dialog
  pages/           Home, Explore, Pricing, Onboarding, Dashboard, Creator, UpiQr, Info
  styles/          tokens.css (design tokens), global.css, ui.css
public/            favicon set, manifest, OG image, brand assets
scripts/           brand generator + scripts/qa (Playwright QA / a11y / security probes)
docs/PLAN.md       product brief, design direction and the full API contract
```

## API

Full contract in [`docs/PLAN.md`](docs/PLAN.md). Highlights: `GET /api/creators`, `GET /api/creators/:handle`, `POST /api/creators/:handle/supports`, `POST /api/supports/:id/claim`, `POST /api/auth/{signup,login,logout}`, `GET /api/auth/session`, `GET|PATCH /api/me`, `GET /api/me/{supports,stats}`, `GET /api/qr.{svg,png}?pa=…`, `GET /api/embed/:handle/button.svg`.

## Security notes

scrypt password hashing · sha256-hashed session tokens in an HttpOnly, SameSite=Lax (Secure in production) cookie · same-origin + `application/json` enforcement on mutations · parameterised SQL only · strict CSP, HSTS (production) · in-memory rate limits (general / auth / supports / QR) · UPI IDs and emails never appear in public responses · server-computed amounts · caps on unconfirmed supports per creator.

## Known limitations

- **No email**: there is no password-reset or email verification yet (the UI says so).
- Rate limits are in-memory and per process; per-account login throttling, IPv6 /64 keying and a stronger scrypt cost are not implemented yet.
- Signup reveals whether an email is already registered.
- Payments are unverified by design (see above) — creators must confirm in their UPI app.
- SQLite = a single-node deployment. Terms/Privacy are template text and need legal review before launch.
- Tested in headless Chrome only (no Safari/Firefox, no real UPI-app or screen-reader testing).
