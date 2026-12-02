import "server-only";
import postgres from "postgres";
import { applyCommand, DESTRUCTIVE, type Command } from "./commands";
import { ErpError } from "./ops";
import { blankData } from "./seed";
import type { ErpData } from "./types";

/**
 * Shared storage in PostgreSQL.
 *
 * The whole ERP dataset is one JSONB document (erp_state, single row) guarded
 * by a version number. Every change runs as a transaction that locks the row
 * (SELECT … FOR UPDATE), applies the command to the *latest* data, and writes
 * it back — so concurrent users never overwrite each other and business rules
 * (stock checks, payment limits) are always evaluated against current data.
 * Each change is recorded in erp_log; destructive changes (reset/import) keep
 * a snapshot of the previous dataset in erp_snapshot.
 */

export function dbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

const globalForDb = globalThis as unknown as { __erpSql?: postgres.Sql; __erpSchema?: Promise<void> };

function sql(): postgres.Sql {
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

export const SCHEMA_SQL = `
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
);
`;

/** Create tables and the single state row once per server process. */
function ensureSchema(): Promise<void> {
  globalForDb.__erpSchema ??= sql()
    .unsafe(SCHEMA_SQL)
    .then(() => sql()`insert into erp_state (id, version, data) values (1, 0, ${sql().json(blankData(today()) as never)}) on conflict (id) do nothing`)
    .then(() => undefined)
    .catch((e) => {
      globalForDb.__erpSchema = undefined; // retry on next call
      throw e;
    });
  return globalForDb.__erpSchema;
}

function today(): string {
  // Business day in Vietnam, regardless of server time zone.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

export interface StateRow {
  version: number;
  data: ErpData;
  updatedAt: string;
  updatedBy: string;
}

export async function readState(): Promise<StateRow> {
  await ensureSchema();
  const [row] = await sql()<{ version: number; data: ErpData; updated_at: Date; updated_by: string }[]>`
    select version, data, updated_at, updated_by from erp_state where id = 1`;
  return { version: row.version, data: row.data, updatedAt: row.updated_at.toISOString(), updatedBy: row.updated_by };
}

export async function readVersion(): Promise<{ version: number; updatedBy: string }> {
  await ensureSchema();
  const [row] = await sql()<{ version: number; updated_by: string }[]>`select version, updated_by from erp_state where id = 1`;
  return { version: row?.version ?? 0, updatedBy: row?.updated_by ?? "" };
}

export type ExecOutcome =
  | { ok: true; version: number; data: ErpData; createdId?: string }
  | { ok: false; error: string };

export async function executeCommand(cmd: Command, actor: string): Promise<ExecOutcome> {
  await ensureSchema();
  try {
    return await sql().begin(async (tx) => {
      const [row] = await tx<{ version: number; data: ErpData }[]>`
        select version, data from erp_state where id = 1 for update`;
      const result = applyCommand(row.data, cmd);
      const version = row.version + 1;
      if (DESTRUCTIVE.includes(cmd.type)) {
        await tx`insert into erp_snapshot (actor, reason, version, data)
                 values (${actor}, ${result.summary}, ${row.version}, ${tx.json(row.data as never)})`;
        // Keep the 50 most recent snapshots.
        await tx`delete from erp_snapshot where id not in (select id from erp_snapshot order by id desc limit 50)`;
      }
      await tx`update erp_state
               set version = ${version}, data = ${tx.json(result.data as never)}, updated_at = now(), updated_by = ${actor}
               where id = 1`;
      await tx`insert into erp_log (actor, type, summary, version)
               values (${actor}, ${cmd.type}, ${result.summary}, ${version})`;
      return { ok: true as const, version, data: result.data, createdId: result.createdId };
    });
  } catch (e) {
    if (e instanceof ErpError) return { ok: false, error: e.message };
    throw e;
  }
}

export interface LogEntry {
  id: string;
  at: string;
  actor: string;
  type: string;
  summary: string;
  version: number;
}

export async function readLog(limit = 200): Promise<LogEntry[]> {
  await ensureSchema();
  const rows = await sql()<{ id: string; at: Date; actor: string; type: string; summary: string; version: number }[]>`
    select id, at, actor, type, summary, version from erp_log order by id desc limit ${limit}`;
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
  const [row] = await sql()<{ data: ErpData }[]>`select data from erp_snapshot where id = ${id}`;
  return row?.data ?? null;
}
