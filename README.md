# Maison Coffee

Marketing + shop site for Maison Coffee, a specialty Arabica roastery in Mai Sơn, Sơn La, Vietnam. Next.js (App Router) + TypeScript + Tailwind CSS v4.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

Copy `.env.example` to `.env.local` and fill in:

| Variable | Required for | Notes |
| --- | --- | --- |
| `RESEND_API_KEY` | `/api/wholesale` route | Sends the wholesale sample-kit request email via [Resend](https://resend.com). Without it the form returns a real error state (the failure path is intentional, not a bug). |
| `RESEND_FROM_DOMAIN` | Outgoing email | Domain the site sends from (`wholesale@`, `orders@`). Defaults to `maisoncoffeevn.com`. It must be verified at resend.com/domains, or every send fails. |
| `DATABASE_URL` | `/admin` ERP (shared data) | PostgreSQL connection string. Set it to share one dataset across all staff/devices; tables are created on first use. Unset = browser-only storage. |
| `ADMIN_PASSWORD` | `/admin` ERP | Shared password for the internal ERP. Required in production; dev falls back to `maison-admin`. Changing it signs everyone out. |
| `NEXT_PUBLIC_SITE_URL` | SEO metadata, sitemap, JSON-LD | Falls back to `https://maisoncoffeevn.com`, the production domain. |

## Structure

- `app/(en)/*` — English routes (`/`, `/shop`, `/shop/[slug]`, `/cart`)
- `app/(en)/export`, `app/vi/export`, `app/zh/export` — Export & Wholesale (B2B) page; copy in `lib/export-copy.ts`, UI in `components/export/*`, inquiry form posts to `/api/wholesale`
- `app/vi/*` — Vietnamese routes (`/vi`, `/vi/shop`, `/vi/shop/[slug]`, `/vi/cart`)
- `lib/i18n.ts` — the EN/VI copy dictionary consumed by both route groups (**the Vietnamese copy should be reviewed by a native speaker before launch**)
- `lib/products.ts` — typed product catalog (single source of truth for both locales)
- `lib/cart-store.ts` — Zustand cart store, persisted to `localStorage`
- `app/api/wholesale/route.ts` — Zod-validated wholesale form handler, sends via Resend

## ERP (`/admin`)

An internal operations system (Vietnamese UI) for running the business, behind a password (`ADMIN_PASSWORD`, enforced by `proxy.ts` and re-checked in `app/admin/(erp)/layout.tsx`).

| Module | Route | What it does |
| --- | --- | --- |
| Tổng quan | `/admin` | Revenue, gross/net profit, cash, receivables/payables, 6-month revenue chart, sales by channel, pending orders, low-stock alerts |
| Đơn hàng | `/admin/orders` | Orders from website / store / Shopee / TikTok / B2B; draft → confirmed → shipping → completed / cancelled; confirming deducts stock, cancelling returns it; receipts, printable order, CSV export |
| Khách hàng | `/admin/customers` | Retail, cafés, wholesale and agents with purchase history, average order value and outstanding balance |
| Kho & sản xuất | `/admin/inventory` | Finished goods and materials, weighted-average cost, reorder points, stock card per item, roasting/packing production orders driven by a bill of materials, stock counts/adjustments |
| Mua hàng | `/admin/purchases` | Suppliers, purchase orders, goods receipt (updates cost), supplier payments |
| Tài chính | `/admin/finance` | Cash/bank/e-wallet book, receipts & payments, internal transfers, AR aging, AP, monthly cash-flow statement |
| Kế toán | `/admin/accounting` | Double-entry general ledger generated automatically from the documents above (simplified TT133 chart of accounts): P&L, balance sheet, trial balance, general journal, account ledger, CSV export |
| Cài đặt | `/admin/settings` | Company info, cash accounts and opening balances, JSON backup/restore, reset to demo or blank data |

Code lives in `lib/erp/*` (domain model, pure business operations in `ops.ts`, ledger in `ledger.ts`, demo seed in `seed.ts`) and `components/erp/*` (UI).

### Storage

- **Shared mode (`DATABASE_URL` set, recommended):** all data lives in PostgreSQL (`lib/erp/db.ts`). The dataset is a single versioned JSONB document; every change is a typed command (`lib/erp/commands.ts`) sent to a Server Action (`app/admin/erp-actions.ts`), which locks the row, applies the command to the *latest* data using the same rules as the UI (`lib/erp/ops.ts`), and saves it in one transaction. Concurrent users can't overwrite each other, and checks such as stock levels always run against current data. Other users' changes reach each browser within ~15 s (and on window focus).
  - `erp_log` records who did what. The name is the one typed at login, since everyone shares one password.
  - `erp_snapshot` keeps the previous dataset before every reset/restore (last 50), restorable from *Cài đặt*.
  - Setup on Vercel: add a Postgres database (e.g. Neon from the Vercel Marketplace), make sure `DATABASE_URL` is available to the project, and redeploy. Tables are created automatically on first request. Then open *Cài đặt*: if a browser still holds data from browser-only mode, an **Đưa lên database** button moves it up. Alternatively restore a `.json` backup.
- **Browser-only mode (no `DATABASE_URL`):** data lives in that browser's `localStorage`. Each device has its own copy and clearing browser data deletes it. This mode is for local development and demos.

On first open in browser-only mode the ERP loads about 6 months of fictional demo data; a fresh database starts empty (demo data can be loaded from *Cài đặt*).

## Website ↔ ERP (shop + checkout)

With `DATABASE_URL` set, the storefront and the ERP share one source of truth:

- **Products:** each finished item in the ERP can be linked to a storefront product (*Kho & sản xuất → sửa mặt hàng → Sản phẩm trên website*). The website shows the ERP's selling price. Unticking *Đang kinh doanh* hides the product from listings. When stock runs out the product shows as sold out, unless *Cài đặt → Cửa hàng online → Cho đặt cả khi hết hàng* is on. Images, copy and translations still live in `lib/products.ts` + `lib/i18n.ts`.
- **Freshness:** storefront pages read the catalog through `unstable_cache` (tag `erp-catalog`, `lib/storefront/catalog.ts`), and every ERP change revalidates that tag. `/checkout` always reads the database directly, so buyers see exactly what they will pay.
- **Checkout** (`/checkout`, `/vi/checkout`, `/zh/checkout`): the buyer enters name, phone, address and an optional email, then picks COD or bank transfer. `app/checkout-actions.ts` validates the input. `placeWebOrder` (`lib/erp/ops.ts`) then runs inside the ERP's locked transaction and re-prices everything from the ERP:
  - It refuses the order if stock is short or the total the buyer saw has changed.
  - It matches the buyer to an existing customer by phone (then email), or creates a new one.
  - It creates a **draft** order on the *Website* channel, which reserves the stock until staff confirm it in the ERP.
  - A notification email goes to *Cài đặt → Cửa hàng online → Email* (or the contact email) when `RESEND_API_KEY` is set.
- **Settings:** shipping fee, free-shipping threshold, bank transfer details and the on/off switch for online orders are in *ERP → Cài đặt → Cửa hàng online*.
- **Without `DATABASE_URL`:** the site falls back to the static prices in `lib/products.ts`, and the checkout button shows the "email us to order" notice.

An online payment provider (VNPay, MoMo, Stripe…) would hook in after `placeOrder` creates the order.

## Placeholder assets

`public/assets/*` (farm photography, product renders) and the favicon are procedurally generated brand-colored placeholders (see `scripts/gen-assets.mjs`), standing in until real photography and product renders are supplied. Swap the files in `public/assets/` and re-run `next build` — no code changes needed.

## Scripts

- `npm run dev` / `npm run build` / `npm run start` / `npm run lint`
- `node scripts/gen-assets.mjs` — regenerates the placeholder imagery
- `node scripts/smoke-test.mjs` — Playwright smoke test of the golden paths (add to cart, cart drawer, quantity stepper, VI locale, mobile menu); requires `npm install --no-save playwright` first, not part of the build

## Deploying

Deployed on Vercel. See the project's deployment notes for the exact DNS records and environment variable setup for the production domain.
