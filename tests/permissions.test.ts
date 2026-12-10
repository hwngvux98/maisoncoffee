import { describe, expect, it } from "vitest";
import type { Command } from "@/lib/erp/commands";
import { canView, commandDenial, ROLE_LIST } from "@/lib/erp/permissions";
import { blankData } from "@/lib/erp/seed";

const receipt: Command = {
  type: "createVoucher",
  input: { date: "2026-01-01", direction: "in", accountId: "a", amount: 1, category: "sale_receipt", label: "", refType: "order", refId: "o", party: "", note: "" },
};
const expense: Command = {
  type: "createVoucher",
  input: { date: "2026-01-01", direction: "out", accountId: "a", amount: 1, category: "expense_admin", label: "", party: "", note: "" },
};

describe("permissions", () => {
  it("lets admin do everything staff can send", () => {
    for (const cmd of [receipt, expense, { type: "reset", kind: "blank", today: "2026-01-01" } as Command]) {
      expect(commandDenial("admin", cmd)).toBeNull();
    }
  });

  it("never lets staff send website orders", () => {
    const cmd = { type: "placeWebOrder" } as unknown as Command;
    for (const role of ROLE_LIST) expect(commandDenial(role, cmd)).not.toBeNull();
  });

  it("limits sales to order receipts", () => {
    expect(commandDenial("sales", receipt)).toBeNull();
    expect(commandDenial("sales", expense)).toMatch(/phiếu thu/);
    expect(commandDenial("sales", { type: "voidVoucher", id: "x", date: "2026-01-01", reason: "x" })).not.toBeNull();
    expect(commandDenial("sales", { type: "upsertItem", item: {} as never })).not.toBeNull();
  });

  it("lets the warehouse ship but not confirm or cancel", () => {
    expect(commandDenial("production", { type: "setOrderStatus", id: "o", status: "shipping" })).toBeNull();
    expect(commandDenial("production", { type: "setOrderStatus", id: "o", status: "completed" })).toBeNull();
    expect(commandDenial("production", { type: "setOrderStatus", id: "o", status: "confirmed" })).not.toBeNull();
    expect(commandDenial("production", { type: "setOrderStatus", id: "o", status: "cancelled" })).not.toBeNull();
    expect(commandDenial("production", { type: "createProduction", input: {} as never })).toBeNull();
    expect(commandDenial("production", expense)).not.toBeNull();
  });

  it("lets accountants close more days but only admin reopen", () => {
    const data = { ...blankData("2026-01-01"), lockedThrough: "2026-01-31" };
    expect(commandDenial("accountant", { type: "setPeriodLock", date: "2026-02-28", today: "2026-03-05" }, data)).toBeNull();
    expect(commandDenial("accountant", { type: "setPeriodLock", date: "2026-01-15", today: "2026-03-05" }, data)).toMatch(/Quản trị/);
    expect(commandDenial("accountant", { type: "setPeriodLock", date: null, today: "2026-03-05" }, data)).toMatch(/Quản trị/);
    expect(commandDenial("admin", { type: "setPeriodLock", date: null, today: "2026-03-05" }, data)).toBeNull();
    expect(commandDenial("sales", { type: "setPeriodLock", date: "2026-02-28", today: "2026-03-05" }, data)).not.toBeNull();
  });

  it("hides finance and accounting from sales and production", () => {
    for (const role of ["sales", "production"] as const) {
      expect(canView(role, "finance")).toBe(false);
      expect(canView(role, "accounting")).toBe(false);
      expect(canView(role, "settings")).toBe(false);
      expect(canView(role, "orders")).toBe(true);
    }
    expect(canView("accountant", "accounting")).toBe(true);
  });
});
