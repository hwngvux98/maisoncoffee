/**
 * Roles and what each may see and do. The server enforces these rules on every
 * command (app/admin/erp-actions.ts) and every page (lib/erp/session.ts); the
 * UI uses the same tables to hide what a role cannot use.
 */
import type { Command } from "./commands";
import type { ErpData } from "./types";
import { orderTotals, personKey } from "./ops";
import { creditDenial } from "./debts";

export type Role = "admin" | "accountant" | "sales" | "production";

export const ROLES: Record<Role, { label: string; description: string }> = {
  admin: {
    label: "Quản trị",
    description: "Toàn quyền: danh mục, giá bán, cài đặt, người dùng, sao lưu/khôi phục, mở khóa sổ.",
  },
  sales: {
    label: "Sale",
    description: "Khách hàng, đơn hàng (tạo, xác nhận, giao, hủy), thu tiền đơn hàng, xem tồn kho, sửa sản phẩm trên website.",
  },
  accountant: {
    label: "Kế toán",
    description: "Phiếu thu/chi, chuyển tiền, hủy phiếu, mua hàng & công nợ, phiếu kế toán và đề nghị thanh toán (lập/duyệt phiếu người khác lập), tạm ứng/hoàn ứng, sổ sách kế toán, khóa sổ.",
  },
  production: {
    label: "Kho & Sản xuất / QC",
    description: "Mẻ rang, đóng gói, phiếu QC & lô hàng, nhập kho mua hàng, kiểm kê/điều chỉnh, cập nhật trạng thái giao hàng.",
  },
};

export const ROLE_LIST = Object.keys(ROLES) as Role[];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && value in ROLES;
}

export type Section =
  | "dashboard"
  | "orders"
  | "customers"
  | "inventory"
  | "production"
  | "purchases"
  | "finance"
  | "accounting"
  | "claims"
  | "settings"
  | "website"
  | "account";

const ALL: Role[] = ["admin", "accountant", "sales", "production"];

const SECTIONS: Record<Section, Role[]> = {
  dashboard: ALL,
  orders: ALL,
  customers: ["admin", "accountant", "sales"],
  inventory: ALL,
  production: ["admin", "accountant", "production"],
  purchases: ["admin", "accountant", "production"],
  finance: ["admin", "accountant"],
  accounting: ["admin", "accountant"],
  claims: ALL,
  settings: ["admin", "accountant"],
  website: ["admin", "sales"],
  account: ALL,
};

export function canView(role: Role, section: Section): boolean {
  return SECTIONS[section].includes(role);
}

/** Who may send each command. Finer rules live in commandDenial. */
const COMMANDS: Record<Exclude<Command["type"], "placeWebOrder">, Role[]> = {
  upsertCustomer: ["admin", "sales", "accountant"],
  upsertSupplier: ["admin", "accountant", "production"],
  upsertItem: ["admin"],
  upsertCashAccount: ["admin", "accountant"],
  updateCompany: ["admin"],
  updateStoreSettings: ["admin"],
  createOrder: ["admin", "sales"],
  updateOrder: ["admin", "sales"],
  setOrderStatus: ["admin", "sales", "production"],
  deleteOrder: ["admin", "sales"],
  createPurchase: ["admin", "accountant", "production"],
  receivePurchase: ["admin", "accountant", "production"],
  cancelPurchase: ["admin", "accountant", "production"],
  createProduction: ["admin", "production"],
  createRoast: ["admin", "production"],
  recordQc: ["admin", "production"],
  createAdjustment: ["admin", "production"],
  createVoucher: ["admin", "accountant", "sales"],
  settleParty: ["admin", "accountant"],
  createTransfer: ["admin", "accountant"],
  voidVoucher: ["admin", "accountant"],
  setPeriodLock: ["admin", "accountant"],
  createJournal: ["admin", "accountant"],
  approveJournal: ["admin", "accountant"],
  deleteJournal: ["admin", "accountant"],
  voidJournal: ["admin", "accountant"],
  createClaim: ALL,
  approveClaim: ["admin", "accountant"],
  rejectClaim: ["admin", "accountant"],
  deleteClaim: ALL,
  voidClaim: ["admin", "accountant"],
  upsertWebProduct: ["admin", "sales"],
  deleteWebProduct: ["admin", "sales"],
  reorderWebProducts: ["admin", "sales"],
  setSiteImages: ["admin", "sales"],
  reset: ["admin"],
  import: ["admin"],
};

const isPostedStatus = (s: string) => s === "confirmed" || s === "shipping" || s === "completed";

const DENIED = "Bạn không có quyền thực hiện thao tác này.";

/**
 * Null when `role` may run `cmd` against `data`, otherwise the reason (shown
 * to the user). `data` is the current dataset, for rules that depend on it.
 */
export function commandDenial(role: Role, cmd: Command, data?: ErpData): string | null {
  if (cmd.type === "placeWebOrder") return "Đơn website chỉ được tạo từ trang thanh toán.";
  const allowed = COMMANDS[cmd.type];
  if (!allowed || !allowed.includes(role)) return DENIED;
  if (role === "admin") return null;

  switch (cmd.type) {
    case "setOrderStatus": {
      // The warehouse ships orders; it does not confirm or cancel them.
      if (role === "production" && cmd.status !== "shipping" && cmd.status !== "completed")
        return "Kho chỉ cập nhật được trạng thái Đang giao / Hoàn thành.";
      // Over the customer's credit limit only the admin may confirm.
      const order = data?.orders.find((o) => o.id === cmd.id);
      if (data && order && isPostedStatus(cmd.status) && !isPostedStatus(order.status))
        return creditDenial(data, order.customerId, orderTotals(order).total);
      return null;
    }
    case "createOrder":
      if (data && isPostedStatus(cmd.input.status))
        return creditDenial(data, cmd.input.customerId, orderTotals(cmd.input).total - (cmd.payAccountId ? orderTotals(cmd.input).total : 0));
      return null;
    case "createVoucher":
      // Sales collect payment for orders; every other voucher is the accountant's.
      if (role === "sales" && (cmd.input.category !== "sale_receipt" || cmd.input.refType !== "order"))
        return "Sale chỉ lập được phiếu thu tiền cho đơn hàng.";
      return null;
    case "createClaim":
      // Staff claim what they spent themselves; the accountant may enter anyone's.
      if (role !== "accountant" && personKey(cmd.input.employee) !== personKey(cmd.by?.name ?? ""))
        return "Bạn chỉ lập được đề nghị thanh toán cho khoản mình đã chi.";
      return null;
    case "setPeriodLock": {
      // Closing more days is routine; reopening a closed period is the admin's call.
      const current = data?.lockedThrough;
      if (current && (!cmd.date || cmd.date < current)) return "Chỉ Quản trị được mở lại kỳ đã khóa sổ.";
      return null;
    }
    default:
      return null;
  }
}
