import "server-only";
import postgres from "postgres";
import { applyCommand, DESTRUCTIVE, stampSigner, type Command } from "./commands";
import { assemble, COLLECTIONS, diffData, metaOf, type Collection, type Delta, type ErpMeta, type ErpRecord } from "./delta";
import { ErpError } from "./ops";
import { commandDenial, type Role } from "./permissions";
import { blankData } from "./seed";
import { defaultWebProducts, mergeSizeProducts } from "./web";
import type { ErpData, WebProduct } from "./types";

/**
 * Shared storage in PostgreSQL.
 *
 * Each collection (orders, stock moves, vouchers…) is its own table with one
 * row per record: the record as JSONB plus generated columns (code, date,
 * status…) for SQL queries and indexes. Small settings (company, store,
 * counters, period lock) live in erp_meta, together with the dataset version.
 *
 * A change runs as one transaction: lock erp_meta (SELECT … FOR UPDATE), apply
 * the command to the latest data with the same rules the UI uses (ops.ts),
 * write only the rows that changed, stamped with the new version, and bump the
 * version. So concurrent users never overwrite each other, rules (stock,
 * payment limits, period lock, permissions) always see current data, and
 * browsers can fetch "rows changed since version N" instead of everything.
 *
 * Each server instance keeps the latest dataset in memory, keyed by version:
 * while nobody else has written, a command reads nothing but the version row.
 *
 * erp_log records who did what (and the command itself); destructive changes
 * (reset/import/restore) keep a full snapshot of the previous dataset in
 * erp_snapshot. The pre-2027 single-document table erp_state is migrated
 * once and then left untouched as a backup.
 */

export function dbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

const globalForDb = globalThis as unknown as {
  __erpSql?: Sql;
  __erpSchema?: Promise<void>;
  __erpCache?: { version: number; data: ErpData };
};

export function sql(): Sql {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  globalForDb.__erpSql ??= postgres(process.env.DATABASE_URL, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 15,
    // Works with transaction-mode poolers (Neon/Supabase pooled URLs).
    prepare: false,
    onnotice: () => {},
  });
  return globalForDb.__erpSql;
}

/** Table per collection, with the record fields exposed as SQL columns. */
const TABLES: Record<Collection, { table: string; columns: Record<string, string> }> = {
  items: { table: "erp_items", columns: { sku: "sku", kind: "kind", product_slug: "productSlug" } },
  stockMoves: { table: "erp_stock_moves", columns: { item_id: "itemId", date: "date", kind: "kind", ref_id: "refId" } },
  customers: { table: "erp_customers", columns: { code: "code", name: "name", phone: "phone", email: "email", type: "type" } },
  orders: { table: "erp_orders", columns: { code: "code", date: "date", customer_id: "customerId", channel: "channel", status: "status" } },
  suppliers: { table: "erp_suppliers", columns: { code: "code", name: "name" } },
  purchases: { table: "erp_purchases", columns: { code: "code", date: "date", supplier_id: "supplierId", status: "status" } },
  production: { table: "erp_production", columns: { code: "code", date: "date", output_item_id: "outputItemId" } },
  adjustments: { table: "erp_adjustments", columns: { code: "code", date: "date", item_id: "itemId" } },
  cashAccounts: { table: "erp_cash_accounts", columns: { name: "name", kind: "kind" } },
  vouchers: { table: "erp_vouchers", columns: { code: "code", date: "date", account_id: "accountId", category: "category", ref_id: "refId" } },
  journalVouchers: { table: "erp_journal_vouchers", columns: { code: "code", date: "date", status: "status" } },
  expenseClaims: { table: "erp_expense_claims", columns: { code: "code", date: "date", status: "status", employee: "employee" } },
  lots: { table: "erp_lots", columns: { code: "code", date: "date", item_id: "itemId", qc_status: "qcStatus", expiry: "expiry" } },
  qcChecks: { table: "erp_qc_checks", columns: { code: "code", date: "date", lot_id: "lotId", result: "result" } },
  webProducts: { table: "erp_web_products", columns: { slug: "slug" } },
};

const INDEXED = new Set(["slug", "date", "item_id", "ref_id", "customer_id", "status", "code", "phone", "account_id", "supplier_id", "lot_id", "qc_status"]);

function collectionDDL(c: Collection): string {
  const { table, columns } = TABLES[c];
  const generated = Object.entries(columns).map(
    ([col, key]) => `  ${col} text generated always as (data->>'${key}') stored`
  );
  const indexes = Object.keys(columns)
    .filter((col) => INDEXED.has(col))
    .map((col) => `create index if not exists ${table}_${col}_idx on ${table} (${col});`);
  return `
create table if not exists ${table} (
  seq     bigint generated always as identity,
  id      text primary key,
  version integer not null,
  deleted boolean not null default false,
  data    jsonb   not null,
${generated.join(",\n")}
);
create index if not exists ${table}_seq_idx on ${table} (seq);
create index if not exists ${table}_version_idx on ${table} (version);
${indexes.join("\n")}`;
}

function today(): string {
  // Business day in Vietnam, regardless of server time zone.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

interface Migration {
  id: string;
  run: (tx: Tx) => Promise<void>;
}

/** Collections that existed when migration 002 ran; later ones get their own migration. */
const V2_COLLECTIONS: Collection[] = [
  "items", "stockMoves", "customers", "orders", "suppliers", "purchases", "production", "adjustments", "cashAccounts", "vouchers",
];

const MIGRATIONS: Migration[] = [
  {
    // The original single-document schema (kept so older databases and fresh ones line up).
    id: "001_document",
    run: async (tx) => {
      await tx.unsafe(`
create table if not exists erp_state (
  id         smallint primary key default 1 check (id = 1),
  version    integer     not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  updated_by text        not null default ''
);
create table if not exists erp_log (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  actor   text        not null,
  type    text        not null,
  summary text        not null,
  version integer     not null
);
create index if not exists erp_log_at_idx on erp_log (at desc);
create table if not exists erp_snapshot (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  actor   text        not null,
  reason  text        not null,
  version integer     not null,
  data    jsonb       not null
);`);
    },
  },
  {
    // One table per collection; move the existing document into it.
    id: "002_rows",
    run: async (tx) => {
      await tx.unsafe(`
create table if not exists erp_meta (
  id            smallint    primary key default 1 check (id = 1),
  version       integer     not null,
  reset_version integer     not null,
  meta          jsonb       not null,
  updated_at    timestamptz not null default now(),
  updated_by    text        not null default ''
);
${V2_COLLECTIONS.map(collectionDDL).join("\n")}
alter table erp_log add column if not exists user_id text;
alter table erp_log add column if not exists role text;
alter table erp_log add column if not exists payload jsonb;`);
      const [legacy] = await tx<{ version: number; data: ErpData }[]>`select version, data from erp_state where id = 1`;
      const data = legacy ? withCollections(legacy.data) : blankData(today());
      const version = legacy?.version ?? 0;
      let rows = 0;
      for (const c of V2_COLLECTIONS) {
        const list = data[c] as unknown as ErpRecord[];
        rows += list.length;
        await writeRows(tx, c, list, version);
      }
      await tx`insert into erp_meta (id, version, reset_version, meta, updated_by)
               values (1, ${version}, ${version}, ${tx.json(metaOf(data) as never)}, 'Hệ thống')`;
      if (legacy)
        await tx`insert into erp_log (actor, type, summary, version)
                 values ('Hệ thống', 'migrate', ${`Chuyển dữ liệu sang lưu trữ theo bảng (${rows} dòng)`}, ${version})`;
    },
  },
  {
    id: "003_users",
    run: async (tx) => {
      await tx.unsafe(`
create table if not exists erp_users (
  id            text        primary key,
  email         text        not null unique,
  name          text        not null,
  role          text        not null,
  password_hash text        not null,
  active        boolean     not null default true,
  failed_logins integer     not null default 0,
  locked_until  timestamptz,
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);
create table if not exists erp_sessions (
  token_hash text        primary key,
  user_id    text        not null references erp_users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists erp_sessions_user_idx on erp_sessions (user_id);`);
    },
  },
  {
    // Phase 1: lots (lô hàng) and QC inspections.
    id: "004_lots_qc",
    run: async (tx) => {
      await tx.unsafe(`${collectionDDL("lots")}\n${collectionDDL("qcChecks")}`);
      // A single-document database migrated in this same run may already hold them.
      const [legacy] = await tx<{ version: number; data: Partial<ErpData> }[]>`
        select version, data from erp_state where id = 1 and exists (select 1 from erp_meta where version = erp_state.version)`;
      for (const c of ["lots", "qcChecks"] as const) {
        const list = legacy?.data[c];
        if (Array.isArray(list) && list.length) await writeRows(tx, c, list as unknown as ErpRecord[], legacy.version);
      }
    },
  },
  {
    // Admin → Website: editable product pages, seeded with the products that shipped
    // with the site; uploaded images live in erp_media (served at /media/<id>.webp).
    id: "005_web_products",
    run: async (tx) => {
      await tx.unsafe(`${collectionDDL("webProducts")}
create table if not exists erp_media (
  id          text        primary key,
  mime        text        not null,
  width       integer     not null,
  height      integer     not null,
  size        integer     not null,
  bytes       bytea       not null,
  name        text        not null default '',
  created_at  timestamptz not null default now(),
  created_by  text        not null default ''
);`);
      const [m] = await tx<{ version: number }[]>`select version from erp_meta where id = 1`;
      await writeRows(tx, "webProducts", defaultWebProducts() as unknown as ErpRecord[], m?.version ?? 0);
    },
  },
  {
    // Sizes: the 250g / 500g / 1kg pages of a coffee become one product with a size
    // choice (and a grind choice). The ERP items keep their links: each size's key
    // is the old page's slug. Bumps the version so open browsers pick it up.
    id: "006_web_product_sizes",
    run: async (tx) => {
      const rows = await tx<{ data: WebProduct }[]>`select data from erp_web_products where not deleted order by seq`;
      const { upsert, remove } = mergeSizeProducts(rows.map((r) => r.data));
      if (!upsert.length) return;
      const [m] = await tx<{ version: number }[]>`update erp_meta set version = version + 1, updated_at = now() where id = 1 returning version`;
      const version = m?.version ?? 0;
      await writeRows(tx, "webProducts", upsert as unknown as ErpRecord[], version);
      await tombstone(tx, "webProducts", remove, version);
    },
  },
  {
    // Accounting phase A: phiếu kế toán khác (manual journal entries with approval).
    id: "007_journal_vouchers",
    run: async (tx) => {
      await tx.unsafe(collectionDDL("journalVouchers"));
    },
  },
  {
    // Đề nghị thanh toán / hoàn ứng (expenses paid from someone's own pocket, advances).
    id: "008_expense_claims",
    run: async (tx) => {
      await tx.unsafe(collectionDDL("expenseClaims"));
    },
  },
];

/** Older datasets may lack collections added later. */
function withCollections(data: ErpData): ErpData {
  const out = { ...data } as ErpData;
  for (const c of COLLECTIONS) if (!Array.isArray(out[c])) (out as unknown as Record<string, unknown>)[c] = [];
  return out;
}

/** Run pending migrations once per server process (serialized across processes by an advisory lock). */
export function ensureSchema(): Promise<void> {
  globalForDb.__erpSchema ??= sql()
    .begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(7240011)`;
      await tx.unsafe(`create table if not exists erp_migrations (id text primary key, at timestamptz not null default now())`);
      const done = new Set((await tx<{ id: string }[]>`select id from erp_migrations`).map((r) => r.id));
      for (const m of MIGRATIONS) {
        if (done.has(m.id)) continue;
        await m.run(tx);
        await tx`insert into erp_migrations (id) values (${m.id})`;
      }
    })
    .then(() => undefined)
    .catch((e) => {
      globalForDb.__erpSchema = undefined; // retry on next call
      throw e;
    });
  return globalForDb.__erpSchema;
}

/* ------------------------------------------------------------------ rows */

async function writeRows(tx: Tx, c: Collection, rows: ErpRecord[], version: number) {
  if (!rows.length) return;
  // One row per id (a duplicate would make ON CONFLICT fail); the last copy wins.
  const unique = [...new Map(rows.map((r) => [r.id, r])).values()];
  const CHUNK = 5000;
  for (let i = 0; i < unique.length; i += CHUNK) {
    const chunk = unique.slice(i, i + CHUNK).map((r) => ({ id: r.id, data: r }));
    await tx`
      insert into ${tx(TABLES[c].table)} (id, version, data)
      select x.id, ${version}, x.data from jsonb_to_recordset(${tx.json(chunk as never)}::jsonb) as x(id text, data jsonb)
      on conflict (id) do update set version = excluded.version, deleted = false, data = excluded.data`;
  }
}

async function tombstone(tx: Tx, c: Collection, ids: string[], version: number) {
  if (!ids.length) return;
  await tx`update ${tx(TABLES[c].table)} set deleted = true, version = ${version} where id = any(${tx.array(ids)}::text[])`;
}

async function loadData(tx: Tx | Sql, meta: ErpMeta): Promise<ErpData> {
  const rows = {} as Record<Collection, unknown[]>;
  for (const c of COLLECTIONS) {
    const r = await tx<{ data: unknown }[]>`select data from ${tx(TABLES[c].table)} where not deleted order by seq`;
    rows[c] = r.map((x) => x.data);
  }
  return assemble(meta, rows);
}

interface MetaRow {
  version: number;
  reset_version: number;
  meta: ErpMeta;
  updated_at: Date;
  updated_by: string;
}

function cached(version: number): ErpData | null {
  const c = globalForDb.__erpCache;
  return c && c.version === version ? c.data : null;
}

function remember(version: number, data: ErpData) {
  const c = globalForDb.__erpCache;
  if (!c || c.version <= version) globalForDb.__erpCache = { version, data };
}

/* ------------------------------------------------------------------ reads */

export interface StateRow {
  version: number;
  data: ErpData;
  updatedAt: string;
  updatedBy: string;
}

/** The whole current dataset (from this instance's memory when it is up to date). */
export async function readState(): Promise<StateRow> {
  await ensureSchema();
  const [head] = await sql()<MetaRow[]>`select version, reset_version, meta, updated_at, updated_by from erp_meta where id = 1`;
  const hit = cached(head.version);
  if (hit) return { version: head.version, data: hit, updatedAt: head.updated_at.toISOString(), updatedBy: head.updated_by };
  // A consistent snapshot of every table, even if someone writes meanwhile.
  return sql().begin("isolation level repeatable read read only", async (tx) => {
    const [m] = await tx<MetaRow[]>`select version, reset_version, meta, updated_at, updated_by from erp_meta where id = 1`;
    const data = await loadData(tx, m.meta);
    remember(m.version, data);
    return { version: m.version, data, updatedAt: m.updated_at.toISOString(), updatedBy: m.updated_by };
  }) as Promise<StateRow>;
}

/**
 * What changed since `since` (a version the caller holds), or null when
 * nothing did. After a reset/restore, or for an unknown version, the delta
 * carries the full dataset.
 */
export async function readChanges(since: number): Promise<{ version: number; delta: Delta } | null> {
  await ensureSchema();
  const [head] = await sql()<{ version: number; reset_version: number }[]>`select version, reset_version from erp_meta where id = 1`;
  if (head.version === since) return null;
  if (since < head.reset_version || since > head.version) {
    const { version, data } = await readState();
    return { version, delta: { full: data, upsert: {}, remove: {} } };
  }
  return sql().begin("isolation level repeatable read read only", async (tx) => {
    const [m] = await tx<MetaRow[]>`select version, reset_version, meta from erp_meta where id = 1`;
    if (since < m.reset_version) return { version: m.version, delta: { full: await loadData(tx, m.meta), upsert: {}, remove: {} } };
    const delta: Delta = { meta: m.meta, upsert: {}, remove: {} };
    for (const c of COLLECTIONS) {
      const rows = await tx<{ id: string; deleted: boolean; data: ErpRecord }[]>`
        select id, deleted, data from ${tx(TABLES[c].table)} where version > ${since} order by seq`;
      const upsert = rows.filter((r) => !r.deleted).map((r) => r.data);
      const remove = rows.filter((r) => r.deleted).map((r) => r.id);
      if (upsert.length) delta.upsert[c] = upsert;
      if (remove.length) delta.remove[c] = remove;
    }
    return { version: m.version, delta };
  }) as Promise<{ version: number; delta: Delta }>;
}

/* ----------------------------------------------------------------- writes */

/** Who is making a change. "system" is the website checkout. */
export interface Actor {
  id?: string;
  name: string;
  role: Role | "system";
}

export type ExecOutcome =
  | { ok: true; version: number; delta: Delta; createdId?: string }
  | { ok: false; error: string };

/** Commands whose payload is too large or too sensitive for the activity log. */
const NO_PAYLOAD: Command["type"][] = ["import", "reset"];

export async function executeCommand(input: Command, actor: Actor): Promise<ExecOutcome> {
  await ensureSchema();
  // Signatures (who prepared/approved) come from the session, never from the browser.
  const cmd = stampSigner(input, { id: actor.id, name: actor.name }, new Date().toISOString());
  try {
    const out = await sql().begin(async (tx) => {
      const [m] = await tx<MetaRow[]>`select version, reset_version, meta from erp_meta where id = 1 for update`;
      const data = cached(m.version) ?? (await loadData(tx, m.meta));

      const denied =
        actor.role === "system"
          ? cmd.type === "placeWebOrder" ? null : "Thao tác không hợp lệ."
          : commandDenial(actor.role, cmd, data);
      if (denied) throw new ErpError(denied);

      const result = applyCommand(data, cmd);
      const version = m.version + 1;
      let delta: Delta;
      let resetVersion = m.reset_version;

      if (DESTRUCTIVE.includes(cmd.type)) {
        await tx`insert into erp_snapshot (actor, reason, version, data)
                 values (${actor.name}, ${result.summary}, ${m.version}, ${tx.json(data as never)})`;
        // Keep the 50 most recent snapshots.
        await tx`delete from erp_snapshot where id not in (select id from erp_snapshot order by id desc limit 50)`;
        const next = withCollections(result.data);
        for (const c of COLLECTIONS) {
          await tx`delete from ${tx(TABLES[c].table)}`;
          await writeRows(tx, c, next[c] as unknown as ErpRecord[], version);
        }
        resetVersion = version;
        delta = { full: next, upsert: {}, remove: {} };
        result.data = next;
      } else {
        delta = diffData(data, result.data);
        for (const c of COLLECTIONS) {
          await writeRows(tx, c, delta.upsert[c] ?? [], version);
          await tombstone(tx, c, delta.remove[c] ?? [], version);
        }
      }

      await tx`update erp_meta
               set version = ${version}, reset_version = ${resetVersion}, meta = ${tx.json(metaOf(result.data) as never)},
                   updated_at = now(), updated_by = ${actor.name}
               where id = 1`;
      await tx`insert into erp_log (actor, user_id, role, type, summary, version, payload)
               values (${actor.name}, ${actor.id ?? null}, ${actor.role}, ${cmd.type}, ${result.summary}, ${version},
                       ${NO_PAYLOAD.includes(cmd.type) ? null : tx.json(cmd as never)})`;
      return { version, delta, data: result.data, createdId: result.createdId };
    });
    // Only after the commit succeeded.
    remember(out.version, out.data);
    return { ok: true, version: out.version, delta: out.delta, createdId: out.createdId };
  } catch (e) {
    if (e instanceof ErpError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Record something that changes no business data (user management, sign-ins) in the activity log. */
export async function logEvent(actor: Actor, type: string, summary: string): Promise<void> {
  await ensureSchema();
  await sql()`insert into erp_log (actor, user_id, role, type, summary, version)
              select ${actor.name}, ${actor.id ?? null}, ${actor.role}, ${type}, ${summary}, version from erp_meta where id = 1`;
}

/* -------------------------------------------------------- log & snapshots */

export interface LogEntry {
  id: string;
  at: string;
  actor: string;
  role: string | null;
  type: string;
  summary: string;
  version: number;
}

export async function readLog(limit = 200): Promise<LogEntry[]> {
  await ensureSchema();
  const rows = await sql()<{ id: string; at: Date; actor: string; role: string | null; type: string; summary: string; version: number }[]>`
    select id, at, actor, role, type, summary, version from erp_log order by id desc limit ${limit}`;
  return rows.map((r) => ({ ...r, id: String(r.id), at: r.at.toISOString() }));
}

export interface SnapshotInfo {
  id: string;
  at: string;
  actor: string;
  reason: string;
  version: number;
}

export async function readSnapshots(): Promise<SnapshotInfo[]> {
  await ensureSchema();
  const rows = await sql()<{ id: string; at: Date; actor: string; reason: string; version: number }[]>`
    select id, at, actor, reason, version from erp_snapshot order by id desc limit 30`;
  return rows.map((r) => ({ ...r, id: String(r.id), at: r.at.toISOString() }));
}

export async function readSnapshotData(id: string): Promise<ErpData | null> {
  await ensureSchema();
  if (!/^\d+$/.test(id)) return null;
  const [row] = await sql()<{ data: ErpData }[]>`select data from erp_snapshot where id = ${id}`;
  return row?.data ?? null;
}

/** Test helper: forget the in-memory dataset and the schema check, as a new server instance would. */
export function resetProcessCache() {
  globalForDb.__erpCache = undefined;
  globalForDb.__erpSchema = undefined;
}
