/**
 * Accounting reports beyond the ledger itself: the purchase register for
 * farmers (bảng kê 01/TNDN), cash payments that lose tax deductibility, the
 * VAT summary, and the TT133 statements (B01a-DNN, B02-DNN). Pure functions
 * over ErpData / the journal, shared by the UI and the tests.
 */
import { NON_CASH_THRESHOLD } from "./accounts";
import { accountBalance, profitAndLoss, type JournalEntry } from "./ledger";
import { claimLineVat, claimPosted, claimTotals, isPosted, orderTotals, purchaseSubtotal, purchaseVat, supplierKind } from "./ops";
import type { CashVoucher, ErpData, ISODate } from "./types";

const inRange = (d: ISODate, from: ISODate, to: ISODate) => d >= from && d <= to;

/* ------------------------------------------------ bảng kê thu mua 01/TNDN */

export interface RegisterRow {
  purchaseId: string;
  purchaseCode: string;
  date: ISODate;
  supplierId: string;
  supplierName: string;
  address: string;
  idNumber: string;
  itemName: string;
  unit: string;
  qty: number;
  unitCost: number;
  amount: number;
}

export interface FarmerRegister {
  rows: RegisterRow[];
  total: number;
  /** Paid per purchase on the register, split by how. */
  paidCash: number;
  paidBank: number;
  /** Problems to fix before the register is signed. */
  issues: string[];
}

/**
 * Bảng kê thu mua hàng hóa mua vào không có hóa đơn (mẫu 01/TNDN): every
 * received purchase from a farmer supplier, one row per line, dated when
 * the goods were received.
 */
export function farmerRegister(data: ErpData, from: ISODate, to: ISODate): FarmerRegister {
  const sup = new Map(data.suppliers.map((s) => [s.id, s]));
  const items = new Map(data.items.map((i) => [i.id, i]));
  const cashKind = new Map(data.cashAccounts.map((a) => [a.id, a.kind]));
  const rows: RegisterRow[] = [];
  const issues: string[] = [];
  const ids = new Set<string>();
  for (const p of data.purchases) {
    if (p.status !== "received") continue;
    const s = sup.get(p.supplierId);
    if (supplierKind(s) !== "farmer") continue;
    const date = p.receivedDate ?? p.date;
    if (!inRange(date, from, to)) continue;
    ids.add(p.id);
    for (const l of p.lines) {
      const it = items.get(l.itemId);
      rows.push({
        purchaseId: p.id, purchaseCode: p.code, date, supplierId: p.supplierId,
        supplierName: s?.name ?? "", address: s?.address ?? "", idNumber: s?.idNumber ?? "",
        itemName: it?.name ?? "", unit: it?.unit ?? "", qty: l.qty, unitCost: l.unitCost,
        amount: Math.round(l.qty * l.unitCost),
      });
    }
  }
  rows.sort((a, b) => (a.date === b.date ? a.purchaseCode.localeCompare(b.purchaseCode) : a.date < b.date ? -1 : 1));
  let paidCash = 0;
  let paidBank = 0;
  for (const v of data.vouchers) {
    if (v.refType !== "purchase" || !v.refId || !ids.has(v.refId)) continue;
    const amt = v.direction === "out" ? v.amount : -v.amount;
    if (cashKind.get(v.accountId) === "cash") paidCash += amt;
    else paidBank += amt;
  }
  const missing = new Set(rows.filter((r) => !r.idNumber.trim()).map((r) => r.supplierName));
  for (const name of missing) issues.push(`Thiếu số CCCD của ${name} (sửa ở Mua hàng → Nhà cung cấp).`);
  const noAddress = new Set(rows.filter((r) => !r.address.trim()).map((r) => r.supplierName));
  for (const name of noAddress) issues.push(`Thiếu địa chỉ (thôn, bản, xã) của ${name}.`);
  return { rows, total: rows.reduce((t, r) => t + r.amount, 0), paidCash, paidBank, issues };
}

/* ---------------------------------------- chi tiền mặt từ 5 triệu đồng */

export interface CashWarning {
  date: ISODate;
  party: string;
  amount: number;
  codes: string[];
  farmer: boolean;
}

/**
 * Cash payments of NON_CASH_THRESHOLD or more to one party in one day
 * (Nghị định 320/2025): these are not deductible expenses for corporate
 * income tax. Reversed (cancelled) vouchers are left out.
 */
export function cashWarnings(data: ErpData, from: ISODate, to: ISODate): CashWarning[] {
  const cash = new Set(data.cashAccounts.filter((a) => a.kind === "cash").map((a) => a.id));
  const purchaseSupplier = new Map(data.purchases.map((p) => [p.id, p.supplierId]));
  const sup = new Map(data.suppliers.map((s) => [s.id, s]));
  const groups = new Map<string, { date: ISODate; party: string; amount: number; codes: string[]; farmer: boolean }>();
  const counts = (v: CashVoucher) =>
    v.direction === "out" && cash.has(v.accountId) && !v.voidedBy && !v.reversalOf &&
    (v.category === "supplier_payment" || v.category === "expense_selling" || v.category === "expense_admin");
  for (const v of data.vouchers) {
    if (!counts(v) || !inRange(v.date, from, to)) continue;
    const supplierId = v.refType === "purchase" && v.refId ? purchaseSupplier.get(v.refId) : undefined;
    const s = supplierId ? sup.get(supplierId) : undefined;
    const party = s?.name ?? (v.party.trim() || v.label);
    const key = `${v.date}|${supplierId ?? party.toLowerCase()}`;
    const g = groups.get(key) ?? { date: v.date, party, amount: 0, codes: [], farmer: supplierKind(s) === "farmer" && Boolean(s) };
    g.amount += v.amount;
    g.codes.push(v.code);
    groups.set(key, g);
  }
  // Paid in cash by staff out of their own pocket (đề nghị thanh toán): the same rule applies to the seller.
  for (const c of data.expenseClaims ?? []) {
    if (c.paidBy !== "cash" || !claimPosted(c) || !inRange(c.date, from, to)) continue;
    const supplierId = c.purchaseId ? purchaseSupplier.get(c.purchaseId) : undefined;
    const s = supplierId ? sup.get(supplierId) : undefined;
    const party = s?.name ?? c.seller;
    const key = `${c.date}|${supplierId ?? party.toLowerCase()}`;
    const g = groups.get(key) ?? { date: c.date, party, amount: 0, codes: [], farmer: supplierKind(s) === "farmer" && Boolean(s) };
    g.amount += claimTotals(c).total;
    g.codes.push(c.code);
    groups.set(key, g);
  }
  return [...groups.values()].filter((g) => g.amount >= NON_CASH_THRESHOLD).sort((a, b) => (a.date < b.date ? 1 : -1));
}

/* ------------------------------------------------------------- thuế GTGT */

export interface VatOutRow {
  date: ISODate;
  ref: string;
  party: string;
  taxCode: string;
  revenue: number;
  vat: number;
}

export interface VatInRow {
  date: ISODate;
  ref: string;
  invoiceNo: string;
  invoiceSymbol: string;
  invoiceDate: ISODate;
  supplier: string;
  taxCode: string;
  subtotal: number;
  rate: number;
  vat: number;
}

export interface VatSummary {
  output: VatOutRow[];
  input: VatInRow[];
  outputVat: number;
  inputVat: number;
  /** Positive: payable; negative: carried forward. */
  payable: number;
}

/** Sales and purchase invoices with VAT in a period (bảng kê bán ra / mua vào). */
export function vatSummary(data: ErpData, from: ISODate, to: ISODate): VatSummary {
  const customers = new Map(data.customers.map((c) => [c.id, c]));
  const sold = new Set(data.stockMoves.filter((m) => m.kind === "sale" && m.refId).map((m) => m.refId as string));
  const output: VatOutRow[] = [];
  for (const o of data.orders) {
    const t = orderTotals(o);
    if (!t.vat) continue;
    const c = customers.get(o.customerId);
    const reversed = o.status === "cancelled" && sold.has(o.id);
    if ((isPosted(o.status) || reversed) && inRange(o.date, from, to))
      output.push({ date: o.date, ref: o.code, party: c?.name ?? "", taxCode: c?.taxCode ?? "", revenue: t.revenue, vat: t.vat });
    const at = o.cancelledAt ?? o.date;
    if (reversed && inRange(at, from, to))
      output.push({ date: at, ref: `${o.code} (hủy)`, party: c?.name ?? "", taxCode: c?.taxCode ?? "", revenue: -t.revenue, vat: -t.vat });
  }
  const sup = new Map(data.suppliers.map((s) => [s.id, s]));
  const input: VatInRow[] = [];
  for (const p of data.purchases) {
    if (p.status !== "received") continue;
    const vat = purchaseVat(p);
    const date = p.receivedDate ?? p.date;
    if (!vat || !inRange(date, from, to)) continue;
    const s = sup.get(p.supplierId);
    input.push({
      date, ref: p.code, invoiceNo: p.invoice?.no ?? "", invoiceSymbol: p.invoice?.symbol ?? "", invoiceDate: p.invoice?.date ?? date,
      supplier: s?.name ?? "", taxCode: s?.taxCode ?? "", subtotal: purchaseSubtotal(p), rate: p.vatRate ?? 0, vat,
    });
  }
  for (const c of data.expenseClaims ?? []) {
    if (c.status !== "approved") continue;
    const rates = new Map<number, { subtotal: number; vat: number }>();
    for (const l of c.lines) {
      if (!l.vatRate) continue;
      const r = rates.get(l.vatRate) ?? { subtotal: 0, vat: 0 };
      r.subtotal += l.amount;
      r.vat += claimLineVat(l);
      rates.set(l.vatRate, r);
    }
    for (const [rate, r] of rates) {
      const row = {
        date: c.date, ref: c.code, invoiceNo: c.invoice?.no ?? "", invoiceSymbol: c.invoice?.symbol ?? "", invoiceDate: c.invoice?.date ?? c.date,
        supplier: c.seller, taxCode: c.sellerTaxCode ?? "", subtotal: r.subtotal, rate, vat: r.vat,
      };
      if (inRange(c.date, from, to)) input.push(row);
      if (c.voidedAt && inRange(c.voidedAt, from, to))
        input.push({ ...row, date: c.voidedAt, ref: `${c.code} (hủy)`, subtotal: -r.subtotal, vat: -r.vat });
    }
  }
  const byDate = <T extends { date: ISODate }>(a: T, b: T) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  output.sort(byDate);
  input.sort(byDate);
  const outputVat = output.reduce((t, r) => t + r.vat, 0);
  const inputVat = input.reduce((t, r) => t + r.vat, 0);
  return { output, input, outputVat, inputVat, payable: outputVat - inputVat };
}

/* ---------------------------------------------- báo cáo tài chính TT133 */

export interface StatementLine {
  /** Mã số on the form, where the form has one. */
  code?: string;
  label: string;
  amount: number;
  level: 0 | 1;
  bold?: boolean;
}

/** Báo cáo kết quả hoạt động kinh doanh, mẫu B02-DNN. */
export function incomeStatement(journal: JournalEntry[], from: ISODate, to: ISODate): StatementLine[] {
  const pl = profitAndLoss(journal, from, to);
  return [
    { code: "01", label: "Doanh thu bán hàng và cung cấp dịch vụ", amount: pl.revenue, level: 0 },
    { code: "02", label: "Các khoản giảm trừ doanh thu", amount: 0, level: 0 },
    { code: "10", label: "Doanh thu thuần về bán hàng và cung cấp dịch vụ (10 = 01 - 02)", amount: pl.revenue, level: 0, bold: true },
    { code: "11", label: "Giá vốn hàng bán", amount: pl.cogs, level: 0 },
    { code: "20", label: "Lợi nhuận gộp về bán hàng và cung cấp dịch vụ (20 = 10 - 11)", amount: pl.grossProfit, level: 0, bold: true },
    { code: "21", label: "Doanh thu hoạt động tài chính", amount: pl.finIncome, level: 0 },
    { code: "22", label: "Chi phí tài chính", amount: pl.finExpense, level: 0 },
    { code: "24", label: "Chi phí quản lý kinh doanh", amount: pl.selling + pl.admin, level: 0 },
    { label: "trong đó: chi phí bán hàng (6421)", amount: pl.selling, level: 1 },
    { label: "trong đó: chi phí quản lý doanh nghiệp (6422)", amount: pl.admin, level: 1 },
    { code: "30", label: "Lợi nhuận thuần từ hoạt động kinh doanh (30 = 20 + 21 - 22 - 24)", amount: pl.operatingProfit, level: 0, bold: true },
    { code: "31", label: "Thu nhập khác", amount: pl.otherIncome, level: 0 },
    { code: "32", label: "Chi phí khác", amount: pl.otherExpense, level: 0 },
    { code: "40", label: "Lợi nhuận khác (40 = 31 - 32)", amount: pl.otherProfit, level: 0, bold: true },
    { code: "50", label: "Tổng lợi nhuận kế toán trước thuế (50 = 30 + 40)", amount: pl.profitBeforeTax, level: 0, bold: true },
    { code: "51", label: "Chi phí thuế thu nhập doanh nghiệp", amount: pl.cit, level: 0 },
    { code: "60", label: "Lợi nhuận sau thuế thu nhập doanh nghiệp (60 = 50 - 51)", amount: pl.netProfit, level: 0, bold: true },
  ];
}

export interface FinancialPosition {
  assets: StatementLine[];
  sources: StatementLine[];
  totalAssets: number;
  totalSources: number;
}

/**
 * Báo cáo tình hình tài chính, grouped like mẫu B01a-DNN (the chief
 * accountant maps the groups to the form's line codes when filing).
 */
export function financialPosition(journal: JournalEntry[], at: ISODate): FinancialPosition {
  const b = (...codes: string[]) => codes.reduce((t, c) => t + accountBalance(journal, c, at), 0);
  const retained = b("421") + profitAndLoss(journal, "0000-01-01", at).netProfit;
  const group = (label: string, parts: [string, number][]): StatementLine[] => {
    const total = parts.reduce((t, [, v]) => t + v, 0);
    return [{ label, amount: total, level: 0, bold: true }, ...parts.map(([l, v]) => ({ label: l, amount: v, level: 1 as const }))];
  };
  const assets = [
    ...group("Tiền và các khoản tương đương tiền", [["Tiền mặt (111)", b("111")], ["Tiền gửi ngân hàng (112)", b("112")]]),
    ...group("Các khoản phải thu", [["Phải thu của khách hàng (131)", b("131")], ["Phải thu khác, tạm ứng (138, 141)", b("138", "141")]]),
    ...group("Hàng tồn kho", [
      ["Nguyên liệu, vật liệu (152)", b("152")], ["Công cụ, dụng cụ (153)", b("153")],
      ["Chi phí SXKD dở dang (154)", b("154")], ["Thành phẩm (155)", b("155")], ["Hàng hóa (156)", b("156")],
    ]),
    ...group("Tài sản cố định", [["Nguyên giá (211)", b("211")], ["Giá trị hao mòn lũy kế (214)", -b("214")]]),
    ...group("Tài sản khác", [["Thuế GTGT được khấu trừ (133)", b("133")], ["Chi phí trả trước (242)", b("242")]]),
  ];
  const sources = [
    ...group("Nợ phải trả", [
      ["Phải trả người bán (331)", b("331")],
      ["Thuế và các khoản phải nộp Nhà nước (333x)", b("3331", "3334", "3335", "3338")],
      ["Phải trả người lao động (334)", b("334")],
      ["Phải trả khác (338)", b("338")],
      ["Vay và nợ thuê tài chính (341)", b("341")],
    ]),
    ...group("Vốn chủ sở hữu", [["Vốn góp của chủ sở hữu (411)", b("411")], ["Lợi nhuận sau thuế chưa phân phối (421)", retained]]),
  ];
  const sum = (lines: StatementLine[]) => lines.filter((l) => l.level === 0).reduce((t, l) => t + l.amount, 0);
  return { assets, sources, totalAssets: sum(assets), totalSources: sum(sources) };
}
