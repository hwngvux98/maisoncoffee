import type { Grind } from "@/lib/grinds";
import type { SiteImage } from "@/lib/site-images";
/**
 * Maison Coffee ERP — domain model.
 *
 * Source documents (orders, purchases, production batches, cash vouchers,
 * stock adjustments) are the only things stored. Stock on hand, receivables,
 * payables, cash balances and the general ledger are all derived from them
 * (see `ledger.ts` and `selectors.ts`), so every report stays consistent.
 */

export type ISODate = string; // YYYY-MM-DD

/**
 * finished: sellable SKU (155) · material: green coffee, packaging (152) ·
 * semi: roasted bulk coffee waiting to be packed (154, work in progress).
 */
export type ItemKind = "finished" | "material" | "semi";

export interface BomLine {
  itemId: string;
  qty: number; // input quantity per 1 unit of output
}

export interface Item {
  id: string;
  sku: string;
  name: string;
  kind: ItemKind;
  unit: string;
  /** Selling price (finished goods only). */
  price: number;
  /** Weighted average cost, updated on every inbound movement. */
  avgCost: number;
  reorderPoint: number;
  /** Link to the storefront catalog (lib/products.ts). */
  productSlug?: string;
  /** Bill of materials used by production batches. */
  bom?: BomLine[];
  active: boolean;
  /** Every receipt creates a lot (lô); issues and sales take stock from specific lots (FEFO). */
  trackLots?: boolean;
  /** New lots wait for a QC inspection ("Đạt") before they can be used or sold. */
  requireQc?: boolean;
  /** Days from the lot date to its expiry (hạn dùng). 0/empty = no expiry. */
  shelfLifeDays?: number;
}

export type QcStatus = "pending" | "passed" | "hold" | "rejected";

export type LotSource = "opening" | "purchase" | "roast" | "pack" | "adjust";

/**
 * A lot (lô) of one item: green coffee from one delivery, one roast batch, one
 * packing run. Stock moves carry `lotId`, so every bag can be traced back
 * through its parents to the green coffee and the supplier.
 */
export interface Lot {
  id: string;
  code: string;
  itemId: string;
  date: ISODate;
  expiry?: ISODate;
  source: LotSource;
  /** Document that created the lot (purchase, production batch, adjustment). */
  refId?: string;
  supplierId?: string;
  /** Lots consumed to make this one. */
  parents?: string[];
  qcStatus: QcStatus;
  note: string;
}

export type QcStage = "green" | "roast" | "pack";

/** Measurements on a QC form. Keys depend on the stage (see labels QC_FIELDS). */
export type QcMetrics = Record<string, number | string | boolean>;

export interface QcCheck {
  id: string;
  code: string;
  date: ISODate;
  lotId: string;
  stage: QcStage;
  inspector: string;
  metrics: QcMetrics;
  result: Exclude<QcStatus, "pending">;
  note: string;
}

export type StockMoveKind =
  | "opening"
  | "purchase"
  | "sale"
  | "production_in"
  | "production_out"
  | "adjust"
  /** Stock returned when a confirmed order is cancelled (the original "sale" move is kept). */
  | "sale_reversal";

export interface StockMove {
  id: string;
  date: ISODate;
  itemId: string;
  /** Signed: positive = in, negative = out. */
  qty: number;
  unitCost: number;
  kind: StockMoveKind;
  refId?: string;
  note?: string;
  /** Lot the quantity belongs to (items with lot tracking). */
  lotId?: string;
}

export type CustomerType = "retail" | "cafe" | "wholesale" | "agent";

export interface Customer {
  id: string;
  code: string;
  name: string;
  type: CustomerType;
  phone: string;
  email: string;
  address: string;
  taxCode: string;
  note: string;
  createdAt: ISODate;
  /** Days from the order date until payment is due. Missing: the default for the customer type. */
  paymentTerms?: number;
  /** Most the customer may owe at once (0 or missing: no limit). */
  creditLimit?: number;
}

export type SalesChannel = "website" | "store" | "shopee" | "tiktok" | "b2b";

export type OrderStatus =
  | "draft"
  | "confirmed"
  | "shipping"
  | "completed"
  | "cancelled";

export interface OrderLine {
  itemId: string;
  qty: number;
  price: number;
  /** What the buyer chose that is not a stock item of its own, e.g. "Xay Espresso" (website orders). */
  option?: string;
}

export interface Order {
  id: string;
  code: string;
  date: ISODate;
  customerId: string;
  channel: SalesChannel;
  lines: OrderLine[];
  discount: number;
  shippingFee: number;
  vatRate: number; // e.g. 0, 0.08, 0.1
  status: OrderStatus;
  note: string;
  /** Date a confirmed order was cancelled; its sale is reversed in the books on this date. */
  cancelledAt?: ISODate;
}

/**
 * "company": a business that issues VAT invoices. "farmer": a household that
 * grows the coffee itself and sells without an invoice — its purchases go on
 * the purchase register (bảng kê thu mua, mẫu 01/TNDN) instead.
 */
export type SupplierKind = "company" | "farmer";

export interface Supplier {
  id: string;
  code: string;
  name: string;
  phone: string;
  address: string;
  note: string;
  /** Missing on suppliers created before accounting phase A: treated as "company". */
  kind?: SupplierKind;
  /** Mã số thuế (companies). */
  taxCode?: string;
  /** Số CCCD (farmers), required on the purchase register. */
  idNumber?: string;
  /** Bank and account number payments go to. */
  bankAccount?: string;
  /** Days from receipt until payment is due. Missing: 0 for farmers, 30 for companies. */
  paymentTerms?: number;
}

export type PurchaseStatus = "ordered" | "received" | "cancelled";

export interface PurchaseLine {
  itemId: string;
  qty: number;
  unitCost: number;
}

/** The supplier's VAT invoice for a purchase. */
export interface PurchaseInvoice {
  /** Số hóa đơn. */
  no: string;
  /** Ký hiệu hóa đơn, e.g. 1C26TAA. */
  symbol: string;
  date: ISODate;
}

export interface Purchase {
  id: string;
  code: string;
  date: ISODate;
  receivedDate?: ISODate;
  supplierId: string;
  lines: PurchaseLine[];
  status: PurchaseStatus;
  note: string;
  /** Input VAT rate in percent (0, 5, 8, 10). Line prices exclude VAT. Missing = 0. */
  vatRate?: number;
  invoice?: PurchaseInvoice;
}

export interface ProductionInput extends BomLine {
  /** Lots the quantity was taken from (items with lot tracking). */
  lots?: { lotId: string; qty: number }[];
}

export interface RoastDetails {
  machine: string;
  profile: string;
  roaster: string;
  /** Green coffee in, roasted coffee out (kg). */
  kgIn: number;
  kgOut: number;
  /** Weight lost in roasting, % of kgIn. */
  lossPct: number;
}

/**
 * A production run. stage "roast": green coffee → roasted bulk (actual yield);
 * stage "pack": roasted coffee + packaging → SKU by BOM. Older batches have no
 * stage (one step from green to SKU).
 */
export interface ProductionBatch {
  id: string;
  code: string;
  date: ISODate;
  stage?: "roast" | "pack";
  outputItemId: string;
  qty: number;
  inputs: ProductionInput[];
  /** Total cost of inputs consumed, fixed at the time of production. */
  totalCost: number;
  note: string;
  outputLotId?: string;
  roast?: RoastDetails;
}

export interface StockAdjustment {
  id: string;
  code: string;
  date: ISODate;
  itemId: string;
  qty: number; // signed
  unitCost: number;
  reason: string;
  /** Lot counted (items with lot tracking). */
  lotId?: string;
}

export type CashAccountKind = "cash" | "bank" | "ewallet";

export interface CashAccount {
  id: string;
  name: string;
  kind: CashAccountKind;
  openingBalance: number;
}

export type VoucherCategory =
  | "sale_receipt" // thu tiền khách hàng (gắn đơn hàng)
  | "supplier_payment" // trả tiền nhà cung cấp (gắn phiếu nhập)
  | "expense_selling" // chi phí bán hàng (6421)
  | "expense_admin" // chi phí quản lý (6422)
  | "tax_payment" // nộp thuế (333)
  | "capital" // góp vốn (411)
  | "other_income" // thu nhập khác (711)
  | "advance_out" // chi tạm ứng cho nhân viên (141)
  | "advance_return" // nhân viên nộp lại tiền tạm ứng thừa (141)
  | "reimbursement" // chi hoàn ứng cho người đã tự bỏ tiền chi hộ công ty (338)
  | "transfer_in"
  | "transfer_out";

export interface CashVoucher {
  id: string;
  code: string;
  date: ISODate;
  direction: "in" | "out";
  accountId: string;
  amount: number;
  category: VoucherCategory;
  /** Sub-category label for expenses: Lương, Thuê mặt bằng, Marketing… */
  label: string;
  refType?: "order" | "purchase";
  refId?: string;
  /** Pairs the two halves of an internal transfer. */
  transferId?: string;
  party: string;
  note: string;
  /** Set on a reversing voucher: the voucher it cancels. */
  reversalOf?: string;
  /** Set on a cancelled (voided) voucher: the reversing voucher, and why. */
  voidedBy?: string;
  voidReason?: string;
}

/* ------------------------------------------------------ journal vouchers */

export interface JournalVoucherLine {
  account: string;
  debit: number;
  credit: number;
  note?: string;
}

/**
 * Phiếu kế toán khác: a manual journal entry (accruals, allocations, tax,
 * corrections) for what no business document covers. It reaches the ledger
 * only once someone other than its preparer approves it. Approved vouchers
 * are never edited: they are cancelled by an approved reversing voucher.
 */
export interface JournalVoucher {
  id: string;
  code: string;
  date: ISODate;
  description: string;
  lines: JournalVoucherLine[];
  status: "draft" | "approved";
  preparedBy: string;
  preparedById?: string;
  preparedAt: string;
  approvedBy?: string;
  approvedById?: string;
  approvedAt?: string;
  /** On a reversing voucher: the voucher it cancels. */
  reversalOf?: string;
  /** On a cancelled voucher: its reversing voucher, and why. */
  voidedBy?: string;
  voidReason?: string;
}

/* ------------------------------------------- đề nghị thanh toán / hoàn ứng */

/** One expense on a claim, before VAT. */
export interface ExpenseClaimLine {
  /** 153, 242, 6421, 6422, 635 or 811 (CLAIM_ACCOUNTS). */
  account: string;
  label: string;
  amount: number;
  vatRate?: number;
}

/**
 * Đề nghị thanh toán: someone paid a company expense (or a supplier's
 * purchase) out of their own pocket, or spent an advance. Once someone other
 * than the preparer approves it, the expense is booked on the day it was
 * spent: first against that person's open advance (Có 141), the rest as owed
 * to them (Có 338) until a reimbursement voucher pays them back.
 */
export interface ExpenseClaim {
  id: string;
  code: string;
  /** Day the money was spent. */
  date: ISODate;
  /** Who spent it (and is owed it); matched by name with vouchers' party. */
  employee: string;
  description: string;
  /** Who sold it (shop, supplier): for the VAT list and the cash rule. */
  seller: string;
  sellerTaxCode?: string;
  /** How the person paid the seller: cash, or card / bank transfer. */
  paidBy: "cash" | "bank";
  lines: ExpenseClaimLine[];
  /** Pays (part of) a purchase instead of expenses: Nợ 331. */
  purchaseId?: string;
  purchaseAmount?: number;
  invoice?: PurchaseInvoice;
  status: "draft" | "approved" | "rejected";
  preparedBy: string;
  preparedById?: string;
  preparedAt: string;
  approvedBy?: string;
  approvedById?: string;
  approvedAt?: string;
  /** Set on approval: the part settled against the person's advance (141). */
  toAdvance?: number;
  rejectReason?: string;
  /** Cancelled after approval: reversed in the books on this day. */
  voidedAt?: ISODate;
  voidedBy?: string;
  voidReason?: string;
}

export interface CompanyInfo {
  name: string;
  taxCode: string;
  address: string;
  phone: string;
  email: string;
}

/** Online store (website) settings, managed from ERP → Cài đặt. */
export interface StoreSettings {
  /** Accept orders from the website checkout. */
  acceptOnlineOrders: boolean;
  /** Allow website orders beyond available stock (pre-orders). */
  allowBackorder: boolean;
  shippingFee: number;
  /** Orders with a subtotal at or above this ship free (0 = never free). */
  freeShippingFrom: number;
  /** Shown to buyers who choose bank transfer, e.g. "Vietcombank · 0123456789 · CONG TY …". */
  bankTransferInfo: string;
  /** Where new-order notification emails go (needs RESEND_API_KEY). Empty = the site's contact email. */
  notifyEmail: string;
}

export interface ErpData {
  version: 1;
  company: CompanyInfo;
  /** Optional for datasets created before the website integration. */
  store?: StoreSettings;
  /** Date of opening balances (cash accounts + "opening" stock moves). */
  openingDate: ISODate;
  /**
   * Books are closed up to and including this date: no document dated on or
   * before it can be created, changed or cancelled. Corrections go into an
   * open period instead (reversing entries).
   */
  lockedThrough?: ISODate;
  items: Item[];
  stockMoves: StockMove[];
  customers: Customer[];
  orders: Order[];
  suppliers: Supplier[];
  purchases: Purchase[];
  production: ProductionBatch[];
  adjustments: StockAdjustment[];
  cashAccounts: CashAccount[];
  vouchers: CashVoucher[];
  /** Phiếu kế toán khác (manual journal entries). */
  journalVouchers: JournalVoucher[];
  /** Đề nghị thanh toán / hoàn ứng. */
  expenseClaims: ExpenseClaim[];
  lots: Lot[];
  qcChecks: QcCheck[];
  /** Products shown on the website (/shop), edited in Admin → Website. */
  webProducts: WebProduct[];
  /** Images on the website's pages, by slot (lib/site-images.ts); only slots changed in the admin. */
  siteImages?: Record<string, SiteImage[]>;
  counters: Record<string, number>;
}

export type WebProductForm = "whole-bean" | "drip";

export interface WebProductImage {
  /** "/media/<id>.webp" (uploaded in the admin) or "/assets/…" (shipped with the site). */
  src: string;
  alt: string;
}

/**
 * A size of a website product (250g, 500g, 1kg…). Each size is its own ERP
 * stock item, linked by Item.productSlug = key; its price and stock come from
 * that item, priceVnd being used while none is linked. A product sold in one
 * size has a single option with an empty label.
 */
export interface WebProductOption {
  /** Lowercase letters, digits and hyphens; unique across the website. */
  key: string;
  label: string;
  priceVnd: number;
}

/**
 * A product page on the website. The first image is the main one (cards,
 * cart, social previews).
 */
export interface WebProduct {
  id: string;
  /** URL: /shop/<slug>. Lowercase letters, digits and hyphens. */
  slug: string;
  name: string;
  variant: string;
  /** Price of the first option (kept for records written before options existed). */
  priceVnd: number;
  /** Sizes. Records written before sizes existed have none: their slug is their only option. */
  options?: WebProductOption[];
  /** Grind levels the buyer picks from (whole bean products); empty = no choice. */
  grinds?: Grind[];
  badge?: string;
  form: WebProductForm;
  images: WebProductImage[];
  flavorNotes: string[];
  spec: { farm: string; region: string; altitude: string; process: string; roast: string };
  brewGuides: { title: string; body: string }[];
  /** Hidden products keep their page data but are not listed or sold. */
  published: boolean;
  /** Position in the shop (ascending). */
  sort: number;
  updatedAt?: string;
  updatedBy?: string;
}
