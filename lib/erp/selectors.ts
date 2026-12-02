import { isPosted, orderTotals, purchaseTotal } from "./ops";
import { addMonths, daysBetween, endOfMonth } from "./format";
import type { Customer, ErpData, ISODate, Item, Order, Purchase, SalesChannel } from "./types";

export function stockMap(data: ErpData): Map<string, number> {
  const m = new Map<string, number>();
  for (const mv of data.stockMoves) m.set(mv.itemId, (m.get(mv.itemId) ?? 0) + mv.qty);
  for (const [k, v] of m) m.set(k, Math.round(v * 1000) / 1000);
  return m;
}

/** Quantity committed to draft orders (not yet deducted from stock). */
export function draftDemand(data: ErpData): Map<string, number> {
  const m = new Map<string, number>();
  for (const o of data.orders)
    if (o.status === "draft") for (const l of o.lines) m.set(l.itemId, (m.get(l.itemId) ?? 0) + l.qty);
  return m;
}

function paidByRef(data: ErpData, refType: "order" | "purchase") {
  const m = new Map<string, number>();
  for (const v of data.vouchers) {
    if (v.refType !== refType || !v.refId) continue;
    const sign = (refType === "order") === (v.direction === "in") ? 1 : -1;
    m.set(v.refId, (m.get(v.refId) ?? 0) + sign * v.amount);
  }
  return m;
}

export type PayStatus = "unpaid" | "partial" | "paid" | "na";

export interface OrderRow {
  order: Order;
  customer?: Customer;
  total: number;
  revenue: number;
  vat: number;
  paid: number;
  due: number;
  payStatus: PayStatus;
}

export function orderRows(data: ErpData): OrderRow[] {
  const paid = paidByRef(data, "order");
  const customers = new Map(data.customers.map((c) => [c.id, c]));
  return data.orders.map((order) => {
    const t = orderTotals(order);
    const p = paid.get(order.id) ?? 0;
    const posted = isPosted(order.status);
    const due = posted ? t.total - p : 0;
    const payStatus: PayStatus = !posted ? "na" : p <= 0 ? "unpaid" : due > 0.5 ? "partial" : "paid";
    return { order, customer: customers.get(order.customerId), total: t.total, revenue: t.revenue, vat: t.vat, paid: p, due, payStatus };
  });
}

export interface PurchaseRow {
  purchase: Purchase;
  supplierName: string;
  total: number;
  paid: number;
  due: number;
}

export function purchaseRows(data: ErpData): PurchaseRow[] {
  const paid = paidByRef(data, "purchase");
  const sup = new Map(data.suppliers.map((s) => [s.id, s.name]));
  return data.purchases.map((purchase) => {
    const total = purchaseTotal(purchase);
    const p = paid.get(purchase.id) ?? 0;
    return {
      purchase,
      supplierName: sup.get(purchase.supplierId) ?? "—",
      total,
      paid: p,
      due: purchase.status === "received" ? total - p : purchase.status === "ordered" ? Math.max(total - p, 0) : 0,
    };
  });
}

export interface CustomerStat {
  orders: number;
  revenue: number;
  due: number;
  lastOrder?: ISODate;
}

export function customerStats(rows: OrderRow[]): Map<string, CustomerStat> {
  const m = new Map<string, CustomerStat>();
  for (const r of rows) {
    if (!isPosted(r.order.status)) continue;
    const s = m.get(r.order.customerId) ?? { orders: 0, revenue: 0, due: 0 };
    s.orders += 1;
    s.revenue += r.total;
    s.due += r.due;
    if (!s.lastOrder || r.order.date > s.lastOrder) s.lastOrder = r.order.date;
    m.set(r.order.customerId, s);
  }
  return m;
}

export function cashBalances(data: ErpData, upTo?: ISODate): Map<string, number> {
  const m = new Map(data.cashAccounts.map((a) => [a.id, a.openingBalance]));
  for (const v of data.vouchers) {
    if (upTo && v.date > upTo) continue;
    m.set(v.accountId, (m.get(v.accountId) ?? 0) + (v.direction === "in" ? v.amount : -v.amount));
  }
  return m;
}

export interface MonthPoint {
  month: ISODate; // first day of month
  revenue: number;
  orders: number;
  cashIn: number;
  cashOut: number;
}

export function monthlySeries(data: ErpData, rows: OrderRow[], today: ISODate, months: number): MonthPoint[] {
  const points: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const month = addMonths(today, -i);
    points.push({ month, revenue: 0, orders: 0, cashIn: 0, cashOut: 0 });
  }
  const idx = new Map(points.map((p, i) => [p.month.slice(0, 7), i]));
  for (const r of rows) {
    if (!isPosted(r.order.status)) continue;
    const i = idx.get(r.order.date.slice(0, 7));
    if (i === undefined) continue;
    points[i].revenue += r.revenue;
    points[i].orders += 1;
  }
  for (const v of data.vouchers) {
    if (v.category === "transfer_in" || v.category === "transfer_out") continue;
    const i = idx.get(v.date.slice(0, 7));
    if (i === undefined) continue;
    if (v.direction === "in") points[i].cashIn += v.amount;
    else points[i].cashOut += v.amount;
  }
  return points;
}

export function salesByChannel(rows: OrderRow[], from: ISODate, to: ISODate) {
  const m = new Map<SalesChannel, number>();
  for (const r of rows) {
    if (!isPosted(r.order.status) || r.order.date < from || r.order.date > to) continue;
    m.set(r.order.channel, (m.get(r.order.channel) ?? 0) + r.revenue);
  }
  return [...m].sort((a, b) => b[1] - a[1]);
}

export function salesByItem(data: ErpData, from: ISODate, to: ISODate) {
  const m = new Map<string, { qty: number; revenue: number }>();
  for (const o of data.orders) {
    if (!isPosted(o.status) || o.date < from || o.date > to) continue;
    const t = orderTotals(o);
    const ratio = t.subtotal > 0 ? t.net / t.subtotal : 1;
    for (const l of o.lines) {
      const s = m.get(l.itemId) ?? { qty: 0, revenue: 0 };
      s.qty += l.qty;
      s.revenue += l.qty * l.price * ratio;
      m.set(l.itemId, s);
    }
  }
  return m;
}

export function lowStock(data: ErpData, stock: Map<string, number>): Item[] {
  return data.items.filter((i) => i.active && (stock.get(i.id) ?? 0) <= i.reorderPoint);
}

export type AgingBucket = "current" | "1-30" | "31-60" | "60+";
export function agingBucket(date: ISODate, today: ISODate, termsDays: number): AgingBucket {
  const overdue = daysBetween(date, today) - termsDays;
  if (overdue <= 0) return "current";
  if (overdue <= 30) return "1-30";
  if (overdue <= 60) return "31-60";
  return "60+";
}

export function monthRange(month: ISODate): [ISODate, ISODate] {
  return [month, endOfMonth(month)];
}
