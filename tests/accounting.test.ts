import { describe, expect, it } from "vitest";
import { applyCommand, stampSigner, type Command } from "@/lib/erp/commands";
import { accountBalance, balanceSheet, buildJournal, closingEntries, profitAndLoss } from "@/lib/erp/ledger";
import { cashWarnings, farmerRegister, financialPosition, incomeStatement, vatSummary } from "@/lib/erp/accounting";
import { commandDenial } from "@/lib/erp/permissions";
import { purchaseTotal } from "@/lib/erp/ops";
import { blankData } from "@/lib/erp/seed";
import type { ErpData } from "@/lib/erp/types";
import { demo, expectBooksBalance } from "./helpers";

const AT = "2026-12-01T08:00:00.000Z";
const KE_TOAN = { id: "u-kt", name: "Kế toán" };
const GIAM_DOC = { id: "u-gd", name: "Giám đốc" };

function apply(data: ErpData, cmd: Command, by = KE_TOAN) {
  return applyCommand(data, stampSigner(cmd, by, AT));
}

/** Cash in the till and the bank, one farmer and one invoicing supplier. */
function base() {
  let d = blankData("2026-01-01");
  const cash = d.cashAccounts.find((a) => a.kind === "cash")!;
  const bank = d.cashAccounts.find((a) => a.kind === "bank")!;
  d = apply(d, { type: "upsertCashAccount", account: { ...cash, openingBalance: 100_000_000 } }).data;
  d = apply(d, { type: "upsertCashAccount", account: { ...bank, openingBalance: 200_000_000 } }).data;
  let r = apply(d, { type: "upsertSupplier", input: { name: "Hộ Lò Văn A", phone: "", address: "Bản Lọng Khoang, Mai Sơn", note: "", kind: "farmer", idNumber: "014090001234" } });
  d = r.data;
  const farmer = r.createdId!;
  r = apply(d, { type: "upsertSupplier", input: { name: "Công ty Bao bì", phone: "", address: "Hà Nội", note: "", kind: "company", taxCode: "0101234567" } });
  return { d: r.data, farmer, company: r.createdId!, cash: cash.id, bank: bank.id };
}

describe("purchases with input VAT", () => {
  it("books goods to stock, VAT to 133 and the total to 331", () => {
    const { d, company } = base();
    const r = apply(d, {
      type: "createPurchase", receive: true,
      input: { date: "2026-02-01", supplierId: company, note: "", lines: [{ itemId: "nvl-green", qty: 10, unitCost: 100_000 }], vatRate: 8, invoice: { no: "123", symbol: "1C26TAA", date: "2026-02-01" } },
    });
    const p = r.data.purchases.at(-1)!;
    expect(purchaseTotal(p)).toBe(1_080_000);
    const j = buildJournal(r.data);
    expect(accountBalance(j, "133", "2026-12-31")).toBe(80_000);
    expect(accountBalance(j, "152", "2026-12-31")).toBe(1_000_000);
    expect(accountBalance(j, "331", "2026-12-31")).toBe(1_080_000);
    expectBooksBalance(r.data);
    const vat = vatSummary(r.data, "2026-02-01", "2026-02-28");
    expect(vat.input).toHaveLength(1);
    expect(vat.input[0]).toMatchObject({ invoiceNo: "123", taxCode: "0101234567", vat: 80_000 });
  });

  it("requires an invoice number when there is VAT, and refuses VAT on farmer purchases", () => {
    const { d, company, farmer } = base();
    const lines = [{ itemId: "nvl-green", qty: 1, unitCost: 100_000 }];
    expect(() => apply(d, { type: "createPurchase", receive: false, input: { date: "2026-02-01", supplierId: company, note: "", lines, vatRate: 10 } })).toThrow(/số hóa đơn/);
    expect(() => apply(d, { type: "createPurchase", receive: false, input: { date: "2026-02-01", supplierId: company, note: "", lines, vatRate: 7, invoice: { no: "1", symbol: "", date: "" } } })).toThrow(/Thuế suất/);
    expect(() => apply(d, { type: "createPurchase", receive: false, input: { date: "2026-02-01", supplierId: farmer, note: "", lines, vatRate: 5, invoice: { no: "1", symbol: "", date: "" } } })).toThrow(/nông hộ/);
  });

  it("does not let a supplier with purchases switch between company and farmer", () => {
    const { d, farmer } = base();
    const r = apply(d, { type: "createPurchase", receive: true, input: { date: "2026-02-01", supplierId: farmer, note: "", lines: [{ itemId: "nvl-green", qty: 1, unitCost: 1 }] } });
    const s = r.data.suppliers.find((x) => x.id === farmer)!;
    expect(() => apply(r.data, { type: "upsertSupplier", input: { ...s, kind: "company" } })).toThrow(/không đổi được loại/);
  });
});

describe("farmer purchase register and cash payments", () => {
  function bought() {
    const { d, farmer, company, cash, bank } = base();
    let r = apply(d, { type: "createPurchase", receive: true, input: { date: "2026-03-02", supplierId: farmer, note: "", lines: [{ itemId: "nvl-green", qty: 100, unitCost: 120_000 }] } });
    const p = r.createdId!;
    r = apply(r.data, { type: "createVoucher", input: { date: "2026-03-02", direction: "out", accountId: cash, amount: 6_000_000, category: "supplier_payment", label: "Trả nông hộ", refType: "purchase", refId: p, party: "", note: "" } });
    r = apply(r.data, { type: "createVoucher", input: { date: "2026-03-02", direction: "out", accountId: bank, amount: 6_000_000, category: "supplier_payment", label: "Trả nông hộ", refType: "purchase", refId: p, party: "", note: "" } });
    return { d: r.data, farmer, company, cash };
  }

  it("lists received farmer purchases with CCCD and payments split by cash and bank", () => {
    const { d } = bought();
    const reg = farmerRegister(d, "2026-03-01", "2026-03-31");
    expect(reg.rows).toHaveLength(1);
    expect(reg.rows[0]).toMatchObject({ supplierName: "Hộ Lò Văn A", idNumber: "014090001234", qty: 100, amount: 12_000_000 });
    expect(reg.total).toBe(12_000_000);
    expect(reg.paidCash).toBe(6_000_000);
    expect(reg.paidBank).toBe(6_000_000);
    expect(reg.issues).toEqual([]);
    expect(farmerRegister(d, "2026-04-01", "2026-04-30").rows).toHaveLength(0);
  });

  it("flags missing CCCD", () => {
    const { d, farmer } = bought();
    const s = d.suppliers.find((x) => x.id === farmer)!;
    const next = apply(d, { type: "upsertSupplier", input: { ...s, idNumber: "" } }).data;
    expect(farmerRegister(next, "2026-03-01", "2026-03-31").issues[0]).toMatch(/CCCD/);
  });

  it("warns about cash paid to one party in one day from 5 million, and drops cancelled vouchers", () => {
    const { d, cash } = bought();
    const w = cashWarnings(d, "2026-03-01", "2026-03-31");
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ party: "Hộ Lò Văn A", amount: 6_000_000, farmer: true });
    // Two small cash expenses to the same party the same day add up.
    let r = apply(d, { type: "createVoucher", input: { date: "2026-03-05", direction: "out", accountId: cash, amount: 3_000_000, category: "expense_admin", label: "Sửa máy", party: "Thợ Hùng", note: "" } });
    r = apply(r.data, { type: "createVoucher", input: { date: "2026-03-05", direction: "out", accountId: cash, amount: 2_500_000, category: "expense_admin", label: "Sửa máy", party: "thợ hùng", note: "" } });
    expect(cashWarnings(r.data, "2026-03-05", "2026-03-05")).toHaveLength(1);
    const first = r.data.vouchers.find((v) => v.date === "2026-03-05")!;
    r = apply(r.data, { type: "voidVoucher", id: first.id, date: "2026-03-06", reason: "Nhập nhầm" });
    expect(cashWarnings(r.data, "2026-03-05", "2026-03-06")).toHaveLength(0);
  });
});

describe("journal vouchers (phiếu kế toán khác)", () => {
  const accrual: Command = {
    type: "createJournal",
    input: { date: "2026-04-30", description: "Trích lương tháng 4", lines: [{ account: "6422", debit: 20_000_000, credit: 0 }, { account: "334", debit: 0, credit: 20_000_000 }] },
  };

  it("posts only after someone else approves", () => {
    const { d } = base();
    let r = apply(d, accrual, KE_TOAN);
    const id = r.createdId!;
    const jv = r.data.journalVouchers.find((j) => j.id === id)!;
    expect(jv).toMatchObject({ code: "PKT0001", status: "draft", preparedBy: "Kế toán", preparedById: "u-kt" });
    expect(accountBalance(buildJournal(r.data), "334", "2026-12-31")).toBe(0);
    expect(() => apply(r.data, { type: "approveJournal", id }, KE_TOAN)).toThrow(/không được tự duyệt/);
    r = apply(r.data, { type: "approveJournal", id }, GIAM_DOC);
    expect(r.data.journalVouchers[0]).toMatchObject({ status: "approved", approvedBy: "Giám đốc" });
    const j = buildJournal(r.data);
    expect(accountBalance(j, "334", "2026-12-31")).toBe(20_000_000);
    expect(profitAndLoss(j, "2026-04-01", "2026-04-30").admin).toBe(20_000_000);
    expectBooksBalance(r.data);
  });

  it("ignores a forged signature: the signer is always the stamped user", () => {
    const { d } = base();
    const forged = { ...accrual, by: GIAM_DOC } as Command;
    const r = apply(d, forged, KE_TOAN);
    expect(r.data.journalVouchers[0].preparedBy).toBe("Kế toán");
  });

  it("rejects unbalanced lines, unknown accounts and accounts kept by documents", () => {
    const { d } = base();
    const make = (lines: { account: string; debit: number; credit: number }[]) =>
      apply(d, { type: "createJournal", input: { date: "2026-04-30", description: "x", lines } });
    expect(() => make([{ account: "6422", debit: 10, credit: 0 }, { account: "334", debit: 0, credit: 9 }])).toThrow(/phải bằng/);
    expect(() => make([{ account: "999", debit: 10, credit: 0 }, { account: "334", debit: 0, credit: 10 }])).toThrow(/không có trong hệ thống/);
    expect(() => make([{ account: "6422", debit: 10, credit: 0 }, { account: "111", debit: 0, credit: 10 }])).toThrow(/phiếu thu\/chi/);
    expect(() => make([{ account: "6422", debit: 10, credit: 10 }, { account: "334", debit: 0, credit: 0 }])).toThrow(/Nợ hoặc Có/);
    expect(() => apply(d, { type: "createJournal", input: { date: "2026-04-30", description: " ", lines: [] } })).toThrow(/diễn giải/);
  });

  it("cancels an approved voucher with an approved reversal, and deletes drafts", () => {
    const { d } = base();
    let r = apply(d, accrual, KE_TOAN);
    const id = r.createdId!;
    r = apply(r.data, { type: "approveJournal", id }, GIAM_DOC);
    expect(() => apply(r.data, { type: "deleteJournal", id })).toThrow(/phiếu đảo/);
    r = apply(r.data, { type: "voidJournal", id, date: "2026-05-02", reason: "Trích trùng" }, KE_TOAN);
    const [orig, rev] = r.data.journalVouchers;
    expect(orig.voidedBy).toBe(rev.id);
    expect(rev).toMatchObject({ status: "approved", reversalOf: id, date: "2026-05-02" });
    expect(accountBalance(buildJournal(r.data), "334", "2026-12-31")).toBe(0);
    expect(() => apply(r.data, { type: "voidJournal", id, date: "2026-05-03", reason: "x" })).toThrow(/đã được hủy/);

    const draft = apply(r.data, accrual);
    expect(apply(draft.data, { type: "deleteJournal", id: draft.createdId! }).data.journalVouchers).toHaveLength(2);
  });

  it("respects the period lock", () => {
    const { d } = base();
    const locked = apply(d, { type: "setPeriodLock", date: "2026-04-30", today: "2026-05-10" }).data;
    expect(() => apply(locked, accrual)).toThrow(/khóa sổ/);
  });

  it("lets accountants and admins prepare and approve, nobody else", () => {
    const cmd: Command = { type: "approveJournal", id: "x" };
    expect(commandDenial("accountant", cmd)).toBeNull();
    expect(commandDenial("admin", cmd)).toBeNull();
    expect(commandDenial("sales", cmd)).not.toBeNull();
    expect(commandDenial("production", accrual)).not.toBeNull();
  });
});

describe("statements", () => {
  it("B02-DNN and the financial position agree with the ledger on demo data", () => {
    const d = demo();
    const j = buildJournal(d);
    const lines = incomeStatement(j, "2026-01-01", "2026-12-31");
    const pl = profitAndLoss(j, "2026-01-01", "2026-12-31");
    expect(lines.find((l) => l.code === "60")!.amount).toBe(pl.netProfit);
    expect(lines.find((l) => l.code === "24")!.amount).toBe(pl.selling + pl.admin);
    const fp = financialPosition(j, "2026-12-31");
    expect(Math.abs(fp.totalAssets - fp.totalSources)).toBeLessThan(1);
    const bs = balanceSheet(j, "2026-12-31");
    expect(Math.abs(fp.totalAssets - bs.totalAssets)).toBeLessThan(1);
  });

  it("closing entries move every revenue and expense into 911 and the result into 421", () => {
    const j = buildJournal(demo());
    const kc = closingEntries(j, "2026-01-01", "2026-12-31");
    const net = profitAndLoss(j, "2026-01-01", "2026-12-31").netProfit;
    let n911 = 0;
    let n421 = 0;
    for (const e of kc) {
      const d = e.lines.reduce((s, l) => s + l.debit, 0);
      const c = e.lines.reduce((s, l) => s + l.credit, 0);
      expect(d).toBe(c);
      for (const l of e.lines) {
        if (l.account === "911") n911 += l.debit - l.credit;
        if (l.account === "421") n421 += l.credit - l.debit;
      }
    }
    expect(n911).toBe(0);
    expect(Math.abs(n421 - net)).toBeLessThanOrEqual(kc.length);
  });

  it("books CIT in 821 below profit before tax", () => {
    const { d } = base();
    let r = apply(d, { type: "createJournal", input: { date: "2026-12-31", description: "Thuế TNDN tạm tính", lines: [{ account: "821", debit: 1_000_000, credit: 0 }, { account: "3334", debit: 0, credit: 1_000_000 }] } });
    r = apply(r.data, { type: "approveJournal", id: r.createdId! }, GIAM_DOC);
    const pl = profitAndLoss(buildJournal(r.data), "2026-01-01", "2026-12-31");
    expect(pl.cit).toBe(1_000_000);
    expect(pl.netProfit).toBe(pl.profitBeforeTax - 1_000_000);
    expectBooksBalance(r.data);
  });
});
