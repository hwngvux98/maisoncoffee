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
  ErpData,
  ISODate,
  Item,
  Order,
  OrderLine,
  OrderStatus,
  Purchase,
  PurchaseLine,
  StockMove,
  StoreSettings,
  Supplier,
  VoucherCategory,
} from "./types";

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

export function upsertCustomer(
  data: ErpData,
  input: Omit<Customer, "code" | "id" | "createdAt"> & Partial<Pick<Customer, "id" | "code" | "createdAt">>,
  today: ISODate
): [ErpData, Customer] {
  if (!input.name.trim()) fail("Tên khách hàng không được để trống.");
  if (input.id && data.customers.some((c) => c.id === input.id)) {
    const updated = { ...(data.customers.find((c) => c.id === input.id) as Customer), ...input } as Customer;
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
  if (input.id && data.suppliers.some((s) => s.id === input.id)) {
    const updated = { ...(data.suppliers.find((s) => s.id === input.id) as Supplier), ...input } as Supplier;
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
  const moves: StockMove[] = [...needs].map(([itemId, qty]) => ({
    id: uid("mv"),
    date: order.date,
    itemId,
    qty: -qty,
    unitCost: getItem(data, itemId).avgCost,
    kind: "sale",
    refId: order.id,
    note: order.code,
  }));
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

export function purchaseTotal(p: Pick<Purchase, "lines">): number {
  return round(p.lines.reduce((s, l) => s + l.qty * l.unitCost, 0));
}

export function purchasePaid(data: ErpData, purchaseId: string): number {
  let s = 0;
  for (const v of data.vouchers)
    if (v.refType === "purchase" && v.refId === purchaseId)
      s += v.direction === "out" ? v.amount : -v.amount;
  return s;
}

export function createPurchase(
  data: ErpData,
  input: { date: ISODate; supplierId: string; lines: PurchaseLine[]; note: string }
): [ErpData, Purchase] {
  if (!data.suppliers.some((s) => s.id === input.supplierId)) fail("Vui lòng chọn nhà cung cấp.");
  if (input.lines.length === 0) fail("Phiếu nhập phải có ít nhất 1 dòng.");
  for (const l of input.lines) {
    if (!(l.qty > 0)) fail("Số lượng phải lớn hơn 0.");
    if (l.unitCost < 0) fail("Đơn giá không hợp lệ.");
  }
  const [code, counters] = nextCode(data, "PN");
  const purchase: Purchase = { ...input, id: uid("po"), code, status: "ordered" };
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
    const move: StockMove = {
      id: uid("mv"),
      date,
      itemId: l.itemId,
      qty: l.qty,
      unitCost: l.unitCost,
      kind: "purchase",
      refId: p.id,
      note: p.code,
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

export function createProduction(
  data: ErpData,
  input: { date: ISODate; outputItemId: string; qty: number; note: string }
): ErpData {
  const out = getItem(data, input.outputItemId);
  if (out.kind !== "finished") fail("Chỉ sản xuất được thành phẩm.");
  if (!out.bom || out.bom.length === 0) fail(`"${out.name}" chưa có định mức nguyên vật liệu (BOM).`);
  if (!(input.qty > 0)) fail("Số lượng sản xuất phải lớn hơn 0.");
  assertOpen(data, input.date, "Lệnh sản xuất");
  const inputs = out.bom.map((b) => ({ itemId: b.itemId, qty: Math.round(b.qty * input.qty * 1000) / 1000 }));
  assertStock(data, new Map(inputs.map((i) => [i.itemId, i.qty])));
  const [code, counters] = nextCode(data, "SX");
  const id = uid("mo");
  let totalCost = 0;
  const moves: StockMove[] = inputs.map((i) => {
    const cost = getItem(data, i.itemId).avgCost;
    totalCost += cost * i.qty;
    return {
      id: uid("mv"),
      date: input.date,
      itemId: i.itemId,
      qty: -i.qty,
      unitCost: cost,
      kind: "production_out",
      refId: id,
      note: code,
    };
  });
  totalCost = round(totalCost);
  const unitCost = totalCost / input.qty;
  const items = receiveInto(data, out.id, input.qty, unitCost);
  moves.push({
    id: uid("mv"),
    date: input.date,
    itemId: out.id,
    qty: input.qty,
    unitCost,
    kind: "production_in",
    refId: id,
    note: code,
  });
  return {
    ...data,
    counters,
    items,
    stockMoves: [...data.stockMoves, ...moves],
    production: [
      ...data.production,
      { id, code, date: input.date, outputItemId: out.id, qty: input.qty, inputs, totalCost, note: input.note },
    ],
  };
}

/* ------------------------------------------------------------- adjustments */

export function createAdjustment(
  data: ErpData,
  input: { date: ISODate; itemId: string; qty: number; reason: string }
): ErpData {
  if (!input.qty) fail("Số lượng điều chỉnh phải khác 0.");
  if (!input.reason.trim()) fail("Vui lòng nhập lý do điều chỉnh.");
  assertOpen(data, input.date, "Phiếu điều chỉnh");
  const item = getItem(data, input.itemId);
  if (input.qty < 0) assertStock(data, new Map([[item.id, -input.qty]]));
  const [code, counters] = nextCode(data, "DC");
  const id = uid("adj");
  const unitCost = item.avgCost;
  return {
    ...data,
    counters,
    adjustments: [...data.adjustments, { id, code, date: input.date, itemId: item.id, qty: input.qty, unitCost, reason: input.reason }],
    stockMoves: [
      ...data.stockMoves,
      { id: uid("mv"), date: input.date, itemId: item.id, qty: input.qty, unitCost, kind: "adjust", refId: id, note: `${code} · ${input.reason}` },
    ],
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

/** Units of an item that can still be promised: on hand minus draft (unconfirmed) orders. */
export function availableQty(data: ErpData, itemId: string): number {
  let reserved = 0;
  for (const o of data.orders)
    if (o.status === "draft") for (const l of o.lines) if (l.itemId === itemId) reserved += l.qty;
  return Math.max(onHand(data, itemId) - reserved, 0);
}

export function shippingFor(settings: StoreSettings, subtotal: number): number {
  return settings.freeShippingFrom > 0 && subtotal >= settings.freeShippingFrom ? 0 : settings.shippingFee;
}

export interface WebOrderInput {
  date: ISODate;
  customer: { name: string; phone: string; email: string; address: string };
  lines: { slug: string; qty: number }[];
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

  const qtyBySlug = new Map<string, number>();
  for (const l of input.lines) {
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 100) throw new StoreError("invalid");
    qtyBySlug.set(l.slug, (qtyBySlug.get(l.slug) ?? 0) + l.qty);
  }
  const lines: OrderLine[] = [];
  for (const [slug, qty] of qtyBySlug) {
    const item = data.items.find((i) => i.productSlug === slug && i.kind === "finished");
    if (!item || !item.active) throw new StoreError("unavailable", slug);
    if (!settings.allowBackorder && availableQty(data, item.id) < qty) throw new StoreError("out_of_stock", slug);
    lines.push({ itemId: item.id, qty, price: item.price });
  }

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
