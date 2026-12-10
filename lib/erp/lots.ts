/**
 * Lot selectors: stock per lot, traceability (backwards to the green coffee
 * and its supplier, forwards to the customers who bought it) and production
 * reports. Pure functions over ErpData.
 */
import { NO_LOT, fefoOrder, lotUsable } from "./ops";
import type { Customer, ErpData, ISODate, Item, Lot, Order, ProductionBatch, Purchase, QcCheck, Supplier } from "./types";

export interface LotRow {
  lot: Lot;
  item: Item;
  qty: number;
  /** Passed QC and within expiry on the given date. */
  usable: boolean;
  expired: boolean;
  /** Days until expiry (negative once expired). */
  daysLeft?: number;
  lastCheck?: QcCheck;
}

function days(from: ISODate, to: ISODate): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Every lot with its balance, in FEFO order per item. */
export function lotRows(data: ErpData, today: ISODate): LotRow[] {
  const qty = new Map<string, number>();
  for (const m of data.stockMoves) if (m.lotId) qty.set(m.lotId, (qty.get(m.lotId) ?? 0) + m.qty);
  const items = new Map(data.items.map((i) => [i.id, i]));
  const lastCheck = new Map<string, QcCheck>();
  for (const c of data.qcChecks) lastCheck.set(c.lotId, c);
  return [...data.lots]
    .sort((a, b) => (a.itemId === b.itemId ? fefoOrder(a, b) : a.itemId.localeCompare(b.itemId)))
    .flatMap((lot) => {
      const item = items.get(lot.itemId);
      if (!item) return [];
      const expired = Boolean(lot.expiry && lot.expiry < today);
      return [{
        lot,
        item,
        qty: Math.round((qty.get(lot.id) ?? 0) * 1000) / 1000,
        usable: lotUsable(lot, today),
        expired,
        daysLeft: lot.expiry ? days(today, lot.expiry) : undefined,
        lastCheck: lastCheck.get(lot.id),
      }];
    });
}

/** Stock of an item that has no lot (received before lot tracking was turned on). */
export function untrackedQty(data: ErpData, itemId: string): number {
  let q = 0;
  for (const m of data.stockMoves) if (m.itemId === itemId && (m.lotId ?? NO_LOT) === NO_LOT) q += m.qty;
  return Math.round(q * 1000) / 1000;
}

export interface TraceNode {
  lot: Lot;
  item?: Item;
  /** Document that created the lot. */
  purchase?: Purchase;
  supplier?: Supplier;
  batch?: ProductionBatch;
  checks: QcCheck[];
  /** Quantity of this lot used to make the child (backwards trace). */
  usedQty?: number;
  parents: TraceNode[];
}

export interface Sale {
  order: Order;
  customer?: Customer;
  lot: Lot;
  qty: number;
}

export interface Trace {
  root: TraceNode;
  /** Lots made (directly or indirectly) from this lot. */
  descendants: { lot: Lot; item?: Item; depth: number }[];
  /** Orders that took stock from this lot or a lot made from it (net of cancellations). */
  sales: Sale[];
}

/** Trace a lot back to its green coffee and suppliers, and forward to customers. */
export function traceLot(data: ErpData, lotId: string): Trace | null {
  const lots = new Map(data.lots.map((l) => [l.id, l]));
  const root = lots.get(lotId);
  if (!root) return null;
  const items = new Map(data.items.map((i) => [i.id, i]));
  const purchases = new Map(data.purchases.map((p) => [p.id, p]));
  const suppliers = new Map(data.suppliers.map((s) => [s.id, s]));
  const batches = new Map(data.production.map((b) => [b.id, b]));
  const checks = new Map<string, QcCheck[]>();
  for (const c of data.qcChecks) checks.set(c.lotId, [...(checks.get(c.lotId) ?? []), c]);

  const build = (lot: Lot, seen: Set<string>, usedQty?: number): TraceNode => {
    const batch = lot.refId ? batches.get(lot.refId) : undefined;
    const purchase = lot.refId ? purchases.get(lot.refId) : undefined;
    const node: TraceNode = {
      lot,
      item: items.get(lot.itemId),
      purchase,
      supplier: suppliers.get(lot.supplierId ?? purchase?.supplierId ?? ""),
      batch,
      checks: checks.get(lot.id) ?? [],
      usedQty,
      parents: [],
    };
    if (seen.has(lot.id)) return node;
    const next = new Set(seen).add(lot.id);
    for (const pid of lot.parents ?? []) {
      const parent = lots.get(pid);
      if (!parent) continue;
      const used = batch?.inputs.flatMap((i) => i.lots ?? []).filter((l) => l.lotId === pid).reduce((s, l) => s + l.qty, 0);
      node.parents.push(build(parent, next, used || undefined));
    }
    return node;
  };

  // Forward: children by parent link.
  const children = new Map<string, Lot[]>();
  for (const l of data.lots) for (const p of l.parents ?? []) children.set(p, [...(children.get(p) ?? []), l]);
  const descendants: Trace["descendants"] = [];
  const reach = new Set([root.id]);
  const queue: { lot: Lot; depth: number }[] = [{ lot: root, depth: 0 }];
  while (queue.length) {
    const { lot, depth } = queue.shift()!;
    for (const c of children.get(lot.id) ?? []) {
      if (reach.has(c.id)) continue;
      reach.add(c.id);
      descendants.push({ lot: c, item: items.get(c.itemId), depth: depth + 1 });
      queue.push({ lot: c, depth: depth + 1 });
    }
  }

  const orders = new Map(data.orders.map((o) => [o.id, o]));
  const customers = new Map(data.customers.map((c) => [c.id, c]));
  const sold = new Map<string, number>();
  for (const m of data.stockMoves) {
    if (!m.lotId || !reach.has(m.lotId) || !m.refId) continue;
    if (m.kind !== "sale" && m.kind !== "sale_reversal") continue;
    const k = `${m.refId}|${m.lotId}`;
    sold.set(k, (sold.get(k) ?? 0) - m.qty);
  }
  const sales: Sale[] = [];
  for (const [k, q] of sold) {
    if (q <= 1e-9) continue;
    const [orderId, lid] = k.split("|");
    const order = orders.get(orderId);
    const lot = lots.get(lid);
    if (order && lot) sales.push({ order, customer: customers.get(order.customerId), lot, qty: Math.round(q * 1000) / 1000 });
  }
  sales.sort((a, b) => (a.order.date < b.order.date ? -1 : a.order.date > b.order.date ? 1 : 0));

  return { root: build(root, new Set()), descendants, sales };
}

/** The green-coffee lots (and their suppliers) at the end of a backwards trace. */
export function originsOf(node: TraceNode): TraceNode[] {
  if (!node.parents.length) return [node];
  return node.parents.flatMap(originsOf);
}

/** Find a lot by its code, case-insensitively (for scanned or typed labels). */
export function findLot(data: ErpData, code: string): Lot | undefined {
  const c = code.trim().toUpperCase();
  return data.lots.find((l) => l.code.toUpperCase() === c || l.id === code.trim());
}

export interface RoastRow {
  batch: ProductionBatch;
  lot?: Lot;
  /** Latest QC on the roasted lot. */
  check?: QcCheck;
  unitCost: number;
}

/** Roast batches, newest first, with yield, cost per kg and cupping results. */
export function roastRows(data: ErpData): RoastRow[] {
  const lots = new Map(data.lots.map((l) => [l.id, l]));
  const lastCheck = new Map<string, QcCheck>();
  for (const c of data.qcChecks) lastCheck.set(c.lotId, c);
  return data.production
    .filter((b) => b.stage === "roast")
    .map((batch) => ({
      batch,
      lot: batch.outputLotId ? lots.get(batch.outputLotId) : undefined,
      check: batch.outputLotId ? lastCheck.get(batch.outputLotId) : undefined,
      unitCost: batch.qty ? batch.totalCost / batch.qty : 0,
    }))
    .reverse();
}

/** Average roast loss (weighted by green kg) over batches in [from, to]. */
export function roastLoss(data: ErpData, from: ISODate, to: ISODate): { kgIn: number; kgOut: number; lossPct: number; batches: number } {
  let kgIn = 0;
  let kgOut = 0;
  let batches = 0;
  for (const b of data.production) {
    if (b.stage !== "roast" || !b.roast || b.date < from || b.date > to) continue;
    kgIn += b.roast.kgIn;
    kgOut += b.roast.kgOut;
    batches += 1;
  }
  return { kgIn, kgOut, batches, lossPct: kgIn ? Math.round((1 - kgOut / kgIn) * 10000) / 100 : 0 };
}
