# ChaiPilaDo — build plan

## Brief
- **Class:** full-stack. Frontend = React 19 + Vite, **plain JavaScript (JSX, no TypeScript)**, react-router-dom v7, hand-written CSS using tokens. Backend = Node 24 + Express 5 + SQLite via built-in `node:sqlite`.
- **Goal:** an Indian "Buy Me a Coffee": fans buy a creator a *chai* over **UPI**. Same structure/UX as buymeacoffee.com (yellow hero, claim-your-page input, creator pages with support widget + supporter feed, explore, pricing, onboarding wizard, dashboard), our own brand: **ChaiPilaDo** (चाय पिला दो), kulhad-with-steam logo.
- **Zero fees, forever.** UPI is peer-to-peer: the server never touches money. It builds the UPI deep link/QR for the creator's own UPI ID and records the support message. Never add any fee/charge/paywall UI. Pricing page = ₹0.
- **Second product:** UPI ID → QR code generator tool (`/tools/upi-qr`): styled, scannable, exportable, plus printable "Scan & Pay" poster.
- **Out of scope:** real payment gateway/PSP callbacks, email sending (no password reset by email), mobile native app.
- **Payment honesty:** UPI has no callback to us. Flow: supporter creates support (pending) → pays in their UPI app → taps "I've paid" (claimed; shown on page) → creator confirms in dashboard (confirmed ✓, counts toward earnings) or rejects.
- **Demo creators:** seeded creators have `isDemo:true`; for them no real UPI link is ever produced (`upi:null, demo:true`) so nobody's real money is routed to a fake ID.

## Design direction — "kulhad counter"
Warm, tactile, friendly like a chai stall counter. Marigold-yellow chrome, deep chai-brown ink, **2px ink borders + hard offset shadows** (BMC-style), pill buttons that physically press (translate on :active), soft chunky Fraunces headings, DM Sans body, Devanagari accent (Mukta) for "चाय पिला दो".
- Tokens: `src/styles/tokens.css` (`--marigold-500 --ink-900 --kulhad-500/600 --cardamom-500/700 --milk --bg --surface …`, space `--s-1..10`, radius `--r-*`, shadow `--shadow-sm/md/lg`, motion `--dur-fast/base/slow --ease-out --ease-spring`, type `--fs-*`, `--font-display/body/deva`). **No hard-coded colours/px magic in page CSS.** Light theme only.
- Shared classes (`src/styles/ui.css`): `.btn .btn--dark|white|kulhad|ghost|sm|lg|block`, `.card (--flat --yellow --soft)`, `.chip`, `.field/.input/.select/.textarea/.input-group`, `.avatar`, `.cover--marigold|kulhad|cardamom|masala|dusk|sugar`, `.skeleton`, `.container(--narrow)`, `.section`, `.row`, `.stack`, `.muted`, `.eyebrow`, `.deva`, `.badge-free`.
- Signature element: the **steaming kulhad** (`ChaiCup`, `LogoMark`) + a **chai counter** in the support widget (cups pop in with spring as count changes). Hero can use big ChaiCup, marquee ticker of "₹ + name bought a chai" lines, hand-drawn-feel stickers.
- Motion: 120/220/420ms, `--ease-out`/`--ease-spring`; animate transform/opacity only; honour `prefers-reduced-motion` (tokens already zero durations).
- States to design everywhere: loading (skeleton shaped like content), empty (explain + next action), error (what happened + retry), long text, disabled, focus-visible.
- Responsive: designed at 1280, collapses at 860 (nav → burger) / 768 (grids stack) / 360 (no horizontal scroll). Quality floor: semantic HTML, labelled controls, keyboard path, Escape closes dialogs & returns focus, contrast AA.
- Copy voice: warm, Hinglish sprinkles ("Chai pila do!", "Kulhad", "cutting chai", "Shabaash!") but readable; no lorem ipsum.

## Shared foundation (Wave 0 — DONE, do not edit)
`src/lib/{constants,upi,api,auth,useAsync}.js(x)`, `src/components/ui/{Logo,ChaiCup,Button,Avatar,Field,Navbar,Footer,Layout,toast,QrCode}.jsx`, `src/styles/*`, `src/App.jsx` (route registry), `src/main.jsx`, `index.html`, `vite.config.js`, `package.json`.
`constants.js` and `upi.js` are PURE and imported by the server too (`import … from '../../src/lib/upi.js'`).

## Routes (registered in App.jsx)
`/` Home · `/explore` · `/pricing` · `/signup` (wizard; accepts `?handle=`) · `/login` · `/dashboard/*` (sub-routes owned by Dashboard) · `/tools/upi-qr` · `/about` `/terms` `/privacy` · `/:handle` (creator page) · `*` NotFound.

## API contract (JSON, cookie session `cpd_sid`; errors: `{error:{code,message,fields?:{field:msg}}}`)
Shapes — **PublicCreator** `{handle,name,tagline,about,avatar,cover,category,chaiPrice,links:[{label,url}],thankYou,featured,isDemo,createdAt,stats:{supporters,chais}}` (upiId is NEVER public) · **Me** = PublicCreator + `{email,upiId,onboarding:{completed,checklist:{profile,upi,shared,firstSupport}}}` · **Avatar** `{kind:'emoji',emoji,bg}|{kind:'image',dataUrl}` · **PublicSupport** `{id,name,message|null,chais,amount,createdAt,confirmed}` (anonymous name → "Someone"; private message → null) · **Support(me)** = PublicSupport + `{status,isPrivate,rawName}`.

| Method & path | Auth | Request → Response |
|---|---|---|
| GET `/api/health` | – | `{ok:true,version}` |
| GET `/api/creators` | – | `?query&category&sort=(featured\|new\|top)&limit(≤48,def 24)&offset` → `{items:PublicCreator[],total}`; only creators with a UPI ID set or isDemo are listed |
| GET `/api/creators/featured` | – | `{items}` (≤8) |
| GET `/api/creators/:handle` | – | `PublicCreator` · 404 `not_found` |
| GET `/api/handles/:handle/available` | – | `{available:boolean,reason?:'invalid'\|'reserved'\|'taken'}` (validate with HANDLE_RE/RESERVED_HANDLES) |
| GET `/api/creators/:handle/supports` | – | `?limit(≤50,def 20)&offset` → `{items:PublicSupport[],total}` (claimed+confirmed only, newest first) |
| POST `/api/creators/:handle/supports` | – | `{name?,message?,chais(1..100),isPrivate?}` → 201 `{support:{id,chais,amount,status:'pending'},claimToken,upi:{uri,links:{any,gpay,phonepe,paytm},pa,pn,am,tn,tr}\|null,demo?:true}`; amount = chais × creator.chaiPrice computed **server-side**; `tr` = support id; 409 `creator_not_ready` when the creator has no UPI ID; demo creator → `upi:null,demo:true` and the support is stored as claimed |
| POST `/api/supports/:id/claim` | – | `{claimToken}` → `{ok:true}` (pending→claimed). claimToken = random secret returned at creation, stored hashed |
| POST `/api/auth/signup` | – | `{email,password(≥8),handle,name}` → 201 `{creator:Me}` + cookie; 409 with `fields.handle`/`fields.email`; 422 validation |
| POST `/api/auth/login` | – | `{identifier(email\|handle),password}` → `{creator:Me}`; 401 `invalid_credentials` (constant-time, same message for unknown user) |
| POST `/api/auth/logout` | – | 204 |
| GET `/api/me` | ✔ | `{creator:Me}` · 401 |
| PATCH `/api/me` | ✔ | any of `{name,tagline,about,upiId,avatar,cover,category,chaiPrice(10..500),links,thankYou,onboardingCompleted:true,markShared:true}` → `{creator:Me}`; 422 with `fields`; upiId validated with `validateVpa` |
| GET `/api/me/supports` | ✔ | `?status&limit&offset` → `{items:Support[],total}` |
| POST `/api/me/supports/:id/confirm` \| `/reject` | ✔ | → `{support}` (only claimed/pending→confirmed/rejected) |
| GET `/api/me/stats` | ✔ | `{confirmedAmount,confirmedChais,supporters,awaitingConfirmation,thisMonthAmount,last30:[{date,amount}]}` (30 entries, zero-filled) |
| POST `/api/me/password` | ✔ | `{currentPassword,newPassword}` → `{ok:true}` |
| DELETE `/api/me` | ✔ | `{password}` → 204 (deletes creator + supports + sessions) |
| GET `/api/qr.svg` \| `/api/qr.png` | – | `?pa&pn&am&tn&size(128..2048,def 512)&fg&bg&ecl` → image (validates VPA; 400 on bad); `Cache-Control: public,max-age=3600` |
| GET `/api/embed/:handle/button.svg` | – | `?theme=yellow\|black\|white` → SVG "☕ Chai pila do" button with creator link, for READMEs/blogs |

Security: scrypt password hashing; session token stored as sha256, HttpOnly + SameSite=Lax (+Secure in prod) cookie, 30 days; mutating requests must be `application/json` and same-origin; JSON body limit 300kb; in-memory rate limits (general 120/min/IP, auth 10/min/IP, supports 20/min/IP); security headers; parameterised SQL only; never log secrets; never return upiId/email/hashes in public shapes.

## UPI QR engine contract — `src/lib/upiqr/index.js` (pure JS, no DOM at import time)
```js
export const DEFAULT_STYLE = { fg:'#1f1410', bg:'#ffffff', moduleShape:'square'|'rounded'|'dots'|'diamond', finderShape:'square'|'rounded'|'circle',
  finderColor:null, gradient:null|{from,to,angle}, ecl:'M'|'Q'|'H', margin:4, logo:null|{kind:'chai'}|{kind:'image',dataUrl}, logoScale:0.2 }
export function createMatrix(text, ecl='M') -> { size, get(x,y):boolean, isFinder(x,y):boolean }
export function renderSvg(text, style, { size=512 }={}) -> string   // self-contained SVG markup
export async function renderPngBlob(text, style, { size=1024 }={}) -> Blob   // browser (canvas)
export function renderPosterSvg({ text, style, payeeName, upiId, amount, headline, theme }) -> string // printable A5 "Scan & Pay" standee, themes: 'chai'|'ink'|'plain'
export async function svgToPngBlob(svg, width, height) -> Blob
export function downloadBlob(blob, filename)
export function checkScannability(style) -> { ok, level:'good'|'risky'|'bad', warnings:string[], contrast:number }
```
## Work packages (file ownership — no overlaps)
| WP | Owns |
|---|---|
| B1 backend | `server/index.js server/db.js server/seed.js server/lib/* server/routes/{auth,me,creators,supports}.js server/*.test.js .gitignore` |
| B2 qr+embed endpoints | `server/routes/qr.js server/routes/embed.js server/lib/svgbits.js` — each default-exports an Express `Router` factory `createXRouter()`; B1 mounts them in `server/index.js` |
| F1 qr engine | `src/lib/upiqr/*` |
| F2 qr tool UI | `src/pages/UpiQr/*` |
| F3 home | `src/pages/Home/*` |
| F4 creator page | `src/pages/Creator/*` |
| F5 support widget | `src/components/support/*` (exports `SupportWidget`, `PayDialog`) |
| F6 onboarding | `src/pages/Onboarding/*` (Signup wizard, Login) |
| F7 dashboard | `src/pages/Dashboard/*` |
| F8 explore/pricing/info | `src/pages/Explore/* src/pages/Pricing/* src/pages/Info/*` |
| F9 brand assets | `public/* (except favicon.svg, logo.svg)`, `scripts/*` |
Wave 2 (integrator): App.jsx routes, nav, wiring fixes. Wave 3: build + API integration test + browser checks + reviewers.
