/**
 * General ledger, derived from source documents. Account codes follow the
 * Vietnamese chart of accounts (Thông tư 133/2016/TT-BTC, simplified).
 */
import { isPosted, orderTotals, purchaseTotal } from "./ops";
import type { CashAccountKind, ErpData, ISODate, ItemKind } from "./types";

export type AccountType = "asset" | "liability" | "equity" | "revenue" | "expense";

export interface LedgerAccount {
  code: string;
  name: string;
  type: AccountType;
}

export const CHART_OF_ACCOUNTS: LedgerAccount[] = [
  { code: "111", name: "Tiền mặt", type: "asset" },
  { code: "112", name: "Tiền gửi ngân hàng / ví điện tử", type: "asset" },
  { code: "131", name: "Phải thu của khách hàng", type: "asset" },
  { code: "152", name: "Nguyên liệu, vật liệu", type: "asset" },
  { code: "154", name: "Chi phí SXKD dở dang (cà phê rang chưa đóng gói)", type: "asset" },
  { code: "155", name: "Thành phẩm", type: "asset" },
  { code: "331", name: "Phải trả cho người bán", type: "liability" },
  { code: "3331", name: "Thuế GTGT phải nộp", type: "liability" },
  { code: "411", name: "Vốn đầu tư của chủ sở hữu", type: "equity" },
  { code: "511", name: "Doanh thu bán hàng và cung cấp dịch vụ", type: "revenue" },
  { code: "711", name: "Thu nhập khác", type: "revenue" },
  { code: "632", name: "Giá vốn hàng bán", type: "expense" },
  { code: "641", name: "Chi phí bán hàng", type: "expense" },
  { code: "642", name: "Chi phí quản lý doanh nghiệp", type: "expense" },
  { code: "811", name: "Chi phí khác", type: "expense" },
];

export const ACCOUNT_NAME: Record<string, string> = Object.fromEntries(
  CHART_OF_ACCOUNTS.map((a) => [a.code, a.name])
);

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
    const total = purchaseTotal(p);
    const lines = [...byAcc].map(([acc, v]) => dr(acc, Math.round(v)));
    const diff = total - lines.reduce((s, l) => s + l.debit, 0);
    if (lines.length && diff) lines[0].debit += diff;
    push({
      id: `${p.id}-in`,
      date: p.receivedDate ?? p.date,
      ref: p.code,
      description: `Nhập kho — ${supplierName.get(p.supplierId) ?? ""}`,
      lines: [...lines, cr("331", total)],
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
      case "expense_selling": counter = "641"; break;
      case "expense_admin": counter = "642"; break;
      case "tax_payment": counter = "3331"; break;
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

/** Signed balance in the account's normal direction at a date (inclusive). */
export function accountBalance(journal: JournalEntry[], code: string, upTo: ISODate, from?: ISODate): number {
  const acc = CHART_OF_ACCOUNTS.find((a) => a.code === code);
  const debitNormal = acc?.type === "asset" || acc?.type === "expense";
  let bal = 0;
  for (const e of journal) {
    if (e.date > upTo || (from && e.date < from)) continue;
    for (const l of e.lines) if (l.account === code) bal += l.debit - l.credit;
  }
  return debitNormal ? bal : -bal;
}

export interface ProfitAndLoss {
  revenue: number;
  cogs: number;
  grossProfit: number;
  selling: number;
  admin: number;
  operatingProfit: number;
  otherIncome: number;
  otherExpense: number;
  netProfit: number;
}

export function profitAndLoss(journal: JournalEntry[], from: ISODate, to: ISODate): ProfitAndLoss {
  const b = (code: string) => accountBalance(journal, code, to, from);
  const revenue = b("511");
  const cogs = b("632");
  const selling = b("641");
  const admin = b("642");
  const otherIncome = b("711");
  const otherExpense = b("811");
  const grossProfit = revenue - cogs;
  const operatingProfit = grossProfit - selling - admin;
  return {
    revenue, cogs, grossProfit, selling, admin, operatingProfit, otherIncome, otherExpense,
    netProfit: operatingProfit + otherIncome - otherExpense,
  };
}

export interface BalanceSheet {
  assets: { code: string; name: string; amount: number }[];
  liabilities: { code: string; name: string; amount: number }[];
  equity: { code: string; name: string; amount: number }[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
}

export function balanceSheet(journal: JournalEntry[], at: ISODate): BalanceSheet {
  const rows = (type: AccountType) =>
    CHART_OF_ACCOUNTS.filter((a) => a.type === type).map((a) => ({
      code: a.code,
      name: a.name,
      amount: accountBalance(journal, a.code, at),
    }));
  const assets = rows("asset");
  const liabilities = rows("liability");
  const equityRows = rows("equity");
  const retained = profitAndLoss(journal, "0000-01-01", at).netProfit;
  const equity = [...equityRows, { code: "421", name: "Lợi nhuận sau thuế chưa phân phối", amount: retained }];
  const sum = (r: { amount: number }[]) => r.reduce((s, x) => s + x.amount, 0);
  return {
    assets, liabilities, equity,
    totalAssets: sum(assets),
    totalLiabilities: sum(liabilities),
    totalEquity: sum(equity),
  };
}
