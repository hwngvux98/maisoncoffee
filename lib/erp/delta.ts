/**
 * Row-level changes between two versions of the dataset.
 *
 * The database stores each collection as rows (one per record) and the small
 * "meta" fields (company, settings, counters…) as one document. A command is
 * still applied to the whole dataset by the pure rules in ops.ts, then
 * `diffData` works out which rows changed so the server writes only those and
 * browsers download only those (`applyDelta`). Pure functions, shared by the
 * server and the browser.
 */
import type { ErpData } from "./types";

export const COLLECTIONS = [
  "items",
  "stockMoves",
  "customers",
  "orders",
  "suppliers",
  "purchases",
  "production",
  "adjustments",
  "cashAccounts",
  "vouchers",
  "journalVouchers",
  "expenseClaims",
  "lots",
  "qcChecks",
  "webProducts",
] as const;

export type Collection = (typeof COLLECTIONS)[number];

export type ErpRecord = { id: string } & Record<string, unknown>;

/** Everything in ErpData that is not a collection of records. */
export type ErpMeta = Omit<ErpData, Collection>;

export interface Delta {
  /** The dataset was replaced (reset, restore): load this instead of patching. */
  full?: ErpData;
  meta?: ErpMeta;
  upsert: Partial<Record<Collection, ErpRecord[]>>;
  remove: Partial<Record<Collection, string[]>>;
}

export function metaOf(data: ErpData): ErpMeta {
  const meta = { ...data } as Partial<ErpData>;
  for (const c of COLLECTIONS) delete meta[c];
  return meta as ErpMeta;
}

export function assemble(meta: ErpMeta, rows: Record<Collection, unknown[]>): ErpData {
  return { ...meta, ...rows } as ErpData;
}

export function isEmptyDelta(d: Delta): boolean {
  return !d.full && !d.meta && Object.keys(d.upsert).length === 0 && Object.keys(d.remove).length === 0;
}

function same(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

function diffList(prev: ErpRecord[], next: ErpRecord[]): { upsert: ErpRecord[]; remove: string[] } {
  if (prev === next) return { upsert: [], remove: [] };
  // Fast path: the rules in ops.ts mostly append, keeping earlier records as the same objects.
  if (next.length >= prev.length) {
    let i = 0;
    while (i < prev.length && prev[i] === next[i]) i++;
    if (i === prev.length) return { upsert: next.slice(i), remove: [] };
  }
  const before = new Map(prev.map((r) => [r.id, r]));
  const upsert: ErpRecord[] = [];
  const seen = new Set<string>();
  for (const r of next) {
    seen.add(r.id);
    const p = before.get(r.id);
    if (!p || !same(p, r)) upsert.push(r);
  }
  const remove = prev.filter((r) => !seen.has(r.id)).map((r) => r.id);
  return { upsert, remove };
}

export function diffData(prev: ErpData, next: ErpData): Delta {
  const delta: Delta = { upsert: {}, remove: {} };
  const meta = metaOf(next);
  if (!same(metaOf(prev), meta)) delta.meta = meta;
  for (const c of COLLECTIONS) {
    const { upsert, remove } = diffList(prev[c] as unknown as ErpRecord[], next[c] as unknown as ErpRecord[]);
    if (upsert.length) delta.upsert[c] = upsert;
    if (remove.length) delta.remove[c] = remove;
  }
  return delta;
}

/** Apply a delta: changed records are replaced in place, new ones appended, removed ones dropped. */
export function applyDelta(data: ErpData, delta: Delta): ErpData {
  if (delta.full) return delta.full;
  let next: ErpData = delta.meta ? { ...delta.meta, ...pickCollections(data) } as ErpData : data;
  for (const c of COLLECTIONS) {
    const upsert = delta.upsert[c] ?? [];
    const remove = delta.remove[c] ?? [];
    if (!upsert.length && !remove.length) continue;
    const list = next[c] as unknown as ErpRecord[];
    const byId = new Map(upsert.map((r) => [r.id, r]));
    const gone = new Set(remove);
    const out: ErpRecord[] = [];
    for (const r of list) {
      if (gone.has(r.id)) continue;
      const u = byId.get(r.id);
      if (u) byId.delete(r.id);
      out.push(u ?? r);
    }
    for (const r of byId.values()) out.push(r);
    next = { ...next, [c]: out };
  }
  return next;
}

function pickCollections(data: ErpData): Pick<ErpData, Collection> {
  const out = {} as Record<Collection, unknown>;
  for (const c of COLLECTIONS) out[c] = data[c];
  return out as Pick<ErpData, Collection>;
}
