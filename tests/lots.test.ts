import { describe, expect, it } from "vitest";
import { applyCommand, type Command } from "@/lib/erp/commands";
import { availableQty, onHand, usableQty } from "@/lib/erp/ops";
import { originsOf, traceLot } from "@/lib/erp/lots";
import { commandDenial } from "@/lib/erp/permissions";
import { blankData } from "@/lib/erp/seed";
import type { ErpData } from "@/lib/erp/types";
import { demo, expectBooksBalance, TODAY } from "./helpers";

function run(data: ErpData, cmd: Command) {
  const r = applyCommand(data, cmd);
  return { data: r.data, id: r.createdId };
}

const qc = (data: ErpData, lotId: string, result: "passed" | "hold" | "rejected" = "passed", date = "2026-03-02") =>
  run(data, { type: "recordQc", input: { date, lotId, inspector: "Mai", metrics: { moisture: 11 }, result, note: result === "passed" ? "" : "Ẩm" } }).data;

/** Capital, a supplier, one customer and 60 kg of green coffee received (lot waiting for QC). */
function start() {
  let d = blankData("2026-03-01");
  d = run(d, { type: "upsertCashAccount", account: { ...d.cashAccounts[1], openingBalance: 100_000_000 } }).data;
  const sup = run(d, { type: "upsertSupplier", input: { name: "HTX Chiềng Mai", phone: "", address: "", note: "" } });
  d = sup.data;
  const cus = run(d, { type: "upsertCustomer", today: "2026-03-01", input: { name: "Quán B", type: "cafe", phone: "0900000002", email: "", address: "", taxCode: "", note: "" } });
  d = cus.data;
  const po = run(d, {
    type: "createPurchase",
    receive: true,
    input: {
      date: "2026-03-01", supplierId: sup.id!, note: "",
      lines: [{ itemId: "nvl-green", qty: 60, unitCost: 140_000 }, { itemId: "nvl-bag250", qty: 200, unitCost: 3_500 }],
    },
  });
  d = po.data;
  const greenLot = d.lots.find((l) => l.refId === po.id)!;
  return { data: d, supplierId: sup.id!, customerId: cus.id!, greenLot };
}

const roast = (data: ErpData, kgIn = 30, kgOut = 25.2, lotId?: string) =>
  run(data, {
    type: "createRoast",
    input: { date: "2026-03-03", inputItemId: "nvl-green", lotId, kgIn, outputItemId: "btp-roast", kgOut, machine: "W15", profile: "Filter", roaster: "Hùng", note: "" },
  });

describe("lots and QC", () => {
  it("creates a lot per received line for tracked items only, waiting for QC", () => {
    const { data, greenLot, supplierId } = start();
    expect(data.lots).toHaveLength(1); // bags are not lot-tracked
    expect(greenLot).toMatchObject({ itemId: "nvl-green", source: "purchase", supplierId, qcStatus: "pending", expiry: "2027-03-01" });
    expect(greenLot.code).toMatch(/^LO260301-\d{4}$/);
    expect(onHand(data, "nvl-green")).toBe(60);
    expect(usableQty(data, "nvl-green", "2026-03-02")).toBe(0);
  });

  it("refuses to roast green coffee that has not passed QC, then roasts it once it has", () => {
    const s = start();
    expect(() => roast(s.data)).toThrow(/đạt QC/);
    const held = qc(s.data, s.greenLot.id, "hold");
    expect(() => roast(held)).toThrow(/đạt QC/);
    const ok = qc(held, s.greenLot.id, "passed", "2026-03-03");
    const r = roast(ok);
    const batch = r.data.production.find((b) => b.id === r.id)!;
    expect(batch.stage).toBe("roast");
    expect(batch.roast).toMatchObject({ kgIn: 30, kgOut: 25.2, lossPct: 16 });
    expect(batch.totalCost).toBe(4_200_000);
    expect(onHand(r.data, "nvl-green")).toBe(30);
    expect(onHand(r.data, "btp-roast")).toBe(25.2);
    // The whole green cost moves to the roasted coffee: loss raises its unit cost.
    const roastedItem = r.data.items.find((i) => i.id === "btp-roast")!;
    expect(roastedItem.avgCost).toBe(Math.round(4_200_000 / 25.2));
    const lot = r.data.lots.find((l) => l.id === batch.outputLotId)!;
    expect(lot).toMatchObject({ source: "roast", parents: [s.greenLot.id], qcStatus: "pending" });
    expectBooksBalance(r.data);
  });

  it("validates the roast weights", () => {
    const s = start();
    const ok = qc(s.data, s.greenLot.id);
    expect(() => roast(ok, 30, 30)).toThrow(/nhỏ hơn/);
    expect(() => roast(ok, 30, 15)).toThrow(/bất thường/);
    expect(() => roast(ok, 100, 80)).toThrow(/Không đủ/);
  });

  it("packs from passed roasted lots, sells only passed finished lots, and traces a bag to the farm", () => {
    const s = start();
    let d = qc(s.data, s.greenLot.id);
    const r = roast(d);
    d = r.data;
    const roastLot = d.lots.find((l) => l.refId === r.id)!;

    const pack = { type: "createProduction" as const, input: { date: "2026-03-04", outputItemId: "tp-wb250", qty: 40, note: "" } };
    expect(() => run(d, pack)).toThrow(/đạt QC/);
    d = qc(d, roastLot.id, "passed", "2026-03-03");
    const p = run(d, pack);
    d = p.data;
    const packBatch = d.production.find((b) => b.id === p.id)!;
    expect(packBatch.inputs.find((i) => i.itemId === "btp-roast")?.lots).toEqual([{ lotId: roastLot.id, qty: 10 }]);
    const bagLot = d.lots.find((l) => l.id === packBatch.outputLotId)!;
    expect(bagLot.parents).toEqual([roastLot.id]);

    // Not sellable until the packing QC passes.
    expect(availableQty(d, "tp-wb250", "2026-03-05")).toBe(0);
    const order: Command = {
      type: "createOrder",
      input: {
        date: "2026-03-05", customerId: s.customerId, channel: "store", lines: [{ itemId: "tp-wb250", qty: 3, price: 200_000 }],
        discount: 0, shippingFee: 0, vatRate: 0, status: "confirmed", note: "",
      },
    };
    expect(() => run(d, order)).toThrow(/đạt QC/);
    d = qc(d, bagLot.id, "passed", "2026-03-04");
    expect(availableQty(d, "tp-wb250", "2026-03-05")).toBe(40);
    const o = run(d, order);
    d = o.data;
    const sale = d.stockMoves.filter((m) => m.refId === o.id);
    expect(sale.map((m) => [m.kind, m.qty, m.lotId])).toEqual([["sale", -3, bagLot.id]]);

    // Back from the bag to the green coffee and its supplier; forward from the green lot to the customer.
    const back = traceLot(d, bagLot.id)!;
    const origins = originsOf(back.root);
    expect(origins.map((n) => [n.lot.id, n.supplier?.id])).toEqual([[s.greenLot.id, s.supplierId]]);
    const fwd = traceLot(d, s.greenLot.id)!;
    expect(fwd.descendants.map((x) => x.lot.id)).toEqual([roastLot.id, bagLot.id]);
    expect(fwd.sales.map((x) => [x.order.id, x.qty, x.customer?.id])).toEqual([[o.id, 3, s.customerId]]);

    // Cancelling the order returns the bags to the same lot and drops it from the trace.
    d = run(d, { type: "setOrderStatus", id: o.id!, status: "cancelled", date: "2026-03-06" }).data;
    expect(d.stockMoves.filter((m) => m.refId === o.id).map((m) => m.lotId)).toEqual([bagLot.id, bagLot.id]);
    expect(traceLot(d, s.greenLot.id)!.sales).toEqual([]);
    expectBooksBalance(d);
  });

  it("takes stock first-expiry-first-out and skips expired lots", () => {
    const s = start();
    let d = qc(s.data, s.greenLot.id);
    // A second, older-expiring delivery via a found-stock adjustment on an earlier lot date.
    const adj = run(d, { type: "createAdjustment", input: { date: "2026-03-02", itemId: "nvl-green", qty: 10, reason: "Kiểm kê thừa" } });
    d = adj.data;
    const found = d.lots.find((l) => l.refId === adj.id)!;
    expect(found.qcStatus).toBe("pending");
    d = qc(d, found.id, "passed", "2026-03-02");
    // Make the found lot expire first.
    d = { ...d, lots: d.lots.map((l) => (l.id === found.id ? { ...l, expiry: "2026-03-10" } : l)) };
    const r = roast(d, 15, 12.6);
    const batch = r.data.production.find((b) => b.id === r.id)!;
    expect(batch.inputs[0].lots).toEqual([{ lotId: found.id, qty: 10 }, { lotId: s.greenLot.id, qty: 5 }]);
    // After its expiry, the found lot is no longer usable.
    expect(usableQty(d, "nvl-green", "2026-03-11")).toBe(60);
  });

  it("writes off a rejected lot with an adjustment, and refuses QC on it afterwards", () => {
    const s = start();
    let d = qc(s.data, s.greenLot.id, "rejected");
    expect(() => qc(d, s.greenLot.id, "passed")).toThrow(/bị loại/);
    d = run(d, { type: "createAdjustment", input: { date: "2026-03-03", itemId: "nvl-green", qty: -60, reason: "Hủy lô loại", lotId: s.greenLot.id } }).data;
    expect(onHand(d, "nvl-green")).toBe(0);
    expectBooksBalance(d);
  });

  it("requires a reason to hold or reject, and an inspector", () => {
    const { data, greenLot } = start();
    const cmd = (patch: object): Command => ({
      type: "recordQc",
      input: { date: "2026-03-02", lotId: greenLot.id, inspector: "Mai", metrics: {}, result: "hold", note: "", ...patch },
    });
    expect(() => run(data, cmd({}))).toThrow(/lý do/);
    expect(() => run(data, cmd({ inspector: " ", result: "passed" }))).toThrow(/người kiểm/);
  });

  it("keeps using stock received before lot tracking was turned on", () => {
    let d = blankData("2026-03-01");
    d = { ...d, items: d.items.map((i) => (i.id === "tp-wb250" ? { ...i, trackLots: false, requireQc: false } : i)) };
    d = run(d, { type: "createAdjustment", input: { date: "2026-03-01", itemId: "tp-wb250", qty: 10, reason: "Tồn cũ" } }).data;
    expect(d.lots).toHaveLength(0);
    // Turn lots on: the old 10 bags have no lot but stay sellable.
    d = { ...d, items: d.items.map((i) => (i.id === "tp-wb250" ? { ...i, trackLots: true, requireQc: true } : i)) };
    expect(usableQty(d, "tp-wb250", "2026-03-02")).toBe(10);
  });
});

describe("demo data", () => {
  it("traces every bag sold back to green coffee", () => {
    const d = demo();
    const soldLots = new Set(d.stockMoves.filter((m) => m.kind === "sale" && m.lotId).map((m) => m.lotId!));
    expect(soldLots.size).toBeGreaterThan(10);
    for (const id of soldLots) {
      const origins = originsOf(traceLot(d, id)!.root);
      for (const o of origins) expect(["purchase", "opening"]).toContain(o.lot.source);
      expect(origins.some((o) => o.item?.id === "nvl-green" || o.lot.source === "opening")).toBe(true);
    }
  });

  it("never sells from a lot that was not passed or was expired on the sale date", () => {
    const d = demo();
    const lots = new Map(d.lots.map((l) => [l.id, l]));
    const passedOn = new Map<string, string>();
    for (const c of d.qcChecks) if (c.result === "passed" && !passedOn.has(c.lotId)) passedOn.set(c.lotId, c.date);
    for (const m of d.stockMoves) {
      if (m.kind !== "sale" || !m.lotId) continue;
      const lot = lots.get(m.lotId)!;
      if (lot.source !== "opening") expect(passedOn.get(lot.id)! <= m.date).toBe(true);
      if (lot.expiry) expect(lot.expiry >= m.date).toBe(true);
    }
    expect(d.lots.some((l) => l.qcStatus === "pending")).toBe(true);
    expect(d.lots.some((l) => l.qcStatus === "hold")).toBe(true);
    expectBooksBalance(d, TODAY);
  });
});

describe("permissions", () => {
  it("lets production and admin run roasts and QC, not sales or accounting", () => {
    const roastCmd = { type: "createRoast", input: {} } as unknown as Command;
    const qcCmd = { type: "recordQc", input: {} } as unknown as Command;
    for (const c of [roastCmd, qcCmd]) {
      expect(commandDenial("production", c)).toBeNull();
      expect(commandDenial("admin", c)).toBeNull();
      expect(commandDenial("sales", c)).not.toBeNull();
      expect(commandDenial("accountant", c)).not.toBeNull();
    }
  });
});
