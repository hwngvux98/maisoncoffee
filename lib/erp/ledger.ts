/**
 * General ledger, derived from source documents. Account codes follow the
 * Vietnamese chart of accounts (Thông tư 133/2016/TT-BTC, lib/erp/accounts.ts).
 */
import { accountOf, CHART_OF_ACCOUNTS, debitNormal, type AccountType, type LedgerAccount } from "./accounts";
import { claimTotals, isPosted, orderTotals, purchaseSubtotal, purchaseTotal, purchaseVat } from "./ops";
import type { CashAccountKind, ErpData, ISODate, ItemKind } from "./types";

export { ACCOUNT_NAME, CHART_OF_ACCOUNTS, type AccountType, type LedgerAccount } from "./accounts";

export function inventoryAccount(kind: ItemKind): string {
  return kind === "material" ? "152" : kind === "semi" ? "154" : "155";
}

export function cashLedgerAccount(kind: CashAccountKind): string {
  return kind === "cash" ? "111" : "112";
}

export interface JournalLine {
  account: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  date: ISODate;
  ref: string;
  description: string;
  lines: JournalLine[];
}

const dr = (account: string, amount: number): JournalLine => ({ account, debit: amount, credit: 0 });
const cr = (account: string, amount: number): JournalLine => ({ account, debit: 0, credit: amount });

export function buildJournal(data: ErpData): JournalEntry[] {
  const entries: JournalEntry[] = [];
  const itemKind = new Map(data.items.map((i) => [i.id, i.kind]));
  const cashAcct = new Map(data.cashAccounts.map((a) => [a.id, cashLedgerAccount(a.kind)]));
  const push = (e: JournalEntry) => {
    const lines = e.lines.filter((l) => Math.abs(l.debit) > 0.5 || Math.abs(l.credit) > 0.5);
    if (lines.length) entries.push({ ...e, lines });
  };

  // Opening balances
  const opening: JournalLine[] = [];
  let openingTotal = 0;
  for (const a of data.cashAccounts) {
    if (a.openingBalance) {
      opening.push(dr(cashLedgerAccount(a.kind), a.openingBalance));
      openingTotal += a.openingBalance;
    }
  }
  const openingStock = new Map<string, number>();
  for (const m of data.stockMoves) {
    if (m.kind !== "opening") continue;
    const acc = inventoryAccount(itemKind.get(m.itemId) ?? "finished");
    openingStock.set(acc, (openingStock.get(acc) ?? 0) + m.qty * m.unitCost);
  }
  for (const [acc, v] of openingStock) {
    opening.push(dr(acc, Math.round(v)));
    openingTotal += Math.round(v);
  }
  if (openingTotal) {
    opening.push(cr("411", openingTotal));
    push({ id: "opening", date: data.openingDate, ref: "SDĐK", description: "Số dư đầu kỳ", lines: opening });
  }

  // Index stock moves by reference for COGS / production
  const movesByRef = new Map<string, typeof data.stockMoves>();
  for (const m of data.stockMoves) {
    if (!m.refId) continue;
    const list = movesByRef.get(m.refId) ?? [];
    list.push(m);
    movesByRef.set(m.refId, list);
  }

  const customerName = new Map(data.customers.map((c) => [c.id, c.name]));
  for (const o of data.orders) {
    // A cancelled order that had been confirmed keeps its sale (on the order
    // date) and gets a reversal on the cancellation date, so closed periods
    // never change. Orders cancelled before this rule existed have no sale
    // moves left and are skipped, as before.
    const moves = movesByRef.get(o.id) ?? [];
    const reversed = o.status === "cancelled" && moves.some((m) => m.kind === "sale");
    if (!isPosted(o.status) && !reversed) continue;
    const t = orderTotals(o);
    push({
      id: `${o.id}-rev`,
      date: o.date,
      ref: o.code,
      description: `Bán hàng — ${customerName.get(o.customerId) ?? ""}`,
      lines: [dr("131", t.total), cr("511", t.revenue), cr("3331", t.vat)],
    });
    const cogs = new Map<string, number>();
    for (const m of movesByRef.get(o.id) ?? []) {
      if (m.kind !== "sale") continue;
      const acc = inventoryAccount(itemKind.get(m.itemId) ?? "finished");
      cogs.set(acc, (cogs.get(acc) ?? 0) + -m.qty * m.unitCost);
    }
    let total = 0;
    const lines: JournalLine[] = [];
    for (const [acc, v] of cogs) {
      lines.push(cr(acc, Math.round(v)));
      total += Math.round(v);
    }
    push({ id: `${o.id}-cogs`, date: o.date, ref: o.code, description: "Giá vốn hàng bán", lines: [dr("632", total), ...lines] });

    if (reversed) {
      const at = o.cancelledAt ?? o.date;
      push({
        id: `${o.id}-rev-x`,
        date: at,
        ref: o.code,
        description: `Hủy đơn — ${customerName.get(o.customerId) ?? ""}`,
        lines: [dr("511", t.revenue), dr("3331", t.vat), cr("131", t.total)],
      });
      const back = new Map<string, number>();
      for (const m of moves) {
        if (m.kind !== "sale_reversal") continue;
        const acc = inventoryAccount(itemKind.get(m.itemId) ?? "finished");
        back.set(acc, (back.get(acc) ?? 0) + m.qty * m.unitCost);
      }
      let backTotal = 0;
      const backLines: JournalLine[] = [];
      for (const [acc, v] of back) {
        backLines.push(dr(acc, Math.round(v)));
        backTotal += Math.round(v);
      }
      push({ id: `${o.id}-cogs-x`, date: at, ref: o.code, description: "Hoàn kho do hủy đơn", lines: [...backLines, cr("632", backTotal)] });
    }
  }

  const supplierName = new Map(data.suppliers.map((s) => [s.id, s.name]));
  for (const p of data.purchases) {
    if (p.status !== "received") continue;
    const byAcc = new Map<string, number>();
    for (const l of p.lines) {
      const acc = inventoryAccount(itemKind.get(l.itemId) ?? "material");
      byAcc.set(acc, (byAcc.get(acc) ?? 0) + l.qty * l.unitCost);
    }
    const subtotal = purchaseSubtotal(p);
    const vat = purchaseVat(p);
    const lines = [...byAcc].map(([acc, v]) => dr(acc, Math.round(v)));
    const diff = subtotal - lines.reduce((s, l) => s + l.debit, 0);
    if (lines.length && diff) lines[0].debit += diff;
    if (vat) lines.push(dr("133", vat));
    push({
      id: `${p.id}-in`,
      date: p.receivedDate ?? p.date,
      ref: p.code,
      description: `Nhập kho — ${supplierName.get(p.supplierId) ?? ""}${p.invoice?.no ? ` · HĐ ${p.invoice.no}` : ""}`,
      lines: [...lines, cr("331", purchaseTotal(p))],
    });
  }

  const itemName = new Map(data.items.map((i) => [i.id, i.name]));
  for (const b of data.production) {
    const moves = movesByRef.get(b.id) ?? [];
    const consumed = new Map<string, number>();
    for (const m of moves) {
      if (m.kind !== "production_out") continue;
      const acc = inventoryAccount(itemKind.get(m.itemId) ?? "material");
      consumed.set(acc, (consumed.get(acc) ?? 0) + -m.qty * m.unitCost);
    }
    const lines = [...consumed].map(([acc, v]) => cr(acc, Math.round(v)));
    const total = lines.reduce((s, l) => s + l.credit, 0);
    const verb = b.stage === "roast" ? "Rang" : b.stage === "pack" ? "Đóng gói" : "Sản xuất";
    push({
      id: `${b.id}-mo`,
      date: b.date,
      ref: b.code,
      description: `${verb} ${itemName.get(b.outputItemId) ?? ""}`,
      lines: [dr(inventoryAccount(itemKind.get(b.outputItemId) ?? "finished"), total), ...lines],
    });
  }

  for (const a of data.adjustments) {
    const acc = inventoryAccount(itemKind.get(a.itemId) ?? "material");
    const value = Math.round(Math.abs(a.qty) * a.unitCost);
    push({
      id: `${a.id}-adj`,
      date: a.date,
      ref: a.code,
      description: `Điều chỉnh kho — ${a.reason}`,
      lines: a.qty > 0 ? [dr(acc, value), cr("711", value)] : [dr("811", value), cr(acc, value)],
    });
  }

  for (const v of data.vouchers) {
    const cash = cashAcct.get(v.accountId) ?? "111";
    if (v.category === "transfer_out") continue; // booked once, on the transfer_in half
    let counter: string;
    switch (v.category) {
      case "sale_receipt": counter = "131"; break;
      case "capital": counter = "411"; break;
      case "other_income": counter = "711"; break;
      case "supplier_payment": counter = "331"; break;
      case "expense_selling": counter = "6421"; break;
      case "expense_admin": counter = "6422"; break;
      case "tax_payment": counter = "3331"; break;
      case "advance_out": case "advance_return": counter = "141"; break;
      case "reimbursement": counter = "338"; break;
      case "transfer_in": {
        const pair = data.vouchers.find((x) => x.transferId === v.transferId && x.id !== v.id);
        counter = pair ? cashAcct.get(pair.accountId) ?? "111" : "111";
        break;
      }
      default: counter = v.direction === "in" ? "711" : "811";
    }
    const lines = v.direction === "in" ? [dr(cash, v.amount), cr(counter, v.amount)] : [dr(counter, v.amount), cr(cash, v.amount)];
    push({ id: v.id, date: v.date, ref: v.code, description: v.label || v.note || v.party, lines });
  }

  // Đề nghị thanh toán: approved claims, reversed on the day they are cancelled.
  for (const c of data.expenseClaims ?? []) {
    if (c.status !== "approved") continue;
    const t = claimTotals(c);
    const toAdvance = c.toAdvance ?? 0;
    const lines: JournalLine[] = [
      ...c.lines.map((l) => dr(l.account, l.amount)),
      ...(t.vat ? [dr("133", t.vat)] : []),
      ...(t.purchase ? [dr("331", t.purchase)] : []),
      ...(toAdvance ? [cr("141", toAdvance)] : []),
      ...(t.total - toAdvance ? [cr("338", t.total - toAdvance)] : []),
    ];
    const description = `${c.description} — ${c.employee} chi${c.invoice ? ` · HĐ ${c.invoice.no}` : ""}`;
    push({ id: c.id, date: c.date, ref: c.code, description, lines });
    if (c.voidedAt)
      push({
        id: `${c.id}_void`, date: c.voidedAt, ref: `${c.code}-H`, description: `Hủy ${c.code}: ${c.voidReason ?? ""}`,
        lines: lines.map((l) => ({ account: l.account, debit: l.credit, credit: l.debit })),
      });
  }

  // Phiếu kế toán khác: only approved ones are posted.
  for (const j of data.journalVouchers ?? []) {
    if (j.status !== "approved") continue;
    push({
      id: j.id,
      date: j.date,
      ref: j.code,
      description: j.description,
      lines: j.lines.map((l) => ({ account: l.account, debit: l.debit, credit: l.credit })),
    });
  }

  entries.sort((a, b) => (a.date === b.date ? a.ref.localeCompare(b.ref) : a.date < b.date ? -1 : 1));
  return entries;
}

export interface TrialRow {
  account: LedgerAccount;
  openingDebit: number;
  openingCredit: number;
  debit: number;
  credit: number;
  closingDebit: number;
  closingCredit: number;
}

function split(balance: number): [number, number] {
  return balance >= 0 ? [balance, 0] : [0, -balance];
}

/** Bảng cân đối tài khoản (mẫu F01-DNN): every account in the chart. */
export function trialBalance(journal: JournalEntry[], from: ISODate, to: ISODate): TrialRow[] {
  return CHART_OF_ACCOUNTS.map((account) => {
    let before = 0;
    let debit = 0;
    let credit = 0;
    for (const e of journal) {
      if (e.date > to) continue;
      for (const l of e.lines) {
        if (l.account !== account.code) continue;
        if (e.date < from) before += l.debit - l.credit;
        else {
          debit += l.debit;
          credit += l.credit;
        }
      }
    }
    const [openingDebit, openingCredit] = split(before);
    const [closingDebit, closingCredit] = split(before + debit - credit);
    return { account, openingDebit, openingCredit, debit, credit, closingDebit, closingCredit };
  });
}

/** True when a trial-balance row has nothing to show. */
export function isEmptyRow(r: TrialRow): boolean {
  return !r.openingDebit && !r.openingCredit && !r.debit && !r.credit;
}

/** Signed balance in the account's normal direction at a date (inclusive). */
export function accountBalance(journal: JournalEntry[], code: string, upTo: ISODate, from?: ISODate): number {
  let bal = 0;
  for (const e of journal) {
    if (e.date > upTo || (from && e.date < from)) continue;
    for (const l of e.lines) if (l.account === code) bal += l.debit - l.credit;
  }
  const v = debitNormal(accountOf(code)) ? bal : -bal;
  return v === 0 ? 0 : v; // no -0
}

export interface ProfitAndLoss {
  /** 511, net of cancellations. */
  revenue: number;
  cogs: number;
  grossProfit: number;
  /** 6421 */
  selling: number;
  /** 6422 */
  admin: number;
  /** 515 */
  finIncome: number;
  /** 635 */
  finExpense: number;
  /** Lợi nhuận thuần từ hoạt động kinh doanh (B02-DNN mã 30). */
  operatingProfit: number;
  otherIncome: number;
  otherExpense: number;
  otherProfit: number;
  /** Tổng lợi nhuận kế toán trước thuế (mã 50). */
  profitBeforeTax: number;
  /** 821 */
  cit: number;
  /** Lợi nhuận sau thuế (mã 60). */
  netProfit: number;
}

export function profitAndLoss(journal: JournalEntry[], from: ISODate, to: ISODate): ProfitAndLoss {
  const b = (code: string) => accountBalance(journal, code, to, from);
  const revenue = b("511");
  const cogs = b("632");
  const selling = b("6421");
  const admin = b("6422");
  const finIncome = b("515");
  const finExpense = b("635");
  const otherIncome = b("711");
  const otherExpense = b("811");
  const cit = b("821");
  const grossProfit = revenue - cogs;
  const operatingProfit = grossProfit + finIncome - finExpense - selling - admin;
  const otherProfit = otherIncome - otherExpense;
  const profitBeforeTax = operatingProfit + otherProfit;
  return {
    revenue, cogs, grossProfit, selling, admin, finIncome, finExpense, operatingProfit,
    otherIncome, otherExpense, otherProfit, profitBeforeTax, cit,
    netProfit: profitBeforeTax - cit,
  };
}

export interface BalanceSheetRow {
  code: string;
  name: string;
  amount: number;
}

export interface BalanceSheet {
  assets: BalanceSheetRow[];
  liabilities: BalanceSheetRow[];
  equity: BalanceSheetRow[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
}

/**
 * Balances by account at a date. Profit not yet closed into 421 (the ledger
 * holds no closing entries) is added to 421, so assets = liabilities + equity
 * at any date. Accounts with a zero balance are left out.
 */
export function balanceSheet(journal: JournalEntry[], at: ISODate): BalanceSheet {
  const rows = (type: AccountType) =>
    CHART_OF_ACCOUNTS.filter((a) => a.type === type && a.code !== "421")
      .map((a) => {
        const amount = accountBalance(journal, a.code, at);
        // A contra asset (214) is shown as a negative asset.
        return { code: a.code, name: a.name, amount: a.contra ? -amount : amount };
      })
      .filter((r) => Math.abs(r.amount) >= 0.5);
  const assets = rows("asset");
  const liabilities = rows("liability");
  const retained = accountBalance(journal, "421", at) + profitAndLoss(journal, "0000-01-01", at).netProfit;
  const equity = [...rows("equity"), { code: "421", name: "Lợi nhuận sau thuế chưa phân phối", amount: retained }];
  const sum = (r: { amount: number }[]) => r.reduce((s, x) => s + x.amount, 0);
  return {
    assets, liabilities, equity,
    totalAssets: sum(assets),
    totalLiabilities: sum(liabilities),
    totalEquity: sum(equity),
  };
}

/**
 * Bút toán kết chuyển cuối kỳ: revenue and expense accounts closed into 911,
 * and the result into 421. Shown for the period; not posted to the journal,
 * so period reports keep their detail.
 */
export function closingEntries(journal: JournalEntry[], from: ISODate, to: ISODate): JournalEntry[] {
  const out: JournalEntry[] = [];
  let result = 0;
  for (const a of CHART_OF_ACCOUNTS) {
    if (a.type !== "revenue" && a.type !== "expense") continue;
    const amount = Math.round(accountBalance(journal, a.code, to, from));
    if (!amount) continue;
    if (a.type === "revenue") {
      result += amount;
      out.push({ id: `kc-${a.code}`, date: to, ref: "KC", description: `Kết chuyển ${a.name}`, lines: [dr(a.code, amount), cr("911", amount)] });
    } else {
      result -= amount;
      out.push({ id: `kc-${a.code}`, date: to, ref: "KC", description: `Kết chuyển ${a.name}`, lines: [dr("911", amount), cr(a.code, amount)] });
    }
  }
  if (result > 0) out.push({ id: "kc-421", date: to, ref: "KC", description: "Kết chuyển lãi", lines: [dr("911", result), cr("421", result)] });
  if (result < 0) out.push({ id: "kc-421", date: to, ref: "KC", description: "Kết chuyển lỗ", lines: [dr("421", -result), cr("911", -result)] });
  return out;
}
