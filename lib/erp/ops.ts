/**
 * Pure business operations. Every function takes the current ErpData and
 * returns a new ErpData (or throws an Error with a Vietnamese message that the
 * UI shows as-is). The Zustand store and the demo-data seeder both go through
 * these functions, so business rules live in exactly one place.
 */
import type {
  CashAccount,
  CashVoucher,
  Customer,
  ExpenseClaim,
  ExpenseClaimLine,
  ErpData,
  ISODate,
  Item,
  JournalVoucher,
  JournalVoucherLine,
  Lot,
  LotSource,
  Order,
  OrderLine,
  OrderStatus,
  Purchase,
  PurchaseInvoice,
  PurchaseLine,
  ProductionBatch,
  ProductionInput,
  QcCheck,
  QcMetrics,
  QcStage,
  QcStatus,
  StockMove,
  StoreSettings,
  Supplier,
  VoucherCategory,
  WebProduct,
} from "./types";
import { addDays } from "./format";
import { accountOf, CLAIM_ACCOUNTS, DOCUMENT_ACCOUNTS, VAT_RATES } from "./accounts";
import { defaultGrind, GRIND_ERP_LABELS, isGrind, type Grind } from "@/lib/grinds";

let uidCounter = 0;
export function uid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}${uidCounter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export class ErpError extends Error {}

function fail(message: string): never {
  throw new ErpError(message);
}

function dmy(date: ISODate): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}

/**
 * Refuse anything dated in a closed period (ErpData.lockedThrough). Closed
 * months stay exactly as reported; corrections are booked in an open period.
 */
export function assertOpen(data: ErpData, date: ISODate, what = "Chứng từ") {
  if (data.lockedThrough && date <= data.lockedThrough)
    fail(`${what} ngày ${dmy(date)} thuộc kỳ đã khóa sổ (đến hết ${dmy(data.lockedThrough)}). Hãy ghi vào kỳ đang mở.`);
}

export function isLocked(data: ErpData, date: ISODate): boolean {
  return Boolean(data.lockedThrough && date <= data.lockedThrough);
}

export function nextCode(
  data: ErpData,
  prefix: string,
  pad = 4
): [string, Record<string, number>] {
  const n = (data.counters[prefix] ?? 0) + 1;
  return [`${prefix}${String(n).padStart(pad, "0")}`, { ...data.counters, [prefix]: n }];
}

export function round(n: number): number {
  return Math.round(n);
}

/* ------------------------------------------------------------------ stock */

export function onHand(data: ErpData, itemId: string): number {
  let qty = 0;
  for (const m of data.stockMoves) if (m.itemId === itemId) qty += m.qty;
  return Math.round(qty * 1000) / 1000;
}

function getItem(data: ErpData, itemId: string): Item {
  return data.items.find((i) => i.id === itemId) ?? fail("Không tìm thấy mặt hàng.");
}

/** Apply inbound quantity at a unit cost, updating weighted average cost. */
function receiveInto(
  data: ErpData,
  itemId: string,
  qty: number,
  unitCost: number
): Item[] {
  const current = onHand(data, itemId);
  return data.items.map((item) => {
    if (item.id !== itemId) return item;
    const base = Math.max(current, 0);
    const avgCost =
      base + qty > 0 ? (base * item.avgCost + qty * unitCost) / (base + qty) : unitCost;
    return { ...item, avgCost: round(avgCost) };
  });
}

function assertStock(data: ErpData, needs: Map<string, number>) {
  for (const [itemId, qty] of needs) {
    const have = onHand(data, itemId);
    if (have < qty - 1e-9) {
      const item = getItem(data, itemId);
      fail(
        `Không đủ tồn kho "${item.name}": cần ${fmtQty(qty)} ${item.unit}, còn ${fmtQty(have)} ${item.unit}.`
      );
    }
  }
}

function fmtQty(n: number) {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 }).format(n);
}

/* -------------------------------------------------------------------- lots */

/** Key for stock that carries no lot (received before lot tracking was turned on). */
export const NO_LOT = "";

/** Quantity on hand per lot of one item (NO_LOT for stock without a lot). */
export function lotBalances(data: ErpData, itemId: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of data.stockMoves) {
    if (m.itemId !== itemId) continue;
    const k = m.lotId ?? NO_LOT;
    out.set(k, Math.round(((out.get(k) ?? 0) + m.qty) * 1000) / 1000);
  }
  return out;
}

/** A lot can be used in production or sold: passed QC and not expired on `date`. */
export function lotUsable(lot: Lot, date: ISODate): boolean {
  return lot.qcStatus === "passed" && (!lot.expiry || lot.expiry >= date);
}

/** First-expiry-first-out: earliest expiry, then oldest lot. */
export function fefoOrder(a: Lot, b: Lot): number {
  const ea = a.expiry ?? "9999-12-31";
  const eb = b.expiry ?? "9999-12-31";
  return ea < eb ? -1 : ea > eb ? 1 : a.date < b.date ? -1 : a.date > b.date ? 1 : a.code.localeCompare(b.code);
}

/**
 * Units of an item that can be used or sold on `date`: everything for items
 * without lot tracking; otherwise stock without a lot plus lots that passed QC
 * and have not expired.
 */
export function usableQty(data: ErpData, itemId: string, date: ISODate): number {
  const item = data.items.find((i) => i.id === itemId);
  if (!item?.trackLots) return onHand(data, itemId);
  const lots = new Map(data.lots.map((l) => [l.id, l]));
  let total = 0;
  for (const [lotId, q] of lotBalances(data, itemId)) {
    if (q <= 0) continue;
    const lot = lots.get(lotId);
    if (lotId === NO_LOT || (lot && lotUsable(lot, date))) total += q;
  }
  return Math.round(total * 1000) / 1000;
}

export type Allocation = { lotId?: string; qty: number }[];

/**
 * Decide which lots `qty` units of an item come out of. Items without lot
 * tracking come out as one untracked quantity. A chosen `lotId` must hold
 * enough; otherwise stock without a lot goes first, then lots FEFO.
 * `usableOnly` (production, sales) skips lots that are not "Đạt" or expired;
 * write-offs (adjustments) may take any lot.
 */
export function allocateLots(
  data: ErpData,
  itemId: string,
  qty: number,
  date: ISODate,
  opts: { lotId?: string; usableOnly: boolean }
): Allocation {
  const item = getItem(data, itemId);
  if (!item.trackLots) {
    assertStock(data, new Map([[itemId, qty]]));
    return [{ qty }];
  }
  const balances = lotBalances(data, itemId);
  if (opts.lotId) {
    const lot = data.lots.find((l) => l.id === opts.lotId && l.itemId === itemId) ?? fail("Không tìm thấy lô của mặt hàng này.");
    if (opts.usableOnly && !lotUsable(lot, date))
      fail(lot.qcStatus !== "passed"
        ? `Lô ${lot.code} chưa đạt QC (${QC_STATUS_TEXT[lot.qcStatus]}), không dùng được.`
        : `Lô ${lot.code} đã hết hạn ngày ${dmy(lot.expiry!)}.`);
    const have = balances.get(lot.id) ?? 0;
    if (have < qty - 1e-9) fail(`Lô ${lot.code} chỉ còn ${fmtQty(have)} ${item.unit}, cần ${fmtQty(qty)} ${item.unit}.`);
    return [{ lotId: lot.id, qty }];
  }
  const candidates = data.lots
    .filter((l) => l.itemId === itemId && (balances.get(l.id) ?? 0) > 0 && (!opts.usableOnly || lotUsable(l, date)))
    .sort(fefoOrder);
  const out: Allocation = [];
  let left = qty;
  const loose = balances.get(NO_LOT) ?? 0;
  if (loose > 0) {
    const take = Math.min(loose, left);
    out.push({ qty: take });
    left = Math.round((left - take) * 1000) / 1000;
  }
  for (const l of candidates) {
    if (left <= 1e-9) break;
    const take = Math.min(balances.get(l.id) ?? 0, left);
    out.push({ lotId: l.id, qty: take });
    left = Math.round((left - take) * 1000) / 1000;
  }
  if (left > 1e-9) {
    const usable = qty - left;
    const total = onHand(data, itemId);
    fail(
      opts.usableOnly && total >= qty - 1e-9
        ? `Không đủ hàng đạt QC còn hạn của "${item.name}": cần ${fmtQty(qty)} ${item.unit}, dùng được ${fmtQty(usable)} ${item.unit} (tổng tồn ${fmtQty(total)}, phần còn lại đang chờ/giữ QC, bị loại hoặc hết hạn).`
        : `Không đủ tồn kho "${item.name}": cần ${fmtQty(qty)} ${item.unit}, còn ${fmtQty(opts.usableOnly ? usable : total)} ${item.unit}.`
    );
  }
  return out;
}

const QC_STATUS_TEXT: Record<QcStatus, string> = {
  pending: "chờ kiểm",
  passed: "đạt",
  hold: "đang giữ",
  rejected: "bị loại",
};

/** Create a lot for an inbound quantity (only for items with lot tracking). */
export function newLot(
  data: ErpData,
  input: { itemId: string; date: ISODate; source: LotSource; refId?: string; supplierId?: string; parents?: string[]; note?: string }
): [ErpData, Lot] {
  const item = getItem(data, input.itemId);
  const n = (data.counters.LO ?? 0) + 1;
  const code = `LO${input.date.slice(2, 4)}${input.date.slice(5, 7)}${input.date.slice(8, 10)}-${String(n).padStart(4, "0")}`;
  const lot: Lot = {
    id: uid("lot"),
    code,
    itemId: item.id,
    date: input.date,
    source: input.source,
    qcStatus: item.requireQc ? "pending" : "passed",
    note: input.note ?? "",
  };
  if (item.shelfLifeDays && item.shelfLifeDays > 0) lot.expiry = addDays(input.date, item.shelfLifeDays);
  if (input.refId) lot.refId = input.refId;
  if (input.supplierId) lot.supplierId = input.supplierId;
  const parents = [...new Set((input.parents ?? []).filter(Boolean))];
  if (parents.length) lot.parents = parents;
  return [{ ...data, counters: { ...data.counters, LO: n }, lots: [...data.lots, lot] }, lot];
}

/** Stock-out moves for an allocation. */
function issueMoves(
  alloc: Allocation,
  base: Omit<StockMove, "id" | "qty" | "lotId">
): StockMove[] {
  return alloc.map((a) => {
    const m: StockMove = { ...base, id: uid("mv"), qty: -a.qty };
    if (a.lotId) m.lotId = a.lotId;
    return m;
  });
}

/* ------------------------------------------------------------- master data */

export function upsertItem(data: ErpData, input: Item): ErpData {
  if (!input.name.trim()) fail("Tên mặt hàng không được để trống.");
  if (!input.sku.trim()) fail("Mã SKU không được để trống.");
  const dup = data.items.find((i) => i.sku === input.sku && i.id !== input.id);
  if (dup) fail(`Mã SKU "${input.sku}" đã tồn tại.`);
  const exists = data.items.some((i) => i.id === input.id);
  return {
    ...data,
    items: exists
      ? data.items.map((i) => (i.id === input.id ? input : i))
      : [...data.items, input],
  };
}

function clearUnset<T extends object>(record: T, input: object, keys: (keyof T)[]): T {
  const out = { ...record };
  for (const k of keys) if (!(k in input) || (input as Record<string, unknown>)[k as string] == null) delete out[k];
  return out;
}

function checkTerms(days: number | undefined) {
  if (days !== undefined && !(Number.isInteger(days) && days >= 0 && days <= 365)) fail("Hạn thanh toán phải là số ngày từ 0 đến 365.");
}

export function upsertCustomer(
  data: ErpData,
  input: Omit<Customer, "code" | "id" | "createdAt"> & Partial<Pick<Customer, "id" | "code" | "createdAt">>,
  today: ISODate
): [ErpData, Customer] {
  if (!input.name.trim()) fail("Tên khách hàng không được để trống.");
  checkTerms(input.paymentTerms);
  if (input.creditLimit !== undefined && !(Number.isFinite(input.creditLimit) && input.creditLimit >= 0)) fail("Hạn mức công nợ không hợp lệ.");
  if (input.id && data.customers.some((c) => c.id === input.id)) {
    // The form sends the whole record: a term or limit left out was cleared.
    const updated = clearUnset({ ...(data.customers.find((c) => c.id === input.id) as Customer), ...input } as Customer, input, ["paymentTerms", "creditLimit"]);
    return [
      { ...data, customers: data.customers.map((c) => (c.id === input.id ? updated : c)) },
      updated,
    ];
  }
  const [code, counters] = nextCode(data, "KH");
  const customer: Customer = {
    ...input,
    id: input.id ?? uid("cus"),
    code,
    createdAt: input.createdAt ?? today,
  } as Customer;
  return [{ ...data, counters, customers: [...data.customers, customer] }, customer];
}

export function upsertSupplier(
  data: ErpData,
  input: Omit<Supplier, "code" | "id"> & Partial<Pick<Supplier, "id" | "code">>
): [ErpData, Supplier] {
  if (!input.name.trim()) fail("Tên nhà cung cấp không được để trống.");
  if (input.kind && input.kind !== "company" && input.kind !== "farmer") fail("Loại nhà cung cấp không hợp lệ.");
  checkTerms(input.paymentTerms);
  if (input.id && data.suppliers.some((s) => s.id === input.id)) {
    const current = data.suppliers.find((s) => s.id === input.id) as Supplier;
    if (input.kind && input.kind !== (current.kind ?? "company") && data.purchases.some((p) => p.supplierId === input.id && p.status !== "cancelled"))
      fail("Nhà cung cấp đã có phiếu mua, không đổi được loại (doanh nghiệp / nông hộ).");
    const updated = clearUnset({ ...current, ...input } as Supplier, input, ["paymentTerms"]);
    return [
      { ...data, suppliers: data.suppliers.map((s) => (s.id === input.id ? updated : s)) },
      updated,
    ];
  }
  const [code, counters] = nextCode(data, "NCC", 3);
  const supplier = { ...input, id: input.id ?? uid("sup"), code } as Supplier;
  return [{ ...data, counters, suppliers: [...data.suppliers, supplier] }, supplier];
}

export function upsertCashAccount(data: ErpData, input: CashAccount): ErpData {
  if (!input.name.trim()) fail("Tên tài khoản không được để trống.");
  const existing = data.cashAccounts.find((a) => a.id === input.id);
  const exists = Boolean(existing);
  if ((existing?.openingBalance ?? 0) !== input.openingBalance) assertOpen(data, data.openingDate, "Số dư đầu kỳ");
  return {
    ...data,
    cashAccounts: exists
      ? data.cashAccounts.map((a) => (a.id === input.id ? input : a))
      : [...data.cashAccounts, input],
  };
}

/* ------------------------------------------------------------------ orders */

export function orderTotals(order: Pick<Order, "lines" | "discount" | "shippingFee" | "vatRate">) {
  const subtotal = order.lines.reduce((s, l) => s + l.qty * l.price, 0);
  const net = Math.max(subtotal - order.discount, 0);
  const vat = round(net * order.vatRate);
  const total = net + vat + order.shippingFee;
  return { subtotal, net, vat, total, revenue: net + order.shippingFee };
}

export const POSTED_STATUSES: OrderStatus[] = ["confirmed", "shipping", "completed"];
export function isPosted(status: OrderStatus) {
  return POSTED_STATUSES.includes(status);
}

function validateLines(lines: OrderLine[]) {
  if (lines.length === 0) fail("Đơn hàng phải có ít nhất 1 sản phẩm.");
  for (const l of lines) {
    if (!(l.qty > 0)) fail("Số lượng phải lớn hơn 0.");
    if (l.price < 0) fail("Đơn giá không hợp lệ.");
  }
}

function postOrderStock(data: ErpData, order: Order): ErpData {
  const needs = new Map<string, number>();
  for (const l of order.lines) needs.set(l.itemId, (needs.get(l.itemId) ?? 0) + l.qty);
  assertStock(data, needs);
  const moves: StockMove[] = [];
  for (const [itemId, qty] of needs) {
    // Only lots that passed QC and are within their expiry can be sold.
    const alloc = allocateLots(data, itemId, qty, order.date, { usableOnly: true });
    moves.push(...issueMoves(alloc, {
      date: order.date,
      itemId,
      unitCost: getItem(data, itemId).avgCost,
      kind: "sale",
      refId: order.id,
      note: order.code,
    }));
  }
  return { ...data, stockMoves: [...data.stockMoves, ...moves] };
}

/**
 * Return a cancelled order's goods to stock with new "sale_reversal" moves at
 * the original cost, dated on the cancellation. The original "sale" moves are
 * kept, so the stock card and the books show both the sale and its reversal.
 */
function reverseOrderStock(data: ErpData, order: Order, date: ISODate): ErpData {
  const sales = data.stockMoves.filter((m) => m.kind === "sale" && m.refId === order.id);
  let next = data;
  const moves: StockMove[] = [];
  for (const m of sales) {
    next = { ...next, items: receiveInto(next, m.itemId, -m.qty, m.unitCost) };
    moves.push({
      id: uid("mv"),
      date,
      itemId: m.itemId,
      qty: -m.qty,
      unitCost: m.unitCost,
      kind: "sale_reversal",
      refId: order.id,
      note: `Hủy ${order.code}`,
      ...(m.lotId ? { lotId: m.lotId } : {}),
    });
  }
  return { ...next, stockMoves: [...next.stockMoves, ...moves] };
}

export type OrderInput = Omit<Order, "id" | "code">;

export function createOrder(data: ErpData, input: OrderInput): [ErpData, Order] {
  validateLines(input.lines);
  if (!data.customers.some((c) => c.id === input.customerId)) fail("Vui lòng chọn khách hàng.");
  assertOpen(data, input.date, "Đơn hàng");
  const [code, counters] = nextCode(data, "DH");
  const order: Order = { ...input, id: uid("ord"), code };
  let next: ErpData = { ...data, counters, orders: [...data.orders, order] };
  if (isPosted(order.status)) next = postOrderStock(next, order);
  return [next, order];
}

export function updateOrder(data: ErpData, id: string, patch: Partial<OrderInput>): ErpData {
  const existing = data.orders.find((o) => o.id === id) ?? fail("Không tìm thấy đơn hàng.");
  if (existing.status === "cancelled") fail("Đơn đã hủy, không thể sửa.");
  const touchesLines = patch.lines || patch.date;
  if (touchesLines && existing.status !== "draft")
    fail("Chỉ sửa được sản phẩm/ngày khi đơn ở trạng thái Nháp.");
  if (patch.date) assertOpen(data, patch.date, "Đơn hàng");
  const FINANCIAL: (keyof OrderInput)[] = ["lines", "date", "discount", "shippingFee", "vatRate", "customerId"];
  const touchesBooks = FINANCIAL.some((k) => k in patch && JSON.stringify(patch[k]) !== JSON.stringify(existing[k]));
  if (touchesBooks && isPosted(existing.status)) assertOpen(data, existing.date, "Đơn hàng");
  const updated: Order = { ...existing, ...patch };
  if (patch.lines) validateLines(updated.lines);
  const t = orderTotals(updated);
  if (orderPaid(data, id) > t.total) fail("Tổng đơn mới nhỏ hơn số tiền khách đã trả.");
  return { ...data, orders: data.orders.map((o) => (o.id === id ? updated : o)) };
}

/**
 * Move an order through its lifecycle. `date` is when the change happens; it
 * matters for cancelling a confirmed order, which is booked as a reversal on
 * that date (defaults to the order date).
 */
export function setOrderStatus(data: ErpData, id: string, status: OrderStatus, date?: ISODate): ErpData {
  const order = data.orders.find((o) => o.id === id) ?? fail("Không tìm thấy đơn hàng.");
  if (order.status === status) return data;
  if (order.status === "cancelled") fail("Đơn đã hủy, không thể đổi trạng thái.");
  if (order.status === "completed" && status !== "cancelled")
    fail("Đơn đã hoàn thành.");
  let next = data;
  const wasPosted = isPosted(order.status);
  const willPost = isPosted(status);
  if (status === "cancelled" && orderPaid(data, id) > 0)
    fail("Đơn đã có phiếu thu. Hãy xóa phiếu thu (hoàn tiền) trước khi hủy đơn.");
  if (status === "draft" && wasPosted) fail("Không thể đưa đơn đã xác nhận về Nháp.");
  let cancelledAt: ISODate | undefined;
  if (!wasPosted && willPost) {
    assertOpen(data, order.date, "Đơn hàng");
    next = postOrderStock(next, { ...order, status });
  }
  if (wasPosted && !willPost) {
    cancelledAt = date ?? order.date;
    if (cancelledAt < order.date) fail("Ngày hủy không được trước ngày đơn hàng.");
    assertOpen(data, cancelledAt, "Ngày hủy đơn");
    next = reverseOrderStock(next, order, cancelledAt);
  }
  return {
    ...next,
    orders: next.orders.map((o) => (o.id === id ? { ...o, status, ...(cancelledAt ? { cancelledAt } : {}) } : o)),
  };
}

export function deleteOrder(data: ErpData, id: string): ErpData {
  const order = data.orders.find((o) => o.id === id) ?? fail("Không tìm thấy đơn hàng.");
  if (order.status !== "draft") fail("Chỉ xóa được đơn Nháp. Đơn khác hãy chuyển sang Hủy.");
  return { ...data, orders: data.orders.filter((o) => o.id !== id) };
}

export function orderPaid(data: ErpData, orderId: string): number {
  let s = 0;
  for (const v of data.vouchers)
    if (v.refType === "order" && v.refId === orderId) s += v.direction === "in" ? v.amount : -v.amount;
  return s;
}

/* --------------------------------------------------------------- purchases */

/** Goods value before VAT. */
export function purchaseSubtotal(p: Pick<Purchase, "lines">): number {
  return round(p.lines.reduce((s, l) => s + l.qty * l.unitCost, 0));
}

/** Input VAT on the supplier's invoice (TK 133). */
export function purchaseVat(p: Pick<Purchase, "lines" | "vatRate">): number {
  return round((purchaseSubtotal(p) * (p.vatRate ?? 0)) / 100);
}

/** What is owed to the supplier: goods plus VAT. */
export function purchaseTotal(p: Pick<Purchase, "lines" | "vatRate">): number {
  return purchaseSubtotal(p) + purchaseVat(p);
}

export function supplierKind(s: Pick<Supplier, "kind"> | undefined): "company" | "farmer" {
  return s?.kind === "farmer" ? "farmer" : "company";
}

export interface PurchaseInput {
  date: ISODate;
  supplierId: string;
  lines: PurchaseLine[];
  note: string;
  vatRate?: number;
  invoice?: PurchaseInvoice;
}

export function purchasePaid(data: ErpData, purchaseId: string): number {
  let s = 0;
  for (const v of data.vouchers)
    if (v.refType === "purchase" && v.refId === purchaseId)
      s += v.direction === "out" ? v.amount : -v.amount;
  // Paid by someone out of their own pocket (approved đề nghị thanh toán).
  for (const c of data.expenseClaims ?? [])
    if (c.purchaseId === purchaseId && claimPosted(c)) s += c.purchaseAmount ?? 0;
  return s;
}

export function createPurchase(data: ErpData, input: PurchaseInput): [ErpData, Purchase] {
  const supplier = data.suppliers.find((s) => s.id === input.supplierId) ?? fail("Vui lòng chọn nhà cung cấp.");
  if (input.lines.length === 0) fail("Phiếu nhập phải có ít nhất 1 dòng.");
  for (const l of input.lines) {
    if (!(l.qty > 0)) fail("Số lượng phải lớn hơn 0.");
    if (l.unitCost < 0) fail("Đơn giá không hợp lệ.");
  }
  const vatRate = Number(input.vatRate ?? 0);
  if (!(VAT_RATES as readonly number[]).includes(vatRate)) fail("Thuế suất GTGT phải là 0%, 5%, 8% hoặc 10%.");
  const invoice = input.invoice && input.invoice.no.trim()
    ? { no: input.invoice.no.trim(), symbol: input.invoice.symbol.trim(), date: input.invoice.date || input.date }
    : undefined;
  if (supplierKind(supplier) === "farmer") {
    // Bought straight from the grower: no invoice, no input VAT; it goes on the purchase register.
    if (vatRate || invoice) fail("Mua của nông hộ không có hóa đơn và thuế GTGT đầu vào; phiếu sẽ vào bảng kê thu mua 01/TNDN.");
  } else if (vatRate && !invoice) {
    fail("Có thuế GTGT đầu vào thì phải nhập số hóa đơn của người bán.");
  }
  const [code, counters] = nextCode(data, "PN");
  const purchase: Purchase = {
    date: input.date, supplierId: input.supplierId, lines: input.lines, note: input.note,
    id: uid("po"), code, status: "ordered",
    ...(vatRate ? { vatRate } : {}),
    ...(invoice ? { invoice } : {}),
  };
  return [{ ...data, counters, purchases: [...data.purchases, purchase] }, purchase];
}

export function receivePurchase(data: ErpData, id: string, date: ISODate): ErpData {
  const p = data.purchases.find((x) => x.id === id) ?? fail("Không tìm thấy phiếu nhập.");
  if (p.status !== "ordered") fail("Phiếu này đã nhập kho hoặc đã hủy.");
  assertOpen(data, date, "Ngày nhập kho");
  let next = data;
  const moves: StockMove[] = [];
  for (const l of p.lines) {
    next = { ...next, items: receiveInto(next, l.itemId, l.qty, l.unitCost) };
    let lotId: string | undefined;
    if (getItem(next, l.itemId).trackLots) {
      const [n2, lot] = newLot(next, { itemId: l.itemId, date, source: "purchase", refId: p.id, supplierId: p.supplierId, note: p.code });
      next = n2;
      lotId = lot.id;
    }
    const move: StockMove = {
      id: uid("mv"),
      date,
      itemId: l.itemId,
      qty: l.qty,
      unitCost: l.unitCost,
      kind: "purchase",
      refId: p.id,
      note: p.code,
      ...(lotId ? { lotId } : {}),
    };
    moves.push(move);
    next = { ...next, stockMoves: [...next.stockMoves, move] };
  }
  return {
    ...next,
    purchases: next.purchases.map((x) =>
      x.id === id ? { ...x, status: "received", receivedDate: date } : x
    ),
  };
}

export function cancelPurchase(data: ErpData, id: string): ErpData {
  const p = data.purchases.find((x) => x.id === id) ?? fail("Không tìm thấy phiếu nhập.");
  if (p.status !== "ordered") fail("Chỉ hủy được phiếu chưa nhập kho.");
  if (purchasePaid(data, id) > 0) fail("Phiếu đã có thanh toán, không thể hủy.");
  return {
    ...data,
    purchases: data.purchases.map((x) => (x.id === id ? { ...x, status: "cancelled" } : x)),
  };
}

/* -------------------------------------------------------------- production */

/** Take inputs out of stock (by lot where tracked) and value them at average cost. */
function consumeInputs(
  data: ErpData,
  needs: { itemId: string; qty: number; lotId?: string }[],
  date: ISODate,
  refId: string,
  code: string
): { inputs: ProductionInput[]; moves: StockMove[]; totalCost: number; parentLots: string[] } {
  const merged = new Map<string, { qty: number; lotId?: string }>();
  for (const n of needs) {
    const prev = merged.get(n.itemId);
    merged.set(n.itemId, { qty: Math.round(((prev?.qty ?? 0) + n.qty) * 1000) / 1000, lotId: n.lotId ?? prev?.lotId });
  }
  assertStock(data, new Map([...merged].map(([id, n]) => [id, n.qty])));
  const inputs: ProductionInput[] = [];
  const moves: StockMove[] = [];
  const parentLots: string[] = [];
  let totalCost = 0;
  for (const [itemId, n] of merged) {
    const cost = getItem(data, itemId).avgCost;
    const alloc = allocateLots(data, itemId, n.qty, date, { lotId: n.lotId, usableOnly: true });
    totalCost += cost * n.qty;
    moves.push(...issueMoves(alloc, { date, itemId, unitCost: cost, kind: "production_out", refId, note: code }));
    const lots = alloc.filter((a) => a.lotId).map((a) => ({ lotId: a.lotId!, qty: a.qty }));
    parentLots.push(...lots.map((l) => l.lotId));
    inputs.push(lots.length ? { itemId, qty: n.qty, lots } : { itemId, qty: n.qty });
  }
  return { inputs, moves, totalCost: round(totalCost), parentLots };
}

/** Put a production output into stock (a new lot when the item is tracked). */
function receiveOutput(
  data: ErpData,
  out: Item,
  qty: number,
  unitCost: number,
  date: ISODate,
  source: LotSource,
  refId: string,
  code: string,
  parents: string[]
): [ErpData, StockMove, Lot | undefined] {
  let next: ErpData = { ...data, items: receiveInto(data, out.id, qty, unitCost) };
  let lot: Lot | undefined;
  if (out.trackLots) [next, lot] = newLot(next, { itemId: out.id, date, source, refId, parents, note: code });
  const move: StockMove = { id: uid("mv"), date, itemId: out.id, qty, unitCost, kind: "production_in", refId, note: code };
  if (lot) move.lotId = lot.id;
  return [next, move, lot];
}

export interface PackInput {
  date: ISODate;
  outputItemId: string;
  qty: number;
  note: string;
  /** Lot to take for an input item (itemId → lotId); others are picked FEFO. */
  inputLots?: Record<string, string>;
}

/**
 * Packing / production by bill of materials: roasted coffee (or, for older
 * BOMs, green coffee) and packaging become a finished SKU. Inputs with lot
 * tracking must come from lots that passed QC; the output gets its own lot
 * linked to them.
 */
export function createProduction(data: ErpData, input: PackInput): ErpData {
  const out = getItem(data, input.outputItemId);
  if (out.kind !== "finished") fail("Chỉ đóng gói/sản xuất được thành phẩm.");
  if (!out.bom || out.bom.length === 0) fail(`"${out.name}" chưa có định mức nguyên vật liệu (BOM).`);
  if (!(input.qty > 0)) fail("Số lượng sản xuất phải lớn hơn 0.");
  assertOpen(data, input.date, "Lệnh sản xuất");
  const [code, counters] = nextCode(data, "SX");
  const id = uid("mo");
  const needs = out.bom.map((b) => ({
    itemId: b.itemId,
    qty: Math.round(b.qty * input.qty * 1000) / 1000,
    lotId: input.inputLots?.[b.itemId] || undefined,
  }));
  const used = consumeInputs(data, needs, input.date, id, code);
  const unitCost = used.totalCost / input.qty;
  const [next, move, lot] = receiveOutput({ ...data, counters }, out, input.qty, unitCost, input.date, "pack", id, code, used.parentLots);
  const batch: ProductionBatch = {
    id, code, date: input.date, stage: "pack", outputItemId: out.id, qty: input.qty,
    inputs: used.inputs, totalCost: used.totalCost, note: input.note,
  };
  if (lot) batch.outputLotId = lot.id;
  return {
    ...next,
    stockMoves: [...next.stockMoves, ...used.moves, move],
    production: [...next.production, batch],
  };
}

export interface RoastInput {
  date: ISODate;
  /** Green coffee item and lot (empty = FEFO). */
  inputItemId: string;
  lotId?: string;
  kgIn: number;
  /** Roasted bulk item and the weight actually weighed out of the roaster. */
  outputItemId: string;
  kgOut: number;
  machine: string;
  profile: string;
  roaster: string;
  note: string;
}

/**
 * A roast batch: green coffee in, roasted coffee out at the actual weighed
 * yield. The whole cost of the green coffee moves to the roasted lot, so the
 * roast loss raises its unit cost (giá thành) instead of disappearing.
 */
export function createRoast(data: ErpData, input: RoastInput): [ErpData, ProductionBatch] {
  const green = getItem(data, input.inputItemId);
  const out = getItem(data, input.outputItemId);
  if (green.kind !== "material") fail("Đầu vào mẻ rang phải là nguyên liệu (cà phê nhân).");
  if (out.kind !== "semi") fail("Đầu ra mẻ rang phải là bán thành phẩm (cà phê rang mộc).");
  if (!(input.kgIn > 0)) fail("Khối lượng nhân xanh đưa vào phải lớn hơn 0.");
  if (!(input.kgOut > 0)) fail("Khối lượng cà phê rang thu được phải lớn hơn 0.");
  if (input.kgOut >= input.kgIn) fail("Khối lượng sau rang phải nhỏ hơn khối lượng nhân xanh đưa vào.");
  const lossPct = Math.round((1 - input.kgOut / input.kgIn) * 10000) / 100;
  if (lossPct > 35) fail(`Hao hụt ${lossPct}% bất thường (thường 12–20%). Kiểm tra lại số cân.`);
  if (!input.roaster.trim()) fail("Vui lòng nhập người rang.");
  assertOpen(data, input.date, "Mẻ rang");
  const [code, counters] = nextCode(data, "MR");
  const id = uid("mo");
  const used = consumeInputs(data, [{ itemId: green.id, qty: input.kgIn, lotId: input.lotId || undefined }], input.date, id, code);
  const unitCost = used.totalCost / input.kgOut;
  const [next, move, lot] = receiveOutput({ ...data, counters }, out, input.kgOut, unitCost, input.date, "roast", id, code, used.parentLots);
  const batch: ProductionBatch = {
    id, code, date: input.date, stage: "roast", outputItemId: out.id, qty: input.kgOut,
    inputs: used.inputs, totalCost: used.totalCost, note: input.note,
    roast: {
      machine: input.machine.trim(), profile: input.profile.trim(), roaster: input.roaster.trim(),
      kgIn: input.kgIn, kgOut: input.kgOut, lossPct,
    },
  };
  if (lot) batch.outputLotId = lot.id;
  return [
    { ...next, stockMoves: [...next.stockMoves, ...used.moves, move], production: [...next.production, batch] },
    batch,
  ];
}

/* ---------------------------------------------------------------------- QC */

export const QC_STAGE_OF: Record<Item["kind"], QcStage> = { material: "green", semi: "roast", finished: "pack" };

/**
 * Record a QC inspection of a lot. The lot takes the result: only "Đạt"
 * (passed) lots can be used in production or sold. A held lot can be
 * inspected again; a rejected lot stays rejected (write it off with a stock
 * adjustment).
 */
export function recordQc(
  data: ErpData,
  input: { date: ISODate; lotId: string; inspector: string; metrics: QcMetrics; result: QcCheck["result"]; note: string; stage?: QcStage }
): [ErpData, QcCheck] {
  const lot = data.lots.find((l) => l.id === input.lotId) ?? fail("Không tìm thấy lô.");
  if (!["passed", "hold", "rejected"].includes(input.result)) fail("Kết quả QC không hợp lệ.");
  if (!input.inspector.trim()) fail("Vui lòng nhập người kiểm tra.");
  if (lot.qcStatus === "rejected") fail(`Lô ${lot.code} đã bị loại. Hãy xuất hủy bằng phiếu điều chỉnh kho.`);
  if (input.date < lot.date) fail("Ngày kiểm không được trước ngày tạo lô.");
  if (input.result !== "passed" && !input.note.trim()) fail("Vui lòng ghi lý do khi Giữ hoặc Loại lô.");
  const item = getItem(data, lot.itemId);
  const metrics: QcMetrics = {};
  for (const [k, v] of Object.entries(input.metrics ?? {})) {
    if (v === "" || v === null || v === undefined || (typeof v === "number" && !Number.isFinite(v))) continue;
    metrics[k] = typeof v === "string" ? v.slice(0, 200) : v;
  }
  const [code, counters] = nextCode(data, "QC");
  const check: QcCheck = {
    id: uid("qc"),
    code,
    date: input.date,
    lotId: lot.id,
    stage: input.stage ?? QC_STAGE_OF[item.kind],
    inspector: input.inspector.trim(),
    metrics,
    result: input.result,
    note: input.note.trim(),
  };
  return [
    {
      ...data,
      counters,
      qcChecks: [...data.qcChecks, check],
      lots: data.lots.map((l) => (l.id === lot.id ? { ...l, qcStatus: input.result } : l)),
    },
    check,
  ];
}

/* ------------------------------------------------------------- adjustments */

export function createAdjustment(
  data: ErpData,
  input: { date: ISODate; itemId: string; qty: number; reason: string; lotId?: string }
): ErpData {
  if (!input.qty) fail("Số lượng điều chỉnh phải khác 0.");
  if (!input.reason.trim()) fail("Vui lòng nhập lý do điều chỉnh.");
  assertOpen(data, input.date, "Phiếu điều chỉnh");
  const item = getItem(data, input.itemId);
  if (input.qty < 0) assertStock(data, new Map([[item.id, -input.qty]]));
  const [code, counters] = nextCode(data, "DC");
  const id = uid("adj");
  const unitCost = item.avgCost;
  const note = `${code} · ${input.reason}`;
  let next: ErpData = { ...data, counters };
  let moves: StockMove[];
  if (input.qty < 0) {
    // Write-offs may take any lot (including held or rejected ones).
    const alloc = allocateLots(data, item.id, -input.qty, input.date, { lotId: input.lotId || undefined, usableOnly: false });
    moves = issueMoves(alloc, { date: input.date, itemId: item.id, unitCost, kind: "adjust", refId: id, note });
  } else {
    let lotId = input.lotId || undefined;
    if (lotId && !data.lots.some((l) => l.id === lotId && l.itemId === item.id)) fail("Không tìm thấy lô của mặt hàng này.");
    if (!lotId && item.trackLots) {
      const [n2, lot] = newLot(next, { itemId: item.id, date: input.date, source: "adjust", refId: id, note });
      next = n2;
      lotId = lot.id;
    }
    moves = [{ id: uid("mv"), date: input.date, itemId: item.id, qty: input.qty, unitCost, kind: "adjust", refId: id, note, ...(lotId ? { lotId } : {}) }];
  }
  const adj = { id, code, date: input.date, itemId: item.id, qty: input.qty, unitCost, reason: input.reason, ...(input.lotId ? { lotId: input.lotId } : {}) };
  return {
    ...next,
    adjustments: [...next.adjustments, adj],
    stockMoves: [...next.stockMoves, ...moves],
  };
}

/* ---------------------------------------------------------------- vouchers */

export interface VoucherInput {
  date: ISODate;
  direction: "in" | "out";
  accountId: string;
  amount: number;
  category: VoucherCategory;
  label: string;
  refType?: "order" | "purchase";
  refId?: string;
  party: string;
  note: string;
}

export function createVoucher(data: ErpData, input: VoucherInput): [ErpData, CashVoucher] {
  if (!(input.amount > 0)) fail("Số tiền phải lớn hơn 0.");
  if (!data.cashAccounts.some((a) => a.id === input.accountId)) fail("Vui lòng chọn tài khoản tiền.");
  assertOpen(data, input.date, "Phiếu thu/chi");
  if (input.refType === "order") {
    const order = data.orders.find((o) => o.id === input.refId) ?? fail("Không tìm thấy đơn hàng.");
    if (!isPosted(order.status)) fail("Chỉ thu tiền cho đơn đã xác nhận.");
    const due = orderTotals(order).total - orderPaid(data, order.id);
    if (input.amount > due + 0.5) fail(`Số tiền vượt quá công nợ còn lại của đơn.`);
  }
  if (input.refType === "purchase") {
    const p = data.purchases.find((x) => x.id === input.refId) ?? fail("Không tìm thấy phiếu nhập.");
    if (p.status === "cancelled") fail("Phiếu nhập đã hủy.");
    const due = purchaseTotal(p) - purchasePaid(data, p.id);
    if (input.amount > due + 0.5) fail("Số tiền vượt quá công nợ còn lại với nhà cung cấp.");
  }
  const person = PERSON_CATEGORIES[input.category];
  if (person) {
    if (input.direction !== person.direction) fail(`${person.label} phải là phiếu ${person.direction === "in" ? "thu" : "chi"}.`);
    if (!input.party.trim()) fail(`Vui lòng nhập tên người ${person.who}.`);
    const bal = personBalance(data, input.party);
    if (input.category === "reimbursement" && input.amount > bal.owed + 0.5)
      fail(`Công ty chỉ còn nợ ${input.party.trim()} ${bal.owed.toLocaleString("vi-VN")}đ (đề nghị thanh toán đã duyệt chưa hoàn).`);
    if (input.category === "advance_return" && input.amount > bal.advance + 0.5)
      fail(`${input.party.trim()} chỉ còn tạm ứng ${bal.advance.toLocaleString("vi-VN")}đ chưa quyết toán.`);
  }
  if (input.direction === "out") {
    const bal = cashBalance(data, input.accountId);
    if (bal < input.amount) fail("Số dư tài khoản không đủ để chi.");
  }
  const prefix = input.direction === "in" ? "PT" : "PC";
  const [code, counters] = nextCode(data, prefix);
  const voucher: CashVoucher = { ...input, id: uid("vc"), code };
  return [{ ...data, counters, vouchers: [...data.vouchers, voucher] }, voucher];
}

export function createTransfer(
  data: ErpData,
  input: { date: ISODate; fromId: string; toId: string; amount: number; note: string }
): ErpData {
  if (input.fromId === input.toId) fail("Tài khoản nguồn và đích phải khác nhau.");
  const transferId = uid("tf");
  const from = data.cashAccounts.find((a) => a.id === input.fromId);
  const to = data.cashAccounts.find((a) => a.id === input.toId);
  const [d1, out] = createVoucher(data, {
    date: input.date, direction: "out", accountId: input.fromId, amount: input.amount,
    category: "transfer_out", label: "Chuyển tiền nội bộ", party: to?.name ?? "", note: input.note,
  });
  const [d2, inn] = createVoucher(d1, {
    date: input.date, direction: "in", accountId: input.toId, amount: input.amount,
    category: "transfer_in", label: "Chuyển tiền nội bộ", party: from?.name ?? "", note: input.note,
  });
  return {
    ...d2,
    vouchers: d2.vouchers.map((v) => (v.id === out.id || v.id === inn.id ? { ...v, transferId } : v)),
  };
}

/**
 * Cancel a voucher without deleting it: a reversing voucher (opposite
 * direction, same account, category and reference) is booked on `date`, and
 * the original is marked as voided. Cash balances, receivables/payables and
 * the ledger net to zero, and the audit trail keeps both documents. Both
 * halves of an internal transfer are reversed together.
 */
export function voidVoucher(
  data: ErpData,
  input: { id: string; date: ISODate; reason: string }
): [ErpData, CashVoucher[]] {
  const v = data.vouchers.find((x) => x.id === input.id) ?? fail("Không tìm thấy phiếu.");
  if (v.reversalOf) fail("Đây là phiếu đảo của một phiếu đã hủy, không hủy được.");
  if (v.voidedBy) fail(`Phiếu ${v.code} đã được hủy trước đó.`);
  const reason = input.reason.trim();
  if (!reason) fail("Vui lòng nhập lý do hủy phiếu.");
  if (input.date < v.date) fail("Ngày hủy không được trước ngày lập phiếu.");
  assertOpen(data, input.date, "Ngày hủy phiếu");

  const originals = v.transferId ? data.vouchers.filter((x) => x.transferId === v.transferId) : [v];
  if (originals.some((o) => o.voidedBy)) fail("Phiếu chuyển tiền đối ứng đã được hủy trước đó.");
  const transferId = v.transferId ? uid("tf") : undefined;
  let counters = data.counters;
  const reversals: CashVoucher[] = originals.map((o) => {
    const direction = o.direction === "in" ? "out" : "in";
    const [code, c] = nextCode({ ...data, counters }, direction === "in" ? "PT" : "PC");
    counters = c;
    const r: CashVoucher = {
      id: uid("vc"),
      code,
      date: input.date,
      direction,
      accountId: o.accountId,
      amount: o.amount,
      category: o.category,
      label: `Hủy phiếu ${o.code}`,
      party: o.party,
      note: reason,
      reversalOf: o.id,
    };
    if (o.refType) {
      r.refType = o.refType;
      r.refId = o.refId;
    }
    if (transferId) r.transferId = transferId;
    return r;
  });
  const byOriginal = new Map(reversals.map((r) => [r.reversalOf, r.id]));
  return [
    {
      ...data,
      counters,
      vouchers: [
        ...data.vouchers.map((x) => (byOriginal.has(x.id) ? { ...x, voidedBy: byOriginal.get(x.id), voidReason: reason } : x)),
        ...reversals,
      ],
    },
    reversals,
  ];
}

/* ------------------------------------------------------- journal vouchers */

export interface JournalInput {
  date: ISODate;
  description: string;
  lines: JournalVoucherLine[];
}

/** Who sends a command, as stamped by the server (never taken from the browser). */
export interface Signer {
  id?: string;
  name: string;
}

function sameSigner(a: { id?: string; name: string }, b: Signer): boolean {
  return a.id && b.id ? a.id === b.id : a.name === b.name;
}

function cleanJournalLines(lines: JournalVoucherLine[]): JournalVoucherLine[] {
  if (!Array.isArray(lines)) fail("Phiếu kế toán không hợp lệ.");
  const out: JournalVoucherLine[] = [];
  for (const l of lines) {
    const debit = round(Number(l.debit) || 0);
    const credit = round(Number(l.credit) || 0);
    if (!debit && !credit) continue;
    const account = String(l.account ?? "").trim();
    const acc = accountOf(account) ?? fail(`Tài khoản ${account || "(trống)"} không có trong hệ thống tài khoản.`);
    if (DOCUMENT_ACCOUNTS[account]) fail(`TK ${account} (${acc.name}) được ghi qua ${DOCUMENT_ACCOUNTS[account]}, không ghi bằng phiếu kế toán.`);
    if (debit < 0 || credit < 0) fail("Số tiền không được âm.");
    if (debit && credit) fail(`Mỗi dòng chỉ ghi Nợ hoặc Có (TK ${account}).`);
    const note = String(l.note ?? "").trim();
    out.push({ account, debit, credit, ...(note ? { note } : {}) });
  }
  if (out.length < 2) fail("Phiếu kế toán cần ít nhất 2 dòng có số tiền.");
  const d = out.reduce((s, l) => s + l.debit, 0);
  const c = out.reduce((s, l) => s + l.credit, 0);
  if (d !== c) fail(`Tổng Nợ (${d.toLocaleString("vi-VN")}) phải bằng tổng Có (${c.toLocaleString("vi-VN")}).`);
  return out;
}

/** Prepare a manual journal voucher. It stays a draft until someone else approves it. */
export function createJournalVoucher(data: ErpData, input: JournalInput, by: Signer, at: string): [ErpData, JournalVoucher] {
  if (!input.date) fail("Vui lòng chọn ngày chứng từ.");
  assertOpen(data, input.date, "Phiếu kế toán");
  const description = String(input.description ?? "").trim();
  if (!description) fail("Vui lòng nhập diễn giải.");
  const lines = cleanJournalLines(input.lines);
  const [code, counters] = nextCode(data, "PKT");
  const j: JournalVoucher = {
    id: uid("jv"), code, date: input.date, description, lines, status: "draft",
    preparedBy: by.name, preparedAt: at, ...(by.id ? { preparedById: by.id } : {}),
  };
  return [{ ...data, counters, journalVouchers: [...(data.journalVouchers ?? []), j] }, j];
}

/** Approve (post) a draft. The preparer may not approve their own voucher. */
export function approveJournalVoucher(data: ErpData, id: string, by: Signer, at: string): ErpData {
  const j = (data.journalVouchers ?? []).find((x) => x.id === id) ?? fail("Không tìm thấy phiếu kế toán.");
  if (j.status !== "draft") fail(`Phiếu ${j.code} đã được duyệt.`);
  if (sameSigner({ id: j.preparedById, name: j.preparedBy }, by)) fail("Người lập phiếu không được tự duyệt phiếu của mình.");
  assertOpen(data, j.date, "Phiếu kế toán");
  return {
    ...data,
    journalVouchers: data.journalVouchers.map((x) =>
      x.id === id ? { ...x, status: "approved", approvedBy: by.name, approvedAt: at, ...(by.id ? { approvedById: by.id } : {}) } : x
    ),
  };
}

/** Throw away a draft (never posted, so nothing to reverse). */
export function deleteJournalDraft(data: ErpData, id: string): ErpData {
  const j = (data.journalVouchers ?? []).find((x) => x.id === id) ?? fail("Không tìm thấy phiếu kế toán.");
  if (j.status !== "draft") fail("Phiếu đã duyệt không xóa được; hãy hủy bằng phiếu đảo.");
  return { ...data, journalVouchers: data.journalVouchers.filter((x) => x.id !== id) };
}

/**
 * Cancel an approved voucher with a reversing voucher (debits and credits
 * swapped) on `date`. The reversal is approved by whoever cancels, so the
 * books net to zero at once; the original stays, marked as cancelled.
 */
export function voidJournalVoucher(
  data: ErpData,
  input: { id: string; date: ISODate; reason: string },
  by: Signer,
  at: string
): [ErpData, JournalVoucher] {
  const j = (data.journalVouchers ?? []).find((x) => x.id === input.id) ?? fail("Không tìm thấy phiếu kế toán.");
  if (j.status !== "approved") fail("Chỉ hủy được phiếu đã duyệt; phiếu nháp thì xóa.");
  if (j.reversalOf) fail("Đây là phiếu đảo, không hủy được.");
  if (j.voidedBy) fail(`Phiếu ${j.code} đã được hủy trước đó.`);
  const reason = String(input.reason ?? "").trim();
  if (!reason) fail("Vui lòng nhập lý do hủy phiếu.");
  if (input.date < j.date) fail("Ngày hủy không được trước ngày chứng từ.");
  assertOpen(data, input.date, "Ngày hủy phiếu");
  const [code, counters] = nextCode(data, "PKT");
  const r: JournalVoucher = {
    id: uid("jv"), code, date: input.date, description: `Hủy phiếu ${j.code}: ${reason}`,
    lines: j.lines.map((l) => ({ ...l, debit: l.credit, credit: l.debit })),
    status: "approved", reversalOf: j.id,
    preparedBy: by.name, preparedAt: at, approvedBy: by.name, approvedAt: at,
    ...(by.id ? { preparedById: by.id, approvedById: by.id } : {}),
  };
  return [
    {
      ...data,
      counters,
      journalVouchers: [...data.journalVouchers.map((x) => (x.id === j.id ? { ...x, voidedBy: r.id, voidReason: reason } : x)), r],
    },
    r,
  ];
}

/* ------------------------------------------- đề nghị thanh toán / hoàn ứng */

/** Vouchers that move money between the company and one person (party). */
export const PERSON_CATEGORIES: Partial<Record<VoucherCategory, { direction: "in" | "out"; label: string; who: string }>> = {
  advance_out: { direction: "out", label: "Chi tạm ứng", who: "nhận tạm ứng" },
  advance_return: { direction: "in", label: "Thu hoàn tạm ứng", who: "nộp lại tiền" },
  reimbursement: { direction: "out", label: "Chi hoàn ứng", who: "được hoàn tiền" },
};

/** Compare people by name: case, accents kept, spaces collapsed. */
export function personKey(name: string): string {
  return String(name ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");
}

export interface ClaimInput {
  date: ISODate;
  employee: string;
  description: string;
  seller: string;
  sellerTaxCode?: string;
  paidBy: "cash" | "bank";
  lines: ExpenseClaimLine[];
  purchaseId?: string;
  purchaseAmount?: number;
  invoice?: PurchaseInvoice;
}

export function claimLineVat(l: Pick<ExpenseClaimLine, "amount" | "vatRate">): number {
  return Math.round((l.amount * (l.vatRate ?? 0)) / 100);
}

export function claimTotals(c: Pick<ExpenseClaim, "lines" | "purchaseAmount">) {
  const subtotal = c.lines.reduce((t, l) => t + l.amount, 0);
  const vat = c.lines.reduce((t, l) => t + claimLineVat(l), 0);
  const purchase = c.purchaseAmount ?? 0;
  return { subtotal, vat, purchase, total: subtotal + vat + purchase };
}

/** Approved and not cancelled: in the books and in the person's balance. */
export function claimPosted(c: ExpenseClaim): boolean {
  return c.status === "approved" && !c.voidedAt;
}

export interface PersonBalance {
  name: string;
  /** Advances paid out and not yet settled (141, owed by the person). */
  advance: number;
  /** Spent for the company and not yet paid back (338, owed to the person). */
  owed: number;
  /** Oldest day still open, for ageing. */
  since?: ISODate;
}

/** Open advance and amount owed for every person with a claim or advance. */
export function personBalances(data: ErpData): PersonBalance[] {
  const map = new Map<string, PersonBalance & { first: Record<"a" | "o", ISODate | undefined> }>();
  const get = (name: string) => {
    const k = personKey(name);
    let b = map.get(k);
    if (!b) map.set(k, (b = { name: name.trim().replace(/\s+/g, " "), advance: 0, owed: 0, first: { a: undefined, o: undefined } }));
    return b;
  };
  const touch = (b: { first: Record<"a" | "o", ISODate | undefined> }, k: "a" | "o", d: ISODate) => {
    if (!b.first[k] || d < b.first[k]!) b.first[k] = d;
  };
  for (const v of data.vouchers) {
    if (!PERSON_CATEGORIES[v.category] || !v.party.trim()) continue;
    const b = get(v.party);
    const amt = v.direction === "out" ? v.amount : -v.amount;
    if (v.category === "reimbursement") b.owed -= amt;
    else {
      b.advance += amt;
      if (v.category === "advance_out" && !v.voidedBy) touch(b, "a", v.date);
    }
  }
  for (const c of data.expenseClaims ?? []) {
    if (!claimPosted(c)) continue;
    const b = get(c.employee);
    const total = claimTotals(c).total;
    const toAdv = c.toAdvance ?? 0;
    b.advance -= toAdv;
    b.owed += total - toAdv;
    if (total - toAdv > 0) touch(b, "o", c.date);
  }
  return [...map.values()]
    .map(({ first, ...b }) => ({
      ...b,
      advance: Math.round(b.advance),
      owed: Math.round(b.owed),
      since: [b.advance > 0.5 ? first.a : undefined, b.owed > 0.5 ? first.o : undefined].filter(Boolean).sort()[0],
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
}

export function personBalance(data: ErpData, name: string): PersonBalance {
  const k = personKey(name);
  return personBalances(data).find((b) => personKey(b.name) === k) ?? { name, advance: 0, owed: 0 };
}

function cleanClaim(data: ErpData, input: ClaimInput) {
  if (!input.date) fail("Vui lòng chọn ngày chi.");
  const employee = String(input.employee ?? "").trim().replace(/\s+/g, " ");
  if (!employee) fail("Vui lòng nhập tên người đã chi.");
  const description = String(input.description ?? "").trim();
  if (!description) fail("Vui lòng nhập nội dung chi.");
  const seller = String(input.seller ?? "").trim();
  if (!seller) fail("Vui lòng nhập người bán / nơi mua.");
  if (input.paidBy !== "cash" && input.paidBy !== "bank") fail("Vui lòng chọn hình thức đã thanh toán.");
  const lines: ExpenseClaimLine[] = [];
  for (const l of Array.isArray(input.lines) ? input.lines : []) {
    const amount = round(Number(l.amount) || 0);
    if (!amount) continue;
    if (amount < 0) fail("Số tiền không được âm.");
    const account = String(l.account ?? "");
    if (!CLAIM_ACCOUNTS.includes(account)) fail(`Khoản chi phải ghi vào một trong các TK ${CLAIM_ACCOUNTS.join(", ")}.`);
    const vatRate = Number(l.vatRate ?? 0);
    if (!(VAT_RATES as readonly number[]).includes(vatRate)) fail("Thuế suất GTGT không hợp lệ.");
    const label = String(l.label ?? "").trim() || description;
    lines.push({ account, label, amount, ...(vatRate ? { vatRate } : {}) });
  }
  let purchaseId: string | undefined;
  let purchaseAmount: number | undefined;
  if (input.purchaseId) {
    if (lines.length) fail("Một đề nghị chỉ thanh toán phiếu nhập hoặc chi phí, không gộp cả hai.");
    const p = data.purchases.find((x) => x.id === input.purchaseId) ?? fail("Không tìm thấy phiếu nhập.");
    if (p.status === "cancelled") fail("Phiếu nhập đã hủy.");
    purchaseAmount = round(Number(input.purchaseAmount) || 0);
    if (!(purchaseAmount > 0)) fail("Số tiền phải lớn hơn 0.");
    const due = purchaseTotal(p) - purchasePaid(data, p.id);
    if (purchaseAmount > due + 0.5) fail(`Số tiền vượt quá công nợ còn lại của ${p.code} (${due.toLocaleString("vi-VN")}đ).`);
    purchaseId = p.id;
  } else if (!lines.length) fail("Đề nghị cần ít nhất 1 khoản chi có số tiền.");
  const no = String(input.invoice?.no ?? "").trim();
  const invoice = no
    ? { no, symbol: String(input.invoice?.symbol ?? "").trim(), date: input.invoice?.date || input.date }
    : undefined;
  if (lines.some((l) => l.vatRate) && !invoice) fail("Có thuế GTGT thì phải nhập số hóa đơn (hóa đơn ghi tên, MST công ty).");
  const sellerTaxCode = String(input.sellerTaxCode ?? "").trim();
  return {
    date: input.date, employee, description, seller, paidBy: input.paidBy, lines,
    ...(sellerTaxCode ? { sellerTaxCode } : {}),
    ...(purchaseId ? { purchaseId, purchaseAmount } : {}),
    ...(invoice ? { invoice } : {}),
  };
}

/** Submit a claim. It reaches the books only once someone else approves it. */
export function createExpenseClaim(data: ErpData, input: ClaimInput, by: Signer, at: string): [ErpData, ExpenseClaim] {
  assertOpen(data, input.date, "Đề nghị thanh toán");
  const clean = cleanClaim(data, input);
  const [code, counters] = nextCode(data, "DNTT");
  const c: ExpenseClaim = {
    ...clean, id: uid("ec"), code, status: "draft",
    preparedBy: by.name, preparedAt: at, ...(by.id ? { preparedById: by.id } : {}),
  };
  return [{ ...data, counters, expenseClaims: [...(data.expenseClaims ?? []), c] }, c];
}

function findClaim(data: ErpData, id: string): ExpenseClaim {
  return (data.expenseClaims ?? []).find((x) => x.id === id) ?? fail("Không tìm thấy đề nghị thanh toán.");
}

function patchClaim(data: ErpData, id: string, patch: Partial<ExpenseClaim>): ErpData {
  return { ...data, expenseClaims: data.expenseClaims.map((x) => (x.id === id ? { ...x, ...patch } : x)) };
}

/**
 * Approve (post) a claim. The preparer may not approve it. What the person
 * still holds as an advance is settled first; the rest is owed to them.
 */
export function approveExpenseClaim(data: ErpData, id: string, by: Signer, at: string): ErpData {
  const c = findClaim(data, id);
  if (c.status !== "draft") fail(`Đề nghị ${c.code} không còn chờ duyệt.`);
  if (sameSigner({ id: c.preparedById, name: c.preparedBy }, by)) fail("Người lập đề nghị không được tự duyệt.");
  assertOpen(data, c.date, "Đề nghị thanh toán");
  if (c.purchaseId) {
    const p = data.purchases.find((x) => x.id === c.purchaseId) ?? fail("Không tìm thấy phiếu nhập.");
    if (p.status === "cancelled") fail("Phiếu nhập đã hủy.");
    const due = purchaseTotal(p) - purchasePaid(data, p.id);
    if ((c.purchaseAmount ?? 0) > due + 0.5) fail(`${p.code} chỉ còn nợ ${due.toLocaleString("vi-VN")}đ, đã được thanh toán phần khác.`);
  }
  const total = claimTotals(c).total;
  const toAdvance = Math.max(0, Math.min(total, personBalance(data, c.employee).advance));
  return patchClaim(data, id, {
    status: "approved", approvedBy: by.name, approvedAt: at, toAdvance,
    ...(by.id ? { approvedById: by.id } : {}),
  });
}

export function rejectExpenseClaim(data: ErpData, id: string, reason: string, by: Signer, at: string): ErpData {
  const c = findClaim(data, id);
  if (c.status !== "draft") fail(`Đề nghị ${c.code} không còn chờ duyệt.`);
  const why = String(reason ?? "").trim();
  if (!why) fail("Vui lòng nhập lý do từ chối.");
  return patchClaim(data, id, { status: "rejected", rejectReason: why, approvedBy: by.name, approvedAt: at, ...(by.id ? { approvedById: by.id } : {}) });
}

/** Only the preparer removes their own draft or rejected claim. */
export function deleteExpenseClaim(data: ErpData, id: string, by: Signer): ErpData {
  const c = findClaim(data, id);
  if (c.status === "approved") fail("Đề nghị đã duyệt không xóa được; kế toán hủy nếu cần.");
  if (!sameSigner({ id: c.preparedById, name: c.preparedBy }, by)) fail("Chỉ người lập được xóa đề nghị của mình.");
  return { ...data, expenseClaims: data.expenseClaims.filter((x) => x.id !== id) };
}

/** Cancel an approved claim: the books reverse it on `date`. */
export function voidExpenseClaim(data: ErpData, input: { id: string; date: ISODate; reason: string }, by: Signer, at: string): ErpData {
  const c = findClaim(data, input.id);
  if (!claimPosted(c)) fail("Chỉ hủy được đề nghị đã duyệt.");
  const reason = String(input.reason ?? "").trim();
  if (!reason) fail("Vui lòng nhập lý do hủy.");
  if (input.date < c.date) fail("Ngày hủy không được trước ngày chi.");
  assertOpen(data, input.date, "Ngày hủy");
  const owedPart = claimTotals(c).total - (c.toAdvance ?? 0);
  if (personBalance(data, c.employee).owed - owedPart < -0.5)
    fail(`Đã chi hoàn ứng cho ${c.employee} phần này. Hãy hủy phiếu chi hoàn ứng trước.`);
  void at;
  return patchClaim(data, c.id, { voidedAt: input.date, voidedBy: by.name, voidReason: reason });
}

/* ------------------------------------------------------------ period lock */

/**
 * Close the books up to and including `date` (null reopens everything).
 * Only past days can be closed, so today's website orders keep flowing.
 */
export function setPeriodLock(data: ErpData, date: ISODate | null, today: ISODate): ErpData {
  if (date && date >= today) fail("Chỉ khóa sổ được các ngày trước hôm nay.");
  if (!date) {
    const next = { ...data };
    delete next.lockedThrough;
    return next;
  }
  return { ...data, lockedThrough: date };
}

export function cashBalance(data: ErpData, accountId: string, upTo?: ISODate): number {
  const acc = data.cashAccounts.find((a) => a.id === accountId);
  let bal = acc?.openingBalance ?? 0;
  for (const v of data.vouchers) {
    if (v.accountId !== accountId) continue;
    if (upTo && v.date > upTo) continue;
    bal += v.direction === "in" ? v.amount : -v.amount;
  }
  return bal;
}

/* ----------------------------------------------------------- online store */

export const DEFAULT_STORE: StoreSettings = {
  acceptOnlineOrders: true,
  allowBackorder: false,
  shippingFee: 30000,
  freeShippingFrom: 500000,
  bankTransferInfo: "",
  notifyEmail: "",
};

export function storeSettings(data: ErpData): StoreSettings {
  return { ...DEFAULT_STORE, ...(data.store ?? {}) };
}

/** Errors a website buyer can see. `code` is mapped to localized text by the storefront. */
export class StoreError extends ErpError {
  constructor(public code: "closed" | "unavailable" | "out_of_stock" | "invalid" | "price_changed", public slug?: string) {
    super(`store:${code}${slug ? `:${slug}` : ""}`);
  }
}

export function normalizePhone(raw: string): string {
  let d = raw.replace(/[^0-9+]/g, "");
  if (d.startsWith("+84")) d = "0" + d.slice(3);
  else if (d.startsWith("84") && d.length >= 11) d = "0" + d.slice(2);
  return d.replace(/\+/g, "");
}

/**
 * Units of an item that can still be promised on `date`: sellable stock (lots
 * that passed QC and have not expired, for items with lot tracking) minus
 * draft (unconfirmed) orders.
 */
export function availableQty(data: ErpData, itemId: string, date: ISODate): number {
  let reserved = 0;
  for (const o of data.orders)
    if (o.status === "draft") for (const l of o.lines) if (l.itemId === itemId) reserved += l.qty;
  return Math.max(usableQty(data, itemId, date) - reserved, 0);
}

export function shippingFor(settings: StoreSettings, subtotal: number): number {
  return settings.freeShippingFrom > 0 && subtotal >= settings.freeShippingFrom ? 0 : settings.shippingFee;
}

/** Size key → website product (a product without sizes is sold under its slug). Same rule as web.ts#webOptions. */
function webOptionIndex(list: WebProduct[]): Map<string, { product: WebProduct }> {
  const out = new Map<string, { product: WebProduct }>();
  for (const product of list) {
    const keys = product.options?.length ? product.options.map((o) => o.key) : [product.slug];
    for (const key of keys) out.set(key, { product });
  }
  return out;
}

export interface WebOrderInput {
  date: ISODate;
  customer: { name: string; phone: string; email: string; address: string };
  /** slug: a size's key (WebProductOption.key). grind: for products that offer one; the default is used when missing. */
  lines: { slug: string; qty: number; grind?: string }[];
  payment: "cod" | "bank";
  note: string;
  /** Total the buyer saw. If prices or shipping changed since, the order is refused. */
  expectedTotal?: number;
}

/**
 * An order placed on the website. Prices, shipping and stock come from the
 * ERP (never from the browser). The buyer is matched to an existing customer
 * by phone (then email) or created; the order lands as a draft ("Nháp", channel
 * Website) for staff to confirm, which reserves its stock meanwhile.
 */
export function placeWebOrder(data: ErpData, input: WebOrderInput): [ErpData, Order] {
  const settings = storeSettings(data);
  if (!settings.acceptOnlineOrders) throw new StoreError("closed");
  const phone = normalizePhone(input.customer.phone);
  const email = input.customer.email.trim().toLowerCase();
  if (!input.customer.name.trim() || phone.length < 9 || !input.customer.address.trim() || input.lines.length === 0)
    throw new StoreError("invalid");

  // Website products by size key (datasets older than Admin → Website have none: any linked item sells).
  const index = Array.isArray(data.webProducts) ? webOptionIndex(data.webProducts) : null;
  const qtyBySlug = new Map<string, number>();
  const byLine = new Map<string, { slug: string; grind?: Grind; qty: number }>();
  for (const l of input.lines) {
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 100) throw new StoreError("invalid");
    const found = index?.get(l.slug);
    if (index && (!found || !found.product.published)) throw new StoreError("unavailable", l.slug);
    const offered = found ? (found.product.grinds ?? []).filter(isGrind) : [];
    let grind: Grind | undefined;
    if (offered.length) {
      grind = l.grind === undefined || l.grind === "" ? defaultGrind(offered) : isGrind(l.grind) && offered.includes(l.grind) ? l.grind : undefined;
      if (!grind) throw new StoreError("invalid", l.slug);
    }
    qtyBySlug.set(l.slug, (qtyBySlug.get(l.slug) ?? 0) + l.qty);
    const id = `${l.slug}|${grind ?? ""}`;
    const prev = byLine.get(id);
    byLine.set(id, { slug: l.slug, grind, qty: (prev?.qty ?? 0) + l.qty });
  }
  const itemBySlug = new Map<string, Item>();
  for (const [slug, qty] of qtyBySlug) {
    const item = data.items.find((i) => i.productSlug === slug && i.kind === "finished");
    if (!item || !item.active) throw new StoreError("unavailable", slug);
    if (!settings.allowBackorder && availableQty(data, item.id, input.date) < qty) throw new StoreError("out_of_stock", slug);
    itemBySlug.set(slug, item);
  }
  const lines: OrderLine[] = [...byLine.values()].map((l) => {
    const item = itemBySlug.get(l.slug)!;
    return { itemId: item.id, qty: l.qty, price: item.price, ...(l.grind ? { option: GRIND_ERP_LABELS[l.grind] } : {}) };
  });

  // Match or create the buyer.
  let next = data;
  let customer = data.customers.find((c) => c.phone && normalizePhone(c.phone) === phone)
    ?? (email ? data.customers.find((c) => c.email.trim().toLowerCase() === email) : undefined);
  if (customer) {
    const patch = {
      ...customer,
      phone: customer.phone || phone,
      email: customer.email || email,
      address: input.customer.address.trim() || customer.address,
    };
    next = upsertCustomer(next, patch, input.date)[0];
    customer = patch;
  } else {
    const [n, c] = upsertCustomer(
      next,
      { name: input.customer.name.trim(), type: "retail", phone, email, address: input.customer.address.trim(), taxCode: "", note: "Khách đặt hàng qua website" },
      input.date
    );
    next = n;
    customer = c;
  }

  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);
  if (input.expectedTotal !== undefined && input.expectedTotal !== subtotal + shippingFor(settings, subtotal))
    throw new StoreError("price_changed");
  const noteParts = [
    "[Website]",
    `Thanh toán: ${input.payment === "bank" ? "Chuyển khoản" : "COD (thu khi giao)"}`,
    `Người nhận: ${input.customer.name.trim()} · ${phone}`,
    `Giao tới: ${input.customer.address.trim()}`,
  ];
  if (input.note.trim()) noteParts.push(`Ghi chú của khách: ${input.note.trim()}`);
  return createOrder(next, {
    date: input.date,
    customerId: customer.id,
    channel: "website",
    lines,
    discount: 0,
    shippingFee: shippingFor(settings, subtotal),
    vatRate: 0, // website prices include VAT
    status: "draft",
    note: noteParts.join("\n"),
  });
}
