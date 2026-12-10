import { describe, expect, it } from "vitest";
import { buildJournal, profitAndLoss, trialBalance } from "@/lib/erp/ledger";
import { cashBalance, onHand } from "@/lib/erp/ops";
import { blankData } from "@/lib/erp/seed";
import { demo, expectBooksBalance, TODAY } from "./helpers";

describe("ledger on demo data", () => {
  it("balances every entry, the trial balance and the balance sheet", () => {
    expectBooksBalance(demo());
  });

  it("produces the same figures every time (ids differ, amounts do not)", () => {
    const tb = () => trialBalance(buildJournal(demo()), "0000-01-01", TODAY).map((r) => [r.account.code, r.debit, r.credit]);
    expect(tb()).toEqual(tb());
  });

  it("never leaves stock or cash negative", () => {
    const d = demo();
    for (const i of d.items) expect(onHand(d, i.id)).toBeGreaterThanOrEqual(0);
    for (const a of d.cashAccounts) expect(cashBalance(d, a.id)).toBeGreaterThanOrEqual(0);
  });

  it("reports revenue for the demo period", () => {
    const pl = profitAndLoss(buildJournal(demo()), "0000-01-01", TODAY);
    expect(pl.revenue).toBeGreaterThan(0);
    expect(pl.grossProfit).toBeLessThan(pl.revenue);
  });

  it("balances blank data", () => {
    expectBooksBalance(blankData(TODAY));
  });
});
