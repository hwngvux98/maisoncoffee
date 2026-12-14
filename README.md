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
| `ADMIN_PASSWORD` | `/admin` ERP (first setup / recovery) | Shared password that signs in as an administrator **only until the first admin account exists** (or always, without `DATABASE_URL`). Dev falls back to `maison-admin`. |
| `ADMIN_RECOVERY` | `/admin` ERP | Set to `1` temporarily to re-enable the `ADMIN_PASSWORD` sign-in, e.g. if the only admin lost their password. Remove it afterwards. |
| `NEXT_PUBLIC_SITE_URL` | SEO metadata, sitemap, JSON-LD | Falls back to `https://maisoncoffeevn.com`, the production domain. |

## Structure

- `app/(en)/*` — English routes (`/`, `/shop`, `/shop/[slug]`, `/cart`)
- `app/(en)/export`, `app/vi/export`, `app/zh/export` — Export & Wholesale (B2B) page; copy in `lib/export-copy.ts`, UI in `components/export/*`, inquiry form posts to `/api/wholesale`
- `app/vi/*` — Vietnamese routes (`/vi`, `/vi/shop`, `/vi/shop/[slug]`, `/vi/cart`)
- `lib/i18n.ts` — the EN/VI copy dictionary consumed by both route groups (**the Vietnamese copy should be reviewed by a native speaker before launch**)
- `lib/products.ts` — the original product catalog: seeds the ERP's website products (*Website* in `/admin`) and is the fallback when there is no database
- `lib/cart-store.ts` — Zustand cart store, persisted to `localStorage`
- `app/api/wholesale/route.ts` — Zod-validated wholesale form handler, sends via Resend

## ERP (`/admin`)

An internal operations system (Vietnamese UI) for running the business. Staff sign in with their own account (email + password) and see only what their role allows.

| Module | Route | What it does |
| --- | --- | --- |
| Tổng quan | `/admin` | Revenue, gross/net profit, cash, receivables/payables, 6-month revenue chart, sales by channel, pending orders, low-stock alerts |
| Đơn hàng | `/admin/orders` | Orders from website / store / Shopee / TikTok / B2B; draft → confirmed → shipping → completed / cancelled; confirming deducts stock, cancelling returns it; receipts, printable order, CSV export |
| Khách hàng | `/admin/customers` | Retail, cafés, wholesale and agents with purchase history, average order value and outstanding balance |
| Kho | `/admin/inventory` | Finished goods, roasted bulk coffee (semi-finished) and materials, weighted-average cost, reorder points, sellable (QC-passed, unexpired) stock, stock card per item with lots, stock counts/adjustments per lot |
| Sản xuất & QC | `/admin/production` | Lots with expiry (FEFO), roast batches (green → roasted, actual yield and loss, machine/profile/roaster), packing by bill of materials, QC inspections (green / roast / pack) with pass–hold–reject, 60 × 40 mm lot labels with a QR code, traceability from any lot back to the green coffee and supplier and forward to the customers who bought it |
| Mua hàng | `/admin/purchases` | Suppliers, purchase orders, goods receipt (updates cost), supplier payments |
| Tài chính | `/admin/finance` | Cash/bank/e-wallet book, receipts & payments, internal transfers, AR aging, AP, monthly cash-flow statement |
| Kế toán | `/admin/accounting` | Double-entry general ledger generated automatically from the documents above (simplified TT133 chart of accounts): P&L, balance sheet, trial balance, general journal, account ledger, CSV export |
| Website | `/admin/website` | Storefront products: add, edit, duplicate, hide/show, reorder and delete; name, variant, badge, flavor notes, specs, brewing guides; sizes (250g / 500g / 1kg on one page, each its own ERP item with its own price and stock) and grind choices (whole bean, filter, cold brew, espresso — recorded on the order line, not on stock); image upload (resized to ≤2000px WebP and stored in Postgres, served at `/media/<id>.webp`) and a library of existing images; link to the ERP item that sets price and stock. Saving refreshes `/shop` immediately. *Ảnh các trang* (`/admin/website/images`): add, replace, reorder and remove the photos on the home, export and brewing-guide pages and the WeChat QR, with descriptions per language; slots are listed in `lib/site-images.ts`, changes are stored in the ERP settings (`siteImages`), and untouched slots keep the images that ship with the site. Admin + Sale |
| Cài đặt | `/admin/settings` | Users & roles, company info, cash accounts and opening balances, period lock (khóa sổ), activity log, JSON backup/restore, reset to demo or blank data |
| Tài khoản | `/admin/account` | Own profile, role, password change |

### Users, roles and controls

- **Accounts** (`lib/erp/users.ts`): one per person, email + password (scrypt). Sessions are random tokens in an httpOnly cookie; only their SHA-256 is stored (`erp_sessions`, 7 days). 5 wrong passwords lock the account for 15 minutes. Deactivating a user, changing their role or resetting their password signs them out everywhere.
- **First setup:** sign in with `ADMIN_PASSWORD`, open *Cài đặt → Người dùng*, create your own **Quản trị** account. From then on the shared password stops working; you are sent to sign in with email and create the other accounts.
- **Roles** (`lib/erp/permissions.ts`): *Quản trị* (everything), *Sale* (customers, orders, order receipts), *Kế toán* (vouchers, transfers, cancelling vouchers, purchases & payables, books, period lock), *Kho & Sản xuất / QC* (goods receipt, production, stock counts, shipping status). Enforced on the server for every page (`lib/erp/session.ts#canAccess`) and every command (`commandDenial`, checked inside the database transaction); the UI hides what a role cannot use.
- **No deleting posted documents:** a cash voucher is cancelled with a reversing voucher on the cancellation date (*Hủy phiếu*, reason required); cancelling a confirmed order returns stock with `sale_reversal` moves and books the reversal on the cancellation date. Only drafts are deleted.
- **Period lock** (*khóa sổ*, `ErpData.lockedThrough`): nothing dated on or before the lock date can be created, changed or cancelled. Accountants can extend the lock; only an admin can reopen.
- **Activity log** (`erp_log`): who (account + role), what (one-line summary) and the exact command payload, plus sign-ins and user changes.

Code lives in `lib/erp/*` (domain model, pure business operations in `ops.ts`, ledger in `ledger.ts`, demo seed in `seed.ts`) and `components/erp/*` (UI).

### Storage

- **Shared mode (`DATABASE_URL` set, recommended):** all data lives in PostgreSQL (`lib/erp/db.ts`). Any Postgres works; on Vercel, add one from the Marketplace (e.g. Neon) — no other database or service is needed.
  - **One table per collection** (`erp_orders`, `erp_stock_moves`, `erp_vouchers`, `erp_lots`, `erp_qc_checks`, …): one row per record, the record as JSONB plus generated columns (code, date, status, customer…) with indexes for SQL queries and reporting. Settings, counters and the period lock live in `erp_meta` with the dataset **version**.
  - Every change is a typed command (`lib/erp/commands.ts`) sent to a Server Action (`app/admin/erp-actions.ts`). In one transaction it locks `erp_meta`, checks the user's permission, applies the command to the *latest* data with the same rules the UI uses (`lib/erp/ops.ts`), writes **only the rows that changed** (`lib/erp/delta.ts`), stamped with the new version, and logs it. Concurrent users can't overwrite each other, and stock levels, payment limits and the period lock are always checked against current data.
  - Each server instance keeps the latest dataset in memory, keyed by version, so a command normally reads nothing but the version row. Browsers fetch only the rows changed since the version they hold (~15 s polling and on window focus), and each command returns only its own changes.
  - Schema changes are versioned migrations (`erp_migrations`), run automatically on first request. Databases from before 2027 (the single-document `erp_state` table) are **migrated automatically** on first request and `erp_state` is left untouched as a backup.
  - `erp_snapshot` keeps the previous dataset before every reset/restore (last 50), restorable from *Cài đặt* (admin).
  - Setup on Vercel: add a Postgres database, make sure `DATABASE_URL` is available to the project, set `ADMIN_PASSWORD`, and redeploy. Then sign in with `ADMIN_PASSWORD` and create the admin account (see above). If a browser still holds data from browser-only mode, *Cài đặt* offers **Đưa lên database**; alternatively restore a `.json` backup.
- **Browser-only mode (no `DATABASE_URL`):** data lives in that browser's `localStorage`. Each device has its own copy and clearing browser data deletes it. No user accounts (the shared `ADMIN_PASSWORD` signs in as admin). This mode is for local development and demos.

On first open in browser-only mode the ERP loads about 6 months of fictional demo data; a fresh database starts empty (demo data can be loaded from *Cài đặt*).

## Website ↔ ERP (shop + checkout)

With `DATABASE_URL` set, the storefront and the ERP share one source of truth:

- **Products:** each finished item in the ERP can be linked to a storefront product (*Kho → sửa mặt hàng → Sản phẩm trên website*). The website shows the ERP's selling price. Unticking *Đang kinh doanh* hides the product from listings. When sellable stock runs out (for lot-tracked items: lots that passed QC and are not expired) the product shows as sold out, unless *Cài đặt → Cửa hàng online → Cho đặt cả khi hết hàng* is on. Product content and images are edited in *Website* (`/admin/website`, table `erp_web_products`, images in `erp_media`); a size is orderable when its product is published **and** the size is linked to an ERP item (`Item.productSlug` = the size's key, e.g. `whole-bean-250g`; old per-size URLs redirect to the product page with that size selected). Page chrome translations still live in `lib/i18n.ts`.
- **Freshness:** storefront pages read the catalog through `unstable_cache` (tag `erp-catalog`, `lib/storefront/catalog.ts`), and every ERP change revalidates that tag. `/checkout` always reads the database directly, so buyers see exactly what they will pay.
- **Checkout** (`/checkout`, `/vi/checkout`, `/zh/checkout`): the buyer enters name, phone, address and an optional email, then picks COD or bank transfer. `app/checkout-actions.ts` validates the input. `placeWebOrder` (`lib/erp/ops.ts`) then runs inside the ERP's locked transaction and re-prices everything from the ERP:
  - It refuses the order if stock is short or the total the buyer saw has changed.
  - It matches the buyer to an existing customer by phone (then email), or creates a new one.
  - It creates a **draft** order on the *Website* channel, which reserves the stock until staff confirm it in the ERP.
  - A notification email goes to *Cài đặt → Cửa hàng online → Email* (or the contact email) when `RESEND_API_KEY` is set.
- **Settings:** shipping fee, free-shipping threshold, bank transfer details and the on/off switch for online orders are in *ERP → Cài đặt → Cửa hàng online*.
- **Without `DATABASE_URL`:** the site falls back to the static prices in `lib/products.ts`, and the checkout button shows the "email us to order" notice.

An online payment provider (VNPay, MoMo, Stripe…) would hook in after `placeOrder` creates the order. Checkout runs commands as the `system` actor, which may only place website orders.

## Placeholder assets

`public/assets/*` (farm photography, product renders) and the favicon are procedurally generated brand-colored placeholders (see `scripts/gen-assets.mjs`), standing in until real photography and product renders are supplied. Swap the files in `public/assets/` and re-run `next build` — no code changes needed.

## Scripts

- `npm run dev` / `npm run build` / `npm run start` / `npm run lint`
- `node scripts/gen-assets.mjs` — regenerates the placeholder imagery
- `npm test` — unit tests (Vitest, `tests/`): business rules, ledger, permissions, row deltas. Set `TEST_DATABASE_URL` to a **throwaway** PostgreSQL database to also run the database tests (`tests/db.test.ts`: migration, concurrency, change feed, users and sessions); they drop every table in it.
- `npm run typecheck`
- CI (`.github/workflows/ci.yml`) runs lint, typecheck, all tests against PostgreSQL 16, and the build on every push and pull request.
- `node scripts/smoke-test.mjs` — Playwright smoke test of the golden paths (add to cart, cart drawer, quantity stepper, VI locale, mobile menu); requires `npm install --no-save playwright` first, not part of the build

## Deploying

Deployed on Vercel. See the project's deployment notes for the exact DNS records and environment variable setup for the production domain.
