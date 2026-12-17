/**
 * Serializable commands: the only way data changes. The same `applyCommand`
 * runs in the browser (local mode) and on the server inside a database
 * transaction (shared mode), so business rules live in exactly one place
 * (ops.ts) whichever storage is used.
 */
import {
  cancelPurchase,
  createAdjustment,
  createOrder,
  createProduction,
  createRoast,
  recordQc,
  createPurchase,
  createTransfer,
  createVoucher,
  deleteOrder,
  voidVoucher,
  setPeriodLock,
  orderTotals,
  receivePurchase,
  setOrderStatus,
  updateOrder,
  placeWebOrder,
  upsertCashAccount,
  upsertCustomer,
  upsertItem,
  upsertSupplier,
  ErpError,
  approveJournalVoucher,
  createJournalVoucher,
  deleteJournalDraft,
  voidJournalVoucher,
  approveExpenseClaim,
  createExpenseClaim,
  deleteExpenseClaim,
  rejectExpenseClaim,
  voidExpenseClaim,
  type ClaimInput,
  type JournalInput,
  type PurchaseInput,
  type Signer,
  type OrderInput,
  type PackInput,
  type RoastInput,
  type VoucherInput,
  type WebOrderInput,
} from "./ops";
import { blankData, seedData } from "./seed";
import { settleParty, type SettleInput } from "./debts";
import { defaultWebProducts, deleteWebProduct, reorderWebProducts, setSiteImages, upsertWebProduct } from "./web";
import { slotById, type SiteImage } from "@/lib/site-images";
import { ORDER_STATUS } from "./labels";
import type {
  CashAccount,
  CompanyInfo,
  Customer,
  ErpData,
  ISODate,
  Item,
  OrderStatus,
  QcCheck,
  QcMetrics,
  StoreSettings,
  Supplier,
  WebProduct,
} from "./types";

type CustomerInput = Omit<Customer, "code" | "id" | "createdAt"> & Partial<Pick<Customer, "id" | "code" | "createdAt">>;
type SupplierInput = Omit<Supplier, "code" | "id"> & Partial<Pick<Supplier, "id" | "code">>;

export type Command =
  | { type: "upsertCustomer"; input: CustomerInput; today: ISODate }
  | { type: "upsertSupplier"; input: SupplierInput }
  | { type: "upsertItem"; item: Item }
  | { type: "upsertCashAccount"; account: CashAccount }
  | { type: "updateCompany"; company: CompanyInfo }
  | { type: "updateStoreSettings"; store: StoreSettings }
  | { type: "placeWebOrder"; input: WebOrderInput }
  | { type: "createOrder"; input: OrderInput; payAccountId?: string }
  | { type: "updateOrder"; id: string; patch: Partial<OrderInput> }
  /** `date`: when the change happens (the reversal date when cancelling a confirmed order). */
  | { type: "setOrderStatus"; id: string; status: OrderStatus; date?: ISODate }
  | { type: "deleteOrder"; id: string }
  | { type: "createPurchase"; input: PurchaseInput; receive: boolean }
  | { type: "receivePurchase"; id: string; date: ISODate }
  | { type: "cancelPurchase"; id: string }
  | { type: "createProduction"; input: PackInput }
  | { type: "createRoast"; input: RoastInput }
  | { type: "recordQc"; input: { date: ISODate; lotId: string; inspector: string; metrics: QcMetrics; result: QcCheck["result"]; note: string } }
  | { type: "createAdjustment"; input: { date: ISODate; itemId: string; qty: number; reason: string; lotId?: string } }
  | { type: "createVoucher"; input: VoucherInput }
  /** One payment spread over a customer's (ar) or supplier's (ap) open documents, oldest due first. */
  | { type: "settleParty"; input: SettleInput }
  | { type: "createTransfer"; input: { date: ISODate; fromId: string; toId: string; amount: number; note: string } }
  | { type: "voidVoucher"; id: string; date: ISODate; reason: string }
  | { type: "setPeriodLock"; date: ISODate | null; today: ISODate }
  /**
   * Phiếu kế toán khác. `by` and `at` are stamped by the server from the
   * signed-in user (stampSigner); whatever the browser sends there is replaced.
   */
  | { type: "createJournal"; input: JournalInput; by?: Signer; at?: string }
  | { type: "approveJournal"; id: string; by?: Signer; at?: string }
  | { type: "deleteJournal"; id: string }
  | { type: "voidJournal"; id: string; date: ISODate; reason: string; by?: Signer; at?: string }
  /** Đề nghị thanh toán / hoàn ứng; `by`/`at` stamped by the server like journals. */
  | { type: "createClaim"; input: ClaimInput; by?: Signer; at?: string }
  | { type: "approveClaim"; id: string; by?: Signer; at?: string }
  | { type: "rejectClaim"; id: string; reason: string; by?: Signer; at?: string }
  | { type: "deleteClaim"; id: string; by?: Signer; at?: string }
  | { type: "voidClaim"; id: string; date: ISODate; reason: string; by?: Signer; at?: string }
  /** `at`: when the edit was saved (ISO timestamp), shown in the product list. */
  | { type: "upsertWebProduct"; product: WebProduct; at: string }
  | { type: "deleteWebProduct"; id: string }
  | { type: "reorderWebProducts"; ids: string[] }
  /** images: null puts back the slot's original images. */
  | { type: "setSiteImages"; slot: string; images: SiteImage[] | null }
  | { type: "reset"; kind: "demo" | "blank"; today: ISODate }
  | { type: "import"; data: ErpData };

/** Commands staff may send from the ERP. (placeWebOrder only comes from the website checkout.) */
export const COMMAND_TYPES = new Set<Command["type"]>([
  "upsertCustomer", "upsertSupplier", "upsertItem", "upsertCashAccount", "updateCompany", "updateStoreSettings",
  "createOrder", "updateOrder", "setOrderStatus", "deleteOrder",
  "createPurchase", "receivePurchase", "cancelPurchase",
  "createProduction", "createRoast", "recordQc", "createAdjustment",
  "createVoucher", "settleParty", "createTransfer", "voidVoucher", "setPeriodLock",
  "createJournal", "approveJournal", "deleteJournal", "voidJournal",
  "createClaim", "approveClaim", "rejectClaim", "deleteClaim", "voidClaim",
  "upsertWebProduct", "deleteWebProduct", "reorderWebProducts", "setSiteImages",
  "reset", "import",
]);

/** Commands that replace the whole dataset (snapshot before applying). */
export const DESTRUCTIVE: Command["type"][] = ["reset", "import"];

export interface CommandResult {
  data: ErpData;
  /** Id of the record the command created, when there is one. */
  createdId?: string;
  /** One-line Vietnamese description for the activity log. */
  summary: string;
}

/** Commands that record who prepared or approved something. */
const SIGNED = new Set<Command["type"]>([
  "createJournal", "approveJournal", "voidJournal",
  "createClaim", "approveClaim", "rejectClaim", "deleteClaim", "voidClaim",
]);

/**
 * Put the signed-in user (and the time) on commands that record a signature,
 * replacing anything the browser sent. The server calls this before checking
 * permissions; local (single-browser) mode calls it with its own user.
 */
export function stampSigner(cmd: Command, by: Signer, at: string): Command {
  if (!SIGNED.has(cmd.type)) return cmd;
  return { ...cmd, by: { ...(by.id ? { id: by.id } : {}), name: by.name }, at } as Command;
}

function signer(cmd: { by?: Signer; at?: string }): [Signer, string] {
  if (!cmd.by?.name) throw new ErpError("Thiếu thông tin người thao tác.");
  return [cmd.by, cmd.at ?? new Date().toISOString()];
}

export function validateImport(data: unknown): ErpData {
  const d = data as ErpData;
  if (!d || d.version !== 1 || !Array.isArray(d.orders) || !Array.isArray(d.items) || !Array.isArray(d.vouchers) || !Array.isArray(d.stockMoves))
    throw new ErpError("File sao lưu không hợp lệ.");
  return withDefaults(d);
}

/** Fill collections added after a dataset was created (backups, local storage). */
export function withDefaults(d: ErpData): ErpData {
  return {
    ...d,
    lots: Array.isArray(d.lots) ? d.lots : [],
    qcChecks: Array.isArray(d.qcChecks) ? d.qcChecks : [],
    journalVouchers: Array.isArray(d.journalVouchers) ? d.journalVouchers : [],
    expenseClaims: Array.isArray(d.expenseClaims) ? d.expenseClaims : [],
    // Backups from before Admin → Website get the products that shipped with the site.
    webProducts: Array.isArray(d.webProducts) ? d.webProducts : defaultWebProducts(),
  };
}

export function applyCommand(data: ErpData, cmd: Command): CommandResult {
  const code = (list: { id: string; code: string }[], id: string) => list.find((x) => x.id === id)?.code ?? id;
  switch (cmd.type) {
    case "upsertCustomer": {
      const [next, c] = upsertCustomer(data, cmd.input, cmd.today);
      return { data: next, createdId: c.id, summary: `${cmd.input.id ? "Sửa" : "Thêm"} khách hàng ${c.code} · ${c.name}` };
    }
    case "upsertSupplier": {
      const [next, s] = upsertSupplier(data, cmd.input);
      return { data: next, createdId: s.id, summary: `${cmd.input.id ? "Sửa" : "Thêm"} nhà cung cấp ${s.code} · ${s.name}` };
    }
    case "upsertItem":
      return { data: upsertItem(data, cmd.item), createdId: cmd.item.id, summary: `Lưu mặt hàng ${cmd.item.sku} · ${cmd.item.name}` };
    case "upsertCashAccount":
      return { data: upsertCashAccount(data, cmd.account), summary: `Lưu tài khoản tiền ${cmd.account.name}` };
    case "updateCompany":
      return { data: { ...data, company: cmd.company }, summary: "Cập nhật thông tin doanh nghiệp" };
    case "updateStoreSettings":
      return { data: { ...data, store: cmd.store }, summary: "Cập nhật cài đặt cửa hàng online" };
    case "placeWebOrder": {
      const [next, order] = placeWebOrder(data, cmd.input);
      const name = next.customers.find((c) => c.id === order.customerId)?.name ?? "";
      return { data: next, createdId: order.id, summary: `Đơn website ${order.code} · ${name}` };
    }
    case "createOrder": {
      const [next, order] = createOrder(data, cmd.input);
      let out = next;
      if (cmd.payAccountId) {
        out = createVoucher(next, {
          date: order.date, direction: "in", accountId: cmd.payAccountId, amount: orderTotals(order).total,
          category: "sale_receipt", label: "Thu tiền bán hàng", refType: "order", refId: order.id,
          party: data.customers.find((c) => c.id === order.customerId)?.name ?? "", note: order.code,
        })[0];
      }
      return { data: out, createdId: order.id, summary: `Tạo đơn ${order.code}${cmd.payAccountId ? " (đã thu tiền)" : ""}` };
    }
    case "updateOrder":
      return { data: updateOrder(data, cmd.id, cmd.patch), createdId: cmd.id, summary: `Sửa đơn ${code(data.orders, cmd.id)}` };
    case "setOrderStatus":
      return { data: setOrderStatus(data, cmd.id, cmd.status, cmd.date), summary: `Đơn ${code(data.orders, cmd.id)} → ${ORDER_STATUS[cmd.status]?.label ?? cmd.status}` };
    case "deleteOrder":
      return { data: deleteOrder(data, cmd.id), summary: `Xóa đơn nháp ${code(data.orders, cmd.id)}` };
    case "createPurchase": {
      const [next, p] = createPurchase(data, cmd.input);
      return {
        data: cmd.receive ? receivePurchase(next, p.id, cmd.input.date) : next,
        createdId: p.id,
        summary: `Tạo phiếu mua ${p.code}${cmd.receive ? " và nhập kho" : ""}`,
      };
    }
    case "receivePurchase":
      return { data: receivePurchase(data, cmd.id, cmd.date), summary: `Nhập kho phiếu ${code(data.purchases, cmd.id)}` };
    case "cancelPurchase":
      return { data: cancelPurchase(data, cmd.id), summary: `Hủy phiếu mua ${code(data.purchases, cmd.id)}` };
    case "createProduction": {
      const next = createProduction(data, cmd.input);
      const b = next.production[next.production.length - 1];
      const lot = next.lots.find((l) => l.id === b.outputLotId);
      return {
        data: next,
        createdId: b.id,
        summary: `Lệnh đóng gói ${b.code}: ${cmd.input.qty} × ${data.items.find((i) => i.id === cmd.input.outputItemId)?.sku}${lot ? ` · lô ${lot.code}` : ""}`,
      };
    }
    case "createRoast": {
      const [next, b] = createRoast(data, cmd.input);
      const lot = next.lots.find((l) => l.id === b.outputLotId);
      return {
        data: next,
        createdId: b.id,
        summary: `Mẻ rang ${b.code}: ${cmd.input.kgIn} kg nhân → ${cmd.input.kgOut} kg rang (hao hụt ${b.roast?.lossPct}%)${lot ? ` · lô ${lot.code}` : ""}`,
      };
    }
    case "recordQc": {
      const [next, c] = recordQc(data, cmd.input);
      const lot = data.lots.find((l) => l.id === c.lotId);
      const label = { passed: "Đạt", hold: "Giữ", rejected: "Loại" }[c.result];
      return { data: next, createdId: c.id, summary: `Phiếu QC ${c.code} · lô ${lot?.code ?? ""} → ${label}` };
    }
    case "createAdjustment": {
      const next = createAdjustment(data, cmd.input);
      const a = next.adjustments[next.adjustments.length - 1];
      return { data: next, createdId: a.id, summary: `Điều chỉnh kho ${a.code}: ${data.items.find((i) => i.id === a.itemId)?.sku} ${a.qty > 0 ? "+" : ""}${a.qty}` };
    }
    case "createVoucher": {
      const [next, v] = createVoucher(data, cmd.input);
      return { data: next, createdId: v.id, summary: `Lập phiếu ${v.code} · ${v.label} · ${v.amount.toLocaleString("vi-VN")}đ` };
    }
    case "createTransfer":
      return { data: createTransfer(data, cmd.input), summary: `Chuyển tiền nội bộ ${cmd.input.amount.toLocaleString("vi-VN")}đ` };
    case "voidVoucher": {
      const [next, reversals] = voidVoucher(data, { id: cmd.id, date: cmd.date, reason: cmd.reason });
      return {
        data: next,
        createdId: reversals[0]?.id,
        summary: `Hủy phiếu ${code(data.vouchers, cmd.id)} bằng phiếu đảo ${reversals.map((r) => r.code).join(", ")} · ${cmd.reason.trim()}`,
      };
    }
    case "setPeriodLock":
      return {
        data: setPeriodLock(data, cmd.date, cmd.today),
        summary: cmd.date ? `Khóa sổ đến hết ngày ${cmd.date.split("-").reverse().join("/")}` : "Mở khóa sổ toàn bộ",
      };
    case "createJournal": {
      const [next, j] = createJournalVoucher(data, cmd.input, ...signer(cmd));
      const total = j.lines.reduce((t, l) => t + l.debit, 0);
      return { data: next, createdId: j.id, summary: `Lập phiếu kế toán ${j.code} · ${j.description} · ${total.toLocaleString("vi-VN")}đ (chờ duyệt)` };
    }
    case "approveJournal":
      return { data: approveJournalVoucher(data, cmd.id, ...signer(cmd)), summary: `Duyệt phiếu kế toán ${code(data.journalVouchers ?? [], cmd.id)}` };
    case "deleteJournal":
      return { data: deleteJournalDraft(data, cmd.id), summary: `Xóa phiếu kế toán nháp ${code(data.journalVouchers ?? [], cmd.id)}` };
    case "createClaim": {
      const [next, c] = createExpenseClaim(data, cmd.input, ...signer(cmd));
      return { data: next, createdId: c.id, summary: `Lập đề nghị thanh toán ${c.code} · ${c.employee}` };
    }
    case "approveClaim":
      return { data: approveExpenseClaim(data, cmd.id, ...signer(cmd)), summary: `Duyệt đề nghị thanh toán ${code(data.expenseClaims ?? [], cmd.id)}` };
    case "rejectClaim":
      return {
        data: rejectExpenseClaim(data, cmd.id, cmd.reason, ...signer(cmd)),
        summary: `Từ chối đề nghị thanh toán ${code(data.expenseClaims ?? [], cmd.id)} · ${String(cmd.reason).trim()}`,
      };
    case "deleteClaim":
      return { data: deleteExpenseClaim(data, cmd.id, signer(cmd)[0]), summary: `Xóa đề nghị thanh toán ${code(data.expenseClaims ?? [], cmd.id)}` };
    case "voidClaim":
      return {
        data: voidExpenseClaim(data, { id: cmd.id, date: cmd.date, reason: cmd.reason }, ...signer(cmd)),
        summary: `Hủy đề nghị thanh toán ${code(data.expenseClaims ?? [], cmd.id)} · ${String(cmd.reason).trim()}`,
      };
    case "settleParty": {
      const [next, vs] = settleParty(data, cmd.input);
      const total = vs.reduce((s, v) => s + v.amount, 0);
      return {
        data: next,
        createdId: vs[0]?.id,
        summary: `${cmd.input.kind === "ar" ? "Thu" : "Trả"} gộp ${total.toLocaleString("vi-VN")}đ · ${vs.map((v) => v.code).join(", ")}`,
      };
    }
    case "voidJournal": {
      const [next, r] = voidJournalVoucher(data, { id: cmd.id, date: cmd.date, reason: cmd.reason }, ...signer(cmd));
      return { data: next, createdId: r.id, summary: `Hủy phiếu kế toán ${code(data.journalVouchers ?? [], cmd.id)} bằng phiếu đảo ${r.code} · ${String(cmd.reason).trim()}` };
    }
    case "upsertWebProduct": {
      const isNew = !data.webProducts?.some((p) => p.id === cmd.product?.id);
      const [next, p] = upsertWebProduct(data, { ...cmd.product, updatedAt: String(cmd.at || "").slice(0, 30) || undefined });
      return { data: next, createdId: p.id, summary: `${isNew ? "Thêm" : "Sửa"} sản phẩm website /shop/${p.slug} · ${p.name} ${p.variant}`.trim() };
    }
    case "deleteWebProduct": {
      const [next, p] = deleteWebProduct(data, cmd.id);
      return { data: next, summary: `Xóa sản phẩm website /shop/${p.slug} · ${p.name} ${p.variant}`.trim() };
    }
    case "reorderWebProducts":
      return { data: reorderWebProducts(data, Array.isArray(cmd.ids) ? cmd.ids.map(String) : []), summary: "Sắp xếp lại sản phẩm website" };
    case "setSiteImages": {
      const slot = slotById(String(cmd.slot));
      return {
        data: setSiteImages(data, cmd.slot, cmd.images),
        summary: `${cmd.images === null ? "Khôi phục ảnh gốc" : "Sửa ảnh"} trên website: ${slot ? `${slot.page} · ${slot.title}` : cmd.slot}`,
      };
    }
    case "reset":
      return {
        data: cmd.kind === "demo" ? seedData(cmd.today) : blankData(cmd.today),
        summary: cmd.kind === "demo" ? "Nạp lại dữ liệu mẫu" : "Khởi tạo dữ liệu trống",
      };
    case "import":
      return { data: validateImport(cmd.data), summary: "Khôi phục dữ liệu từ file sao lưu" };
    default:
      throw new ErpError("Thao tác không hợp lệ.");
  }
}
