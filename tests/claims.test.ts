import { describe, expect, it } from "vitest";
import { applyCommand, stampSigner, type Command } from "@/lib/erp/commands";
import { accountBalance, buildJournal } from "@/lib/erp/ledger";
import { cashWarnings, vatSummary } from "@/lib/erp/accounting";
import { commandDenial } from "@/lib/erp/permissions";
import { personBalance, purchasePaid, type ClaimInput } from "@/lib/erp/ops";
import { blankData } from "@/lib/erp/seed";
import type { ErpData } from "@/lib/erp/types";
import { expectBooksBalance } from "./helpers";

const AT = "2026-12-01T08:00:00.000Z";
const KE_TOAN = { id: "u-kt", name: "Kế toán" };
const HUONG = { id: "u-h", name: "Lưu Thanh Hương" };

function apply(data: ErpData, cmd: Command, by = KE_TOAN) {
  return applyCommand(data, stampSigner(cmd, by, AT));
}

function base() {
  let d = blankData("2026-01-01");
  const cash = d.cashAccounts.find((a) => a.kind === "cash")!;
  const bank = d.cashAccounts.find((a) => a.kind === "bank")!;
  d = apply(d, { type: "upsertCashAccount", account: { ...cash, openingBalance: 50_000_000 } }).data;
  d = apply(d, { type: "upsertCashAccount", account: { ...bank, openingBalance: 100_000_000 } }).data;
  return { d, cash: cash.id, bank: bank.id };
}

const claim = (p: Partial<ClaimInput> = {}): ClaimInput => ({
  date: "2026-03-02", employee: "Lưu Thanh Hương", description: "Gửi mẫu DHL đi Thái Lan", seller: "DHL Việt Nam", sellerTaxCode: "0300000000",
  paidBy: "bank", lines: [{ account: "6421", label: "Phí gửi mẫu", amount: 1_000_000, vatRate: 8 }], invoice: { no: "456", symbol: "1C26TDH", date: "2026-03-02" }, ...p,
});

describe("đề nghị thanh toán (hoàn ứng)", () => {
  it("books the expense on the day spent, owes the person, and clears it with a reimbursement", () => {
    const { d, bank } = base();
    let r = apply(d, { type: "createClaim", input: claim() }, HUONG);
    const id = r.createdId!;
    expect(buildJournal(r.data).some((e) => e.id === id)).toBe(false); // draft: not in the books
    expect(() => apply(r.data, { type: "approveClaim", id }, HUONG)).toThrow(/tự duyệt/);
    r = apply(r.data, { type: "approveClaim", id });
    let j = buildJournal(r.data);
    expect(accountBalance(j, "6421", "2026-03-31")).toBe(1_000_000);
    expect(accountBalance(j, "133", "2026-03-31")).toBe(80_000);
    expect(accountBalance(j, "338", "2026-03-31")).toBe(1_080_000);
    expect(personBalance(r.data, "lưu  thanh hương")).toMatchObject({ owed: 1_080_000, advance: 0 });
    expect(vatSummary(r.data, "2026-03-01", "2026-03-31").input[0]).toMatchObject({ ref: "DNTT0001", invoiceNo: "456", vat: 80_000 });

    const pay = (amount: number) => apply(r.data, { type: "createVoucher", input: { date: "2026-03-05", direction: "out", accountId: bank, amount, category: "reimbursement", label: "Hoàn ứng", party: "Lưu Thanh Hương", note: "" } });
    expect(() => pay(2_000_000)).toThrow(/chỉ còn nợ/);
    r = pay(1_080_000);
    j = buildJournal(r.data);
    expect(accountBalance(j, "338", "2026-03-31")).toBe(0);
    expect(accountBalance(j, "112", "2026-03-31")).toBe(100_000_000 - 1_080_000);
    expect(personBalance(r.data, "Lưu Thanh Hương").owed).toBe(0);
    expectBooksBalance(r.data);
    // Already paid back: cancelling the claim would leave the person owing the company.
    expect(() => apply(r.data, { type: "voidClaim", id, date: "2026-03-10", reason: "nhầm" })).toThrow(/hoàn ứng/);
  });

  it("settles an advance first, and the person returns what is left", () => {
    const { d, cash } = base();
    let r = apply(d, { type: "createVoucher", input: { date: "2026-03-01", direction: "out", accountId: cash, amount: 3_000_000, category: "advance_out", label: "Tạm ứng", party: "Lưu Thanh Hương", note: "" } });
    expect(personBalance(r.data, "Lưu Thanh Hương").advance).toBe(3_000_000);
    r = apply(r.data, { type: "createClaim", input: claim({ lines: [{ account: "6422", label: "Công tác Sơn La", amount: 2_000_000 }], invoice: undefined }) }, HUONG);
    r = apply(r.data, { type: "approveClaim", id: r.createdId! });
    expect(r.data.expenseClaims[0].toAdvance).toBe(2_000_000);
    expect(personBalance(r.data, "Lưu Thanh Hương")).toMatchObject({ advance: 1_000_000, owed: 0 });
    const ret = (amount: number) => apply(r.data, { type: "createVoucher", input: { date: "2026-03-04", direction: "in", accountId: cash, amount, category: "advance_return", label: "Hoàn tạm ứng", party: "Lưu Thanh Hương", note: "" } });
    expect(() => ret(1_500_000)).toThrow(/tạm ứng/);
    r = ret(1_000_000);
    const j = buildJournal(r.data);
    expect(accountBalance(j, "141", "2026-03-31")).toBe(0);
    expect(accountBalance(j, "6422", "2026-03-31")).toBe(2_000_000);
    expect(accountBalance(j, "111", "2026-03-31")).toBe(48_000_000);
    expectBooksBalance(r.data);
  });

  it("pays a supplier's purchase from someone's pocket (Nợ 331) and flags cash of 5 million or more", () => {
    let { d } = base();
    const s = apply(d, { type: "upsertSupplier", input: { name: "Hộ Lò Văn B", phone: "", address: "Mai Sơn", note: "", kind: "farmer", idNumber: "014" } });
    d = apply(s.data, { type: "createPurchase", receive: true, input: { date: "2026-04-01", supplierId: s.createdId!, note: "", lines: [{ itemId: "nvl-green", qty: 100, unitCost: 60_000 }] } }).data;
    const p = d.purchases.at(-1)!;
    const input = claim({ date: "2026-04-01", description: "Trả tiền nhân", seller: "Hộ Lò Văn B", paidBy: "cash", lines: [], invoice: undefined, purchaseId: p.id, purchaseAmount: 6_000_000 });
    expect(() => apply(d, { type: "createClaim", input: { ...input, purchaseAmount: 7_000_000 } })).toThrow(/vượt quá/);
    let r = apply(d, { type: "createClaim", input });
    r = apply(r.data, { type: "approveClaim", id: r.createdId! }, HUONG);
    expect(purchasePaid(r.data, p.id)).toBe(6_000_000);
    const j = buildJournal(r.data);
    expect(accountBalance(j, "331", "2026-04-30")).toBe(0);
    expect(accountBalance(j, "338", "2026-04-30")).toBe(6_000_000);
    const w = cashWarnings(r.data, "2026-04-01", "2026-04-30");
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ party: "Hộ Lò Văn B", farmer: true, codes: ["DNTT0001"] });
    expectBooksBalance(r.data);
  });

  it("reverses a cancelled claim on the cancel date and keeps it on file", () => {
    const { d } = base();
    let r = apply(d, { type: "createClaim", input: claim() }, HUONG);
    const id = r.createdId!;
    r = apply(r.data, { type: "approveClaim", id });
    r = apply(r.data, { type: "voidClaim", id, date: "2026-04-02", reason: "Hóa đơn sai MST" });
    const j = buildJournal(r.data);
    expect(accountBalance(j, "338", "2026-03-31")).toBe(1_080_000);
    expect(accountBalance(j, "338", "2026-04-30")).toBe(0);
    expect(accountBalance(j, "6421", "2026-04-30")).toBe(0);
    expect(vatSummary(r.data, "2026-04-01", "2026-04-30").inputVat).toBe(-80_000);
    expect(personBalance(r.data, "Lưu Thanh Hương").owed).toBe(0);
    expect(r.data.expenseClaims).toHaveLength(1);
  });

  it("checks the claim itself", () => {
    const { d } = base();
    expect(() => apply(d, { type: "createClaim", input: claim({ invoice: undefined }) })).toThrow(/số hóa đơn/);
    expect(() => apply(d, { type: "createClaim", input: claim({ lines: [{ account: "152", label: "", amount: 1 }] }) })).toThrow(/TK/);
    expect(() => apply(d, { type: "createClaim", input: claim({ lines: [] }) })).toThrow(/ít nhất 1/);
    let r = apply(d, { type: "createClaim", input: claim() }, HUONG);
    expect(() => apply(r.data, { type: "deleteClaim", id: r.createdId! })).toThrow(/người lập/);
    r = apply(r.data, { type: "rejectClaim", id: r.createdId!, reason: "Thiếu hóa đơn gốc" });
    expect(r.data.expenseClaims[0].status).toBe("rejected");
    r = apply(r.data, { type: "deleteClaim", id: r.data.expenseClaims[0].id }, HUONG);
    expect(r.data.expenseClaims).toHaveLength(0);
  });

  it("lets staff claim only what they spent themselves", () => {
    const d = blankData("2026-01-01");
    const cmd = (employee: string) => stampSigner({ type: "createClaim", input: claim({ employee }) }, HUONG, AT);
    expect(commandDenial("sales", cmd("Lưu Thanh Hương"), d)).toBeNull();
    expect(commandDenial("sales", cmd("Lê Thị Hoà"), d)).toMatch(/mình đã chi/);
    expect(commandDenial("accountant", cmd("Lê Thị Hoà"), d)).toBeNull();
    expect(commandDenial("production", stampSigner({ type: "approveClaim", id: "x" }, HUONG, AT), d)).not.toBeNull();
    expect(commandDenial("sales", { type: "createVoucher", input: { date: "2026-03-01", direction: "out", accountId: "a", amount: 1, category: "reimbursement", label: "", party: "x", note: "" } }, d)).not.toBeNull();
  });
});
