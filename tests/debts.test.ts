import { describe, expect, it } from "vitest";
import { applyCommand, stampSigner, type Command } from "@/lib/erp/commands";
import { accountBalance, buildJournal } from "@/lib/erp/ledger";
import {
  creditDenial, customerOutstanding, debtsByParty, openPayables, openReceivables, partyStatement, reminderText,
} from "@/lib/erp/debts";
import { commandDenial } from "@/lib/erp/permissions";
import { usableQty } from "@/lib/erp/ops";
import type { ErpData } from "@/lib/erp/types";
import { demo, expectBooksBalance, TODAY } from "./helpers";

const ME = { id: "u1", name: "Kế toán" };
const run = (d: ErpData, cmd: Command) => applyCommand(d, stampSigner(cmd, ME, "2026-12-10T08:00:00Z"));

/** A customer of our own, and an item there is stock to sell. */
function setup() {
  let d = demo();
  const r = run(d, { type: "upsertCustomer", input: { name: "Quán Test", type: "cafe", phone: "0900000000", email: "", address: "", taxCode: "", note: "", paymentTerms: 10 }, today: "2026-11-01" });
  d = r.data;
  const item = d.items.find((i) => i.kind === "finished" && usableQty(d, i.id, "2026-11-01") >= 10)!;
  const order = (date: string, qty: number) => {
    const o = run(d, {
      type: "createOrder",
      input: { date, customerId: r.createdId!, channel: "b2b", lines: [{ itemId: item.id, qty, price: 100_000 }], discount: 0, shippingFee: 0, vatRate: 0, status: "confirmed", note: "" },
    });
    d = o.data;
    return o.createdId!;
  };
  return { get d() { return d; }, set d(v) { d = v; }, customerId: r.createdId!, order };
}

describe("công nợ", () => {
  it("statements of every customer and supplier add up to 131 and 331", () => {
    const d = demo();
    const j = buildJournal(d);
    const sum = (kind: "ar" | "ap", ids: string[]) => ids.reduce((s, id) => s + partyStatement(d, kind, id, "2000-01-01", "2099-12-31").closing, 0);
    expect(sum("ar", d.customers.map((c) => c.id))).toBe(Math.round(accountBalance(j, "131", "2099-12-31")));
    expect(sum("ap", d.suppliers.map((s) => s.id))).toBe(Math.round(accountBalance(j, "331", "2099-12-31")));
    // Open receivables are what the customers still owe (no overpayments in the demo).
    expect(openReceivables(d, TODAY).reduce((s, x) => s + x.due, 0)).toBe(Math.round(accountBalance(j, "131", "2099-12-31")));
  });

  it("dates each document by the party's own payment terms and ages it from there", () => {
    const t = setup();
    const id = t.order("2026-11-01", 2);
    const doc = openReceivables(t.d, "2026-11-25").find((x) => x.id === id)!;
    expect(doc.dueDate).toBe("2026-11-11");
    expect(doc.overdue).toBe(14);
    expect(doc.bucket).toBe("1-30");
    const party = debtsByParty(t.d, openReceivables(t.d, "2026-11-25")).find((p) => p.partyId === t.customerId)!;
    expect(party).toMatchObject({ terms: 10, total: 200_000, maxOverdue: 14 });
    expect(reminderText(t.d, party, "2026-11-25")).toContain("quá hạn 14 ngày");
    // Farmers are due on receipt, companies after 30 days.
    for (const p of openPayables(demo(), TODAY)) expect(p.dueDate >= p.date).toBe(true);
  });

  it("splits one payment over several orders, oldest due first", () => {
    const t = setup();
    const a = t.order("2026-11-01", 2);
    const b = t.order("2026-11-05", 3);
    const bank = t.d.cashAccounts.find((x) => x.kind === "bank")!.id;
    const pay = (amount: number) => run(t.d, { type: "settleParty", input: { kind: "ar", partyId: t.customerId, date: "2026-11-20", accountId: bank, amount, note: "" } });
    expect(() => pay(600_000)).toThrow(/vượt quá/);
    t.d = pay(350_000).data;
    const docs = openReceivables(t.d, "2026-11-20");
    expect(docs.find((x) => x.id === a)).toBeUndefined();
    expect(docs.find((x) => x.id === b)!.due).toBe(150_000);
    const st = partyStatement(t.d, "ar", t.customerId, "2026-11-03", "2026-11-30");
    expect(st.opening).toBe(200_000);
    expect(st.totalIncrease).toBe(300_000);
    expect(st.totalDecrease).toBe(350_000);
    expect(st.closing).toBe(150_000);
    expect(customerOutstanding(t.d, t.customerId)).toBe(150_000);
    expectBooksBalance(t.d);
  });

  it("stops staff confirming orders over the customer's credit limit; the admin may", () => {
    const t = setup();
    t.order("2026-11-01", 2);
    const c = t.d.customers.find((x) => x.id === t.customerId)!;
    t.d = run(t.d, { type: "upsertCustomer", input: { ...c, creditLimit: 400_000 }, today: "2026-11-01" }).data;
    expect(creditDenial(t.d, t.customerId, 200_000)).toBeNull();
    expect(creditDenial(t.d, t.customerId, 300_000)).toMatch(/Vượt hạn mức/);
    const item = t.d.orders.at(-1)!.lines[0].itemId;
    const draft = run(t.d, {
      type: "createOrder",
      input: { date: "2026-11-02", customerId: t.customerId, channel: "b2b", lines: [{ itemId: item, qty: 3, price: 100_000 }], discount: 0, shippingFee: 0, vatRate: 0, status: "draft", note: "" },
    });
    const confirm: Command = { type: "setOrderStatus", id: draft.createdId!, status: "confirmed" };
    expect(commandDenial("sales", confirm, draft.data)).toMatch(/hạn mức/);
    expect(commandDenial("production", confirm, draft.data)).not.toBeNull();
    expect(commandDenial("admin", confirm, draft.data)).toBeNull();
    expect(() => run(t.d, { type: "upsertCustomer", input: { ...c, paymentTerms: -1 }, today: "2026-11-01" })).toThrow(/Hạn thanh toán/);
  });
});
