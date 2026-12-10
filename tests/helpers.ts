import { buildJournal, balanceSheet, trialBalance } from "@/lib/erp/ledger";
import { seedData } from "@/lib/erp/seed";
import type { ErpData } from "@/lib/erp/types";

export const TODAY = "2026-12-10";

export function demo(): ErpData {
  return seedData(TODAY);
}

/** Every journal entry balances, and so does the balance sheet. */
export function expectBooksBalance(data: ErpData, at = "2099-12-31") {
  const journal = buildJournal(data);
  for (const e of journal) {
    const d = e.lines.reduce((s, l) => s + l.debit, 0);
    const c = e.lines.reduce((s, l) => s + l.credit, 0);
    if (Math.abs(d - c) > 0.5) throw new Error(`Unbalanced entry ${e.ref} ${e.description}: ${d} ≠ ${c}`);
  }
  const tb = trialBalance(journal, "0000-01-01", at);
  const debit = tb.reduce((s, r) => s + r.debit, 0);
  const credit = tb.reduce((s, r) => s + r.credit, 0);
  if (Math.abs(debit - credit) > 0.5) throw new Error(`Trial balance off: ${debit} ≠ ${credit}`);
  const bs = balanceSheet(journal, at);
  if (Math.abs(bs.totalAssets - bs.totalLiabilities - bs.totalEquity) > 1)
    throw new Error(`Balance sheet off: ${bs.totalAssets} ≠ ${bs.totalLiabilities} + ${bs.totalEquity}`);
}
