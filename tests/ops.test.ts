import { describe, expect, it } from "vitest";
import { applyCommand, type Command } from "@/lib/erp/commands";
import { buildJournal, profitAndLoss } from "@/lib/erp/ledger";
import { cashBalance, onHand, orderPaid } from "@/lib/erp/ops";
import { blankData } from "@/lib/erp/seed";
import type { ErpData } from "@/lib/erp/types";
import { expectBooksBalance } from "./helpers";

/** Apply commands in order, returning the data and the id each one created. */
function run(data: ErpData, ...cmds: Command[]): { data: ErpData; ids: (string | undefined)[] } {
  const ids: (string | undefined)[] = [];
  for (const c of cmds) {
    const r = applyCommand(data, c);
    data = r.data;
    ids.push(r.createdId);
  }
  return { data, ids };
}

/** A small business: capital in the bank, green coffee bought, 20 bags roasted, one customer. */
function shop() {
  let d = blankData("2026-01-01");
  let r = run(
    d,
    { type: "upsertCashAccount", account: { ...d.cashAccounts[1], openingBalance: 50_000_000 } },
    { type: "upsertSupplier", input: { name: "Nông trại", phone: "", address: "", note: "" } }
  );
  d = r.data;
  const supplierId = r.ids[1]!;
  r = run(
    d,
    {
      type: "createPurchase",
      receive: true,
      input: {
        date: "2026-01-05",
        supplierId,
        note: "",
        lines: [
          { itemId: "nvl-green", qty: 30, unitCost: 140_000 },
          { itemId: "nvl-bag250", qty: 100, unitCost: 3_500 },
        ],
      },
    },
    { type: "upsertCustomer", today: "2026-01-06", input: { name: "Quán A", type: "cafe", phone: "0900000001", email: "", address: "HN", taxCode: "", note: "" } }
  );
  const customerId = r.ids[1]!;
  d = passQc(r.data, "2026-01-05");
  d = run(d, {
    type: "createRoast",
    input: {
      date: "2026-01-06", inputItemId: "nvl-green", kgIn: 15, outputItemId: "btp-roast", kgOut: 12.6,
      machine: "W15", profile: "Medium", roaster: "Hùng", note: "",
    },
  }).data;
  d = passQc(d, "2026-01-06");
  d = run(d, { type: "createProduction", input: { date: "2026-01-06", outputItemId: "tp-wb250", qty: 20, note: "Mẻ 1" } }).data;
  d = passQc(d, "2026-01-06");
  return { data: d, customerId };
}

/** Pass QC for every lot waiting for it. */
function passQc(data: ErpData, date: string): ErpData {
  for (const lot of data.lots.filter((l) => l.qcStatus === "pending"))
    data = run(data, { type: "recordQc", input: { date, lotId: lot.id, inspector: "QC", metrics: {}, result: "passed", note: "" } }).data;
  return data;
}

function confirmedOrder(data: ErpData, customerId: string, date = "2026-01-10") {
  const r = run(data, {
    type: "createOrder",
    input: {
      date, customerId, channel: "b2b", lines: [{ itemId: "tp-wb250", qty: 5, price: 200_000 }],
      discount: 0, shippingFee: 30_000, vatRate: 0.08, status: "confirmed", note: "",
    },
  });
  return { data: r.data, orderId: r.ids[0]! };
}

describe("cancelling a confirmed order", () => {
  it("returns stock with reversal moves and keeps the original sale", () => {
    const s = shop();
    const { data, orderId } = confirmedOrder(s.data, s.customerId);
    expect(onHand(data, "tp-wb250")).toBe(15);

    const after = run(data, { type: "setOrderStatus", id: orderId, status: "cancelled", date: "2026-02-03" }).data;
    expect(onHand(after, "tp-wb250")).toBe(20);
    const moves = after.stockMoves.filter((m) => m.refId === orderId);
    expect(moves.map((m) => [m.kind, m.qty, m.date])).toEqual([
      ["sale", -5, "2026-01-10"],
      ["sale_reversal", 5, "2026-02-03"],
    ]);
    expect(after.orders.find((o) => o.id === orderId)?.cancelledAt).toBe("2026-02-03");
    expectBooksBalance(after);
  });

  it("books the sale in its month and the reversal in the cancellation month", () => {
    const s = shop();
    const { data, orderId } = confirmedOrder(s.data, s.customerId);
    const after = run(data, { type: "setOrderStatus", id: orderId, status: "cancelled", date: "2026-02-03" }).data;
    const j = buildJournal(after);
    const jan = profitAndLoss(j, "2026-01-01", "2026-01-31");
    const feb = profitAndLoss(j, "2026-02-01", "2026-02-28");
    expect(jan.revenue).toBe(1_030_000); // 5 × 200k + 30k shipping
    expect(feb.revenue).toBe(-1_030_000);
    expect(jan.cogs + feb.cogs).toBeCloseTo(0);
    expect(profitAndLoss(j, "2026-01-01", "2026-12-31").netProfit).toBeCloseTo(0);
  });

  it("refuses a cancellation dated before the order", () => {
    const s = shop();
    const { data, orderId } = confirmedOrder(s.data, s.customerId);
    expect(() => run(data, { type: "setOrderStatus", id: orderId, status: "cancelled", date: "2026-01-09" })).toThrow(/trước ngày đơn/);
  });
});

describe("voiding vouchers", () => {
  it("reverses a receipt: the order is unpaid again, cash and books net to zero", () => {
    const s = shop();
    const placed = confirmedOrder(s.data, s.customerId);
    let data = placed.data;
    const orderId = placed.orderId;
    const bankBefore = cashBalance(data, "acc-bank");
    const r = run(data, {
      type: "createVoucher",
      input: {
        date: "2026-01-11", direction: "in", accountId: "acc-bank", amount: 500_000, category: "sale_receipt",
        label: "Thu tiền", refType: "order", refId: orderId, party: "Quán A", note: "",
      },
    });
    data = r.data;
    const receiptId = r.ids[0]!;
    expect(orderPaid(data, orderId)).toBe(500_000);

    data = run(data, { type: "voidVoucher", id: receiptId, date: "2026-01-12", reason: "Khách chuyển nhầm" }).data;
    expect(orderPaid(data, orderId)).toBe(0);
    expect(cashBalance(data, "acc-bank")).toBe(bankBefore);
    const original = data.vouchers.find((v) => v.id === receiptId)!;
    const reversal = data.vouchers.find((v) => v.reversalOf === receiptId)!;
    expect(original.voidedBy).toBe(reversal.id);
    expect(original.voidReason).toBe("Khách chuyển nhầm");
    expect(reversal).toMatchObject({ direction: "out", amount: 500_000, refType: "order", refId: orderId, date: "2026-01-12" });
    expectBooksBalance(data);

    // Now the order can be cancelled.
    data = run(data, { type: "setOrderStatus", id: orderId, status: "cancelled", date: "2026-01-12" }).data;
    expectBooksBalance(data);
  });

  it("reverses both halves of an internal transfer", () => {
    let data = shop().data;
    data = run(data, { type: "createTransfer", input: { date: "2026-01-07", fromId: "acc-bank", toId: "acc-cash", amount: 2_000_000, note: "" } }).data;
    const out = data.vouchers.find((v) => v.category === "transfer_out")!;
    data = run(data, { type: "voidVoucher", id: out.id, date: "2026-01-08", reason: "Nhập nhầm" }).data;
    expect(cashBalance(data, "acc-cash")).toBe(0);
    expect(cashBalance(data, "acc-bank")).toBe(cashBalance(shop().data, "acc-bank"));
    expect(data.vouchers.filter((v) => v.reversalOf)).toHaveLength(2);
    expectBooksBalance(data);
  });

  it("refuses to void twice, to void a reversal, or without a reason", () => {
    let data = shop().data;
    const r = run(data, {
      type: "createVoucher",
      input: { date: "2026-01-07", direction: "out", accountId: "acc-bank", amount: 100_000, category: "expense_admin", label: "Văn phòng phẩm", party: "", note: "" },
    });
    data = r.data;
    const id = r.ids[0]!;
    expect(() => run(data, { type: "voidVoucher", id, date: "2026-01-08", reason: " " })).toThrow(/lý do/);
    data = run(data, { type: "voidVoucher", id, date: "2026-01-08", reason: "Sai số tiền" }).data;
    expect(() => run(data, { type: "voidVoucher", id, date: "2026-01-08", reason: "x" })).toThrow(/đã được hủy/);
    const reversal = data.vouchers.find((v) => v.reversalOf === id)!;
    expect(() => run(data, { type: "voidVoucher", id: reversal.id, date: "2026-01-08", reason: "x" })).toThrow(/phiếu đảo/);
  });
});

describe("period lock", () => {
  const locked = () => {
    const s = shop();
    const { data, orderId } = confirmedOrder(s.data, s.customerId);
    return { ...s, orderId, data: run(data, { type: "setPeriodLock", date: "2026-01-31", today: "2026-02-15" }).data };
  };

  it("only closes past days", () => {
    const s = shop();
    expect(() => run(s.data, { type: "setPeriodLock", date: "2026-02-15", today: "2026-02-15" })).toThrow(/trước hôm nay/);
  });

  it("refuses new documents dated in the closed period", () => {
    const { data, customerId } = locked();
    expect(() => confirmedOrder(data, customerId, "2026-01-20")).toThrow(/khóa sổ/);
    expect(() =>
      run(data, { type: "createAdjustment", input: { date: "2026-01-31", itemId: "tp-wb250", qty: -1, reason: "Hỏng" } })
    ).toThrow(/khóa sổ/);
    expect(() =>
      run(data, {
        type: "createVoucher",
        input: { date: "2026-01-15", direction: "out", accountId: "acc-bank", amount: 1, category: "expense_admin", label: "", party: "", note: "" },
      })
    ).toThrow(/khóa sổ/);
    expect(() => run(data, { type: "upsertCashAccount", account: { ...data.cashAccounts[0], openingBalance: 1 } })).toThrow(/khóa sổ/);
  });

  it("allows documents in the open period, and cancelling a closed-period order on an open date", () => {
    const { data, customerId, orderId } = locked();
    expect(() => confirmedOrder(data, customerId, "2026-02-01")).not.toThrow();
    expect(() => run(data, { type: "setOrderStatus", id: orderId, status: "cancelled", date: "2026-01-31" })).toThrow(/khóa sổ/);
    const after = run(data, { type: "setOrderStatus", id: orderId, status: "cancelled", date: "2026-02-02" }).data;
    // January's books are unchanged by the cancellation.
    const jan = (d: ErpData) => profitAndLoss(buildJournal(d), "2026-01-01", "2026-01-31");
    expect(jan(after)).toEqual(jan(data));
  });

  it("refuses editing the amounts of a posted order in a closed period, but allows notes", () => {
    const { data, orderId } = locked();
    expect(() => run(data, { type: "updateOrder", id: orderId, patch: { discount: 10_000 } })).toThrow(/khóa sổ/);
    expect(() => run(data, { type: "updateOrder", id: orderId, patch: { note: "Giao giờ hành chính" } })).not.toThrow();
  });

  it("can be lifted", () => {
    const { data, customerId } = locked();
    const open = run(data, { type: "setPeriodLock", date: null, today: "2026-02-15" }).data;
    expect(open.lockedThrough).toBeUndefined();
    expect(() => confirmedOrder(open, customerId, "2026-01-20")).not.toThrow();
  });
});
