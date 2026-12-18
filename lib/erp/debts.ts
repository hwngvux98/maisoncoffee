/**
 * Công nợ: what each customer owes (131) and what the company owes each
 * supplier (331), by document and by party. Payment terms per party set a due
 * date on every document; ageing counts days past that date. The party
 * statement (sổ chi tiết công nợ / biên bản đối chiếu) is rebuilt from the
 * same documents the ledger posts, so it agrees with 131 and 331.
 * Pure functions over ErpData, shared by the UI, the server and the tests.
 */
import { addDays, daysBetween } from "./format";
import { claimPosted, createVoucher, ErpError, isPosted, orderTotals, purchaseTotal, supplierKind } from "./ops";
import type { CashVoucher, Customer, CustomerType, ErpData, ISODate, Supplier } from "./types";

export type DebtKind = "ar" | "ap";
export type AgingBucket = "current" | "1-30" | "31-60" | "60+";

export const AGING_BUCKETS: { id: AgingBucket; label: string }[] = [
  { id: "current", label: "Trong hạn" },
  { id: "1-30", label: "Quá hạn 1–30 ngày" },
  { id: "31-60", label: "Quá hạn 31–60 ngày" },
  { id: "60+", label: "Quá hạn > 60 ngày" },
];

/** Default days to pay, by customer type, when the customer has none of its own. */
export const DEFAULT_CUSTOMER_TERMS: Record<CustomerType, number> = { retail: 7, cafe: 15, wholesale: 30, agent: 30 };

export function customerTerms(c: Pick<Customer, "type" | "paymentTerms"> | undefined): number {
  return c?.paymentTerms ?? DEFAULT_CUSTOMER_TERMS[c?.type ?? "retail"];
}

/** Farmers are paid on delivery; companies get 30 days unless set otherwise. */
export function supplierTerms(s: Pick<Supplier, "kind" | "paymentTerms"> | undefined): number {
  return s?.paymentTerms ?? (supplierKind(s) === "farmer" ? 0 : 30);
}

export function bucketOf(overdue: number): AgingBucket {
  if (overdue <= 0) return "current";
  if (overdue <= 30) return "1-30";
  if (overdue <= 60) return "31-60";
  return "60+";
}

/** One open invoice: a confirmed order not fully paid, or a received purchase not fully paid. */
export interface DebtDoc {
  kind: DebtKind;
  id: string;
  code: string;
  partyId: string;
  partyName: string;
  /** Order date, or the day the goods were received. */
  date: ISODate;
  dueDate: ISODate;
  total: number;
  paid: number;
  due: number;
  /** Days past the due date (0 or less: not yet due). */
  overdue: number;
  bucket: AgingBucket;
}

function orderPaidMap(data: ErpData): Map<string, number> {
  const m = new Map<string, number>();
  for (const v of data.vouchers)
    if (v.refType === "order" && v.refId) m.set(v.refId, (m.get(v.refId) ?? 0) + (v.direction === "in" ? v.amount : -v.amount));
  return m;
}

function purchasePaidMap(data: ErpData): Map<string, number> {
  const m = new Map<string, number>();
  for (const v of data.vouchers)
    if (v.refType === "purchase" && v.refId) m.set(v.refId, (m.get(v.refId) ?? 0) + (v.direction === "out" ? v.amount : -v.amount));
  for (const c of data.expenseClaims ?? [])
    if (c.purchaseId && claimPosted(c)) m.set(c.purchaseId, (m.get(c.purchaseId) ?? 0) + (c.purchaseAmount ?? 0));
  return m;
}

export function openReceivables(data: ErpData, today: ISODate): DebtDoc[] {
  const paid = orderPaidMap(data);
  const customers = new Map(data.customers.map((c) => [c.id, c]));
  const out: DebtDoc[] = [];
  for (const o of data.orders) {
    if (!isPosted(o.status)) continue;
    const total = orderTotals(o).total;
    const p = paid.get(o.id) ?? 0;
    const due = Math.round(total - p);
    if (due <= 0) continue;
    const c = customers.get(o.customerId);
    const dueDate = addDays(o.date, customerTerms(c));
    const overdue = daysBetween(dueDate, today);
    out.push({
      kind: "ar", id: o.id, code: o.code, partyId: o.customerId, partyName: c?.name ?? "—",
      date: o.date, dueDate, total, paid: p, due, overdue, bucket: bucketOf(overdue),
    });
  }
  return out.sort(byDue);
}

export function openPayables(data: ErpData, today: ISODate): DebtDoc[] {
  const paid = purchasePaidMap(data);
  const suppliers = new Map(data.suppliers.map((s) => [s.id, s]));
  const out: DebtDoc[] = [];
  for (const p of data.purchases) {
    if (p.status !== "received") continue;
    const total = purchaseTotal(p);
    const pd = paid.get(p.id) ?? 0;
    const due = Math.round(total - pd);
    if (due <= 0) continue;
    const s = suppliers.get(p.supplierId);
    const date = p.receivedDate ?? p.date;
    const dueDate = addDays(date, supplierTerms(s));
    const overdue = daysBetween(dueDate, today);
    out.push({
      kind: "ap", id: p.id, code: p.code, partyId: p.supplierId, partyName: s?.name ?? "—",
      date, dueDate, total, paid: pd, due, overdue, bucket: bucketOf(overdue),
    });
  }
  return out.sort(byDue);
}

/** Oldest due date first, then oldest document: the order payments are applied in. */
function byDue(a: DebtDoc, b: DebtDoc): number {
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.code.localeCompare(b.code);
}

export interface PartyDebt {
  kind: DebtKind;
  partyId: string;
  partyName: string;
  phone: string;
  terms: number;
  /** Customers only; 0 = no limit. */
  creditLimit: number;
  total: number;
  buckets: Record<AgingBucket, number>;
  /** Most days any open document is past due (0 if none). */
  maxOverdue: number;
  /** Earliest due date among documents not yet due. */
  nextDue?: ISODate;
  docs: DebtDoc[];
}

export function debtsByParty(data: ErpData, docs: DebtDoc[]): PartyDebt[] {
  const customers = new Map(data.customers.map((c) => [c.id, c]));
  const suppliers = new Map(data.suppliers.map((s) => [s.id, s]));
  const map = new Map<string, PartyDebt>();
  for (const d of docs) {
    let p = map.get(d.partyId);
    if (!p) {
      const c = d.kind === "ar" ? customers.get(d.partyId) : undefined;
      const s = d.kind === "ap" ? suppliers.get(d.partyId) : undefined;
      p = {
        kind: d.kind, partyId: d.partyId, partyName: d.partyName, phone: c?.phone ?? s?.phone ?? "",
        terms: d.kind === "ar" ? customerTerms(c) : supplierTerms(s), creditLimit: c?.creditLimit ?? 0,
        total: 0, buckets: { current: 0, "1-30": 0, "31-60": 0, "60+": 0 }, maxOverdue: 0, docs: [],
      };
      map.set(d.partyId, p);
    }
    p.total += d.due;
    p.buckets[d.bucket] += d.due;
    p.maxOverdue = Math.max(p.maxOverdue, d.overdue);
    if (d.overdue <= 0 && (!p.nextDue || d.dueDate < p.nextDue)) p.nextDue = d.dueDate;
    p.docs.push(d);
  }
  return [...map.values()].sort((a, b) => b.maxOverdue - a.maxOverdue || b.total - a.total);
}

/** What a customer owes now, across all confirmed orders. */
export function customerOutstanding(data: ErpData, customerId: string): number {
  const paid = orderPaidMap(data);
  let s = 0;
  for (const o of data.orders)
    if (o.customerId === customerId && isPosted(o.status)) s += orderTotals(o).total - (paid.get(o.id) ?? 0);
  return Math.round(s);
}

/**
 * Null if confirming `extra` more for the customer stays within their credit
 * limit, otherwise why not (shown to the user).
 */
export function creditDenial(data: ErpData, customerId: string, extra: number): string | null {
  const c = data.customers.find((x) => x.id === customerId);
  const limit = c?.creditLimit ?? 0;
  if (!c || !(limit > 0) || !(extra > 0)) return null;
  const owed = customerOutstanding(data, customerId);
  if (owed + extra <= limit + 0.5) return null;
  const vnd = (n: number) => `${Math.round(n).toLocaleString("vi-VN")}đ`;
  return `Vượt hạn mức công nợ của ${c.name}: đang nợ ${vnd(owed)}, thêm đơn ${vnd(extra)}, hạn mức ${vnd(limit)}. Thu bớt nợ trước, hoặc nhờ Quản trị xác nhận đơn.`;
}

/* ---------------------------------------- sổ chi tiết công nợ theo đối tượng */

export interface StatementLine {
  date: ISODate;
  ref: string;
  description: string;
  /** Raises the balance: a sale to the customer / a purchase from the supplier. */
  increase: number;
  /** Lowers it: money received from the customer / paid to the supplier, cancellations. */
  decrease: number;
  balance: number;
}

export interface PartyStatement {
  kind: DebtKind;
  partyId: string;
  partyName: string;
  from: ISODate;
  to: ISODate;
  opening: number;
  lines: StatementLine[];
  totalIncrease: number;
  totalDecrease: number;
  closing: number;
}

type Event = Omit<StatementLine, "balance">;

function customerEvents(data: ErpData, customerId: string): Event[] {
  const orders = data.orders.filter((o) => o.customerId === customerId);
  const ids = new Set(orders.map((o) => o.id));
  const code = new Map(orders.map((o) => [o.id, o.code]));
  const sold = new Set(data.stockMoves.filter((m) => m.kind === "sale" && m.refId && ids.has(m.refId)).map((m) => m.refId as string));
  const ev: Event[] = [];
  for (const o of orders) {
    const reversed = o.status === "cancelled" && sold.has(o.id);
    if (!isPosted(o.status) && !reversed) continue;
    const total = orderTotals(o).total;
    ev.push({ date: o.date, ref: o.code, description: "Bán hàng", increase: total, decrease: 0 });
    if (reversed) ev.push({ date: o.cancelledAt ?? o.date, ref: o.code, description: "Hủy đơn hàng", increase: 0, decrease: total });
  }
  for (const v of data.vouchers) {
    if (v.refType !== "order" || !v.refId || !ids.has(v.refId)) continue;
    const what = v.reversalOf ? "Hủy phiếu thu" : v.direction === "in" ? "Thu tiền" : "Trả lại tiền";
    const description = `${what} đơn ${code.get(v.refId) ?? ""}`;
    ev.push(v.direction === "in"
      ? { date: v.date, ref: v.code, description, increase: 0, decrease: v.amount }
      : { date: v.date, ref: v.code, description, increase: v.amount, decrease: 0 });
  }
  return ev;
}

function supplierEvents(data: ErpData, supplierId: string): Event[] {
  const purchases = data.purchases.filter((p) => p.supplierId === supplierId);
  const ids = new Set(purchases.map((p) => p.id));
  const code = new Map(purchases.map((p) => [p.id, p.code]));
  const ev: Event[] = [];
  for (const p of purchases) {
    if (p.status !== "received") continue;
    ev.push({
      date: p.receivedDate ?? p.date, ref: p.code,
      description: `Nhập hàng${p.invoice?.no ? ` · HĐ ${p.invoice.no}` : ""}`,
      increase: purchaseTotal(p), decrease: 0,
    });
  }
  for (const v of data.vouchers) {
    if (v.refType !== "purchase" || !v.refId || !ids.has(v.refId)) continue;
    const what = v.reversalOf ? "Hủy phiếu chi" : v.direction === "out" ? "Thanh toán" : "NCC trả lại tiền";
    const description = `${what} ${code.get(v.refId) ?? ""}`;
    ev.push(v.direction === "out"
      ? { date: v.date, ref: v.code, description, increase: 0, decrease: v.amount }
      : { date: v.date, ref: v.code, description, increase: v.amount, decrease: 0 });
  }
  for (const c of data.expenseClaims ?? []) {
    if (!c.purchaseId || !ids.has(c.purchaseId) || c.status !== "approved") continue;
    const amt = c.purchaseAmount ?? 0;
    ev.push({ date: c.date, ref: c.code, description: `${c.employee} trả hộ ${code.get(c.purchaseId) ?? ""}`, increase: 0, decrease: amt });
    if (c.voidedAt) ev.push({ date: c.voidedAt, ref: `${c.code}-H`, description: `Hủy ${c.code}`, increase: amt, decrease: 0 });
  }
  return ev;
}

/** Sổ chi tiết công nợ of one customer (ar) or supplier (ap) for a period. */
export function partyStatement(data: ErpData, kind: DebtKind, partyId: string, from: ISODate, to: ISODate): PartyStatement {
  const partyName =
    (kind === "ar" ? data.customers.find((c) => c.id === partyId)?.name : data.suppliers.find((s) => s.id === partyId)?.name) ?? "—";
  const events = (kind === "ar" ? customerEvents(data, partyId) : supplierEvents(data, partyId)).sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? -1 : 1) : b.increase - a.increase || a.ref.localeCompare(b.ref)
  );
  let opening = 0;
  for (const e of events) if (e.date < from) opening += e.increase - e.decrease;
  let balance = opening;
  const lines: StatementLine[] = [];
  for (const e of events) {
    if (e.date < from || e.date > to) continue;
    balance += e.increase - e.decrease;
    lines.push({ ...e, balance: Math.round(balance) });
  }
  const totalIncrease = lines.reduce((s, l) => s + l.increase, 0);
  const totalDecrease = lines.reduce((s, l) => s + l.decrease, 0);
  return {
    kind, partyId, partyName, from, to, opening: Math.round(opening), lines,
    totalIncrease: Math.round(totalIncrease), totalDecrease: Math.round(totalDecrease), closing: Math.round(balance),
  };
}

/* --------------------------------------------- thu / trả gộp nhiều chứng từ */

export interface Allocation {
  doc: DebtDoc;
  amount: number;
}

/** Spread a payment over a party's open documents, oldest due first. */
export function allocatePayment(docs: DebtDoc[], amount: number): { allocations: Allocation[]; left: number } {
  let left = Math.round(amount);
  const allocations: Allocation[] = [];
  for (const doc of [...docs].sort(byDue)) {
    if (left <= 0) break;
    const a = Math.min(left, doc.due);
    if (a <= 0) continue;
    allocations.push({ doc, amount: a });
    left -= a;
  }
  return { allocations, left };
}

export interface SettleInput {
  kind: DebtKind;
  partyId: string;
  date: ISODate;
  accountId: string;
  amount: number;
  note: string;
}

/**
 * One payment from a customer (or to a supplier) covering several documents:
 * split oldest due first into one receipt/payment voucher per document, so
 * each order or purchase shows exactly what was paid on it.
 */
export function settleParty(data: ErpData, input: SettleInput): [ErpData, CashVoucher[]] {
  const amount = Math.round(Number(input.amount) || 0);
  if (!(amount > 0)) throw new ErpError("Số tiền phải lớn hơn 0.");
  const docs = (input.kind === "ar" ? openReceivables(data, input.date) : openPayables(data, input.date)).filter((d) => d.partyId === input.partyId);
  const owed = docs.reduce((s, d) => s + d.due, 0);
  if (!docs.length) throw new ErpError("Đối tượng này không còn công nợ.");
  if (amount > owed + 0.5)
    throw new ErpError(`Số tiền vượt quá tổng công nợ còn lại (${owed.toLocaleString("vi-VN")}đ). Phần trả trước hãy ghi vào đơn/phiếu nhập cụ thể.`);
  const { allocations } = allocatePayment(docs, amount);
  let next = data;
  const vouchers: CashVoucher[] = [];
  const ar = input.kind === "ar";
  for (const a of allocations) {
    const [d, v] = createVoucher(next, {
      date: input.date, direction: ar ? "in" : "out", accountId: input.accountId, amount: a.amount,
      category: ar ? "sale_receipt" : "supplier_payment", label: ar ? "Thu tiền bán hàng" : "Thanh toán nhà cung cấp",
      refType: ar ? "order" : "purchase", refId: a.doc.id, party: a.doc.partyName,
      note: input.note.trim() || `Thanh toán gộp ${allocations.map((x) => x.doc.code).join(", ")}`,
    });
    next = d;
    vouchers.push(v);
  }
  return [next, vouchers];
}

/** A short reminder to send a customer (Zalo, email): their overdue and soon-due orders. */
export function reminderText(data: ErpData, party: PartyDebt, today: ISODate): string {
  const vnd = (n: number) => `${Math.round(n).toLocaleString("vi-VN")}đ`;
  const dmy = (d: ISODate) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
  const bank = data.store?.bankTransferInfo?.trim();
  const lines = party.docs.map(
    (d) => `- Đơn ${d.code} ngày ${dmy(d.date)}: còn ${vnd(d.due)}, hạn ${dmy(d.dueDate)}${d.overdue > 0 ? ` (quá hạn ${d.overdue} ngày)` : ""}`
  );
  return [
    `Kính gửi ${party.partyName},`,
    `${data.company.name || "Maison Coffee"} xin gửi thông tin công nợ đến ngày ${dmy(today)}:`,
    ...lines,
    `Tổng còn phải thanh toán: ${vnd(party.total)}.`,
    ...(bank ? [`Thông tin chuyển khoản: ${bank}. Nội dung: ${party.docs.map((d) => d.code).join(", ")}.`] : []),
    "Nếu quý khách đã thanh toán, xin bỏ qua tin nhắn này. Trân trọng cảm ơn!",
  ].join("\n");
}
