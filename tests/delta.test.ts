import { describe, expect, it } from "vitest";
import { applyCommand, type Command } from "@/lib/erp/commands";
import { applyDelta, diffData, isEmptyDelta, metaOf } from "@/lib/erp/delta";
import { demo } from "./helpers";

describe("diffData / applyDelta", () => {
  it("finds nothing when nothing changed", () => {
    const d = demo();
    expect(isEmptyDelta(diffData(d, d))).toBe(true);
    expect(isEmptyDelta(diffData(d, structuredClone(d)))).toBe(true);
  });

  it("round-trips a sequence of real commands, sending only what changed", () => {
    let data = demo();
    const draft = data.orders.find((o) => o.status === "draft")!;
    const confirmed = data.orders.find((o) => o.status === "confirmed" && !data.vouchers.some((v) => v.refId === o.id))!;
    const receipt = data.vouchers.find((v) => v.category === "sale_receipt")!;
    const cmds: Command[] = [
      { type: "updateCompany", company: { ...data.company, phone: "0212 000 000" } },
      { type: "setOrderStatus", id: confirmed.id, status: "cancelled", date: "2026-12-10" },
      { type: "deleteOrder", id: draft.id },
      { type: "voidVoucher", id: receipt.id, date: "2026-12-10", reason: "Kiểm thử" },
      { type: "createAdjustment", input: { date: "2026-12-10", itemId: "nvl-green", qty: -1, reason: "Mẫu QC" } },
    ];
    for (const cmd of cmds) {
      const next = applyCommand(data, cmd).data;
      const delta = diffData(data, next);
      // Small changes produce small deltas, not the whole dataset.
      const rows = Object.values(delta.upsert).reduce((s, l) => s + (l?.length ?? 0), 0);
      expect(rows).toBeLessThan(10);
      // A browser holding `data` reaches exactly `next`.
      expect(applyDelta(structuredClone(data), structuredClone(delta))).toEqual(next);
      data = next;
    }
  });

  it("reports removals and meta changes", () => {
    const data = demo();
    const draft = data.orders.find((o) => o.status === "draft")!;
    const next = applyCommand(data, { type: "deleteOrder", id: draft.id }).data;
    const delta = diffData(data, next);
    expect(delta.remove.orders).toEqual([draft.id]);
    expect(delta.meta).toBeUndefined();
    const renamed = applyCommand(next, { type: "updateCompany", company: { ...next.company, name: "Maison" } }).data;
    expect(diffData(next, renamed).meta).toEqual(metaOf(renamed));
  });

  it("passes a full replacement through", () => {
    const a = demo();
    const b = demo();
    expect(applyDelta(a, { full: b, upsert: {}, remove: {} })).toBe(b);
  });
});
