import type {
  CashAccountKind,
  CustomerType,
  OrderStatus,
  PurchaseStatus,
  SalesChannel,
  StockMoveKind,
  VoucherCategory,
} from "./types";

export type Tone = "neutral" | "info" | "warn" | "good" | "bad" | "accent";

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: Tone }> = {
  draft: { label: "Nháp", tone: "neutral" },
  confirmed: { label: "Đã xác nhận", tone: "info" },
  shipping: { label: "Đang giao", tone: "accent" },
  completed: { label: "Hoàn thành", tone: "good" },
  cancelled: { label: "Đã hủy", tone: "bad" },
};

export const PURCHASE_STATUS: Record<PurchaseStatus, { label: string; tone: Tone }> = {
  ordered: { label: "Đã đặt hàng", tone: "info" },
  received: { label: "Đã nhập kho", tone: "good" },
  cancelled: { label: "Đã hủy", tone: "bad" },
};

export const CHANNELS: Record<SalesChannel, string> = {
  website: "Website",
  store: "Cửa hàng",
  shopee: "Shopee",
  tiktok: "TikTok Shop",
  b2b: "B2B / Sỉ",
};

export const CUSTOMER_TYPES: Record<CustomerType, string> = {
  retail: "Khách lẻ",
  cafe: "Quán cà phê",
  wholesale: "Khách sỉ",
  agent: "Đại lý",
};

export const CASH_KINDS: Record<CashAccountKind, string> = {
  cash: "Tiền mặt",
  bank: "Ngân hàng",
  ewallet: "Ví điện tử",
};

export const MOVE_KINDS: Record<StockMoveKind, string> = {
  opening: "Tồn đầu kỳ",
  purchase: "Nhập mua",
  sale: "Xuất bán",
  production_in: "Nhập thành phẩm",
  production_out: "Xuất NVL sản xuất",
  adjust: "Điều chỉnh",
  sale_reversal: "Hoàn kho (hủy đơn)",
};

export const VOUCHER_CATEGORIES: Record<VoucherCategory, string> = {
  sale_receipt: "Thu tiền bán hàng",
  supplier_payment: "Trả nhà cung cấp",
  expense_selling: "Chi phí bán hàng",
  expense_admin: "Chi phí quản lý",
  tax_payment: "Nộp thuế",
  capital: "Góp vốn",
  other_income: "Thu nhập khác",
  transfer_in: "Chuyển tiền đến",
  transfer_out: "Chuyển tiền đi",
};

export const EXPENSE_LABELS: { label: string; category: VoucherCategory }[] = [
  { label: "Lương nhân viên", category: "expense_admin" },
  { label: "Thuê mặt bằng / xưởng rang", category: "expense_admin" },
  { label: "Điện, nước, gas rang", category: "expense_admin" },
  { label: "Văn phòng phẩm, phần mềm", category: "expense_admin" },
  { label: "Marketing, quảng cáo", category: "expense_selling" },
  { label: "Phí vận chuyển", category: "expense_selling" },
  { label: "Phí sàn TMĐT", category: "expense_selling" },
  { label: "Hội chợ, triển lãm", category: "expense_selling" },
  { label: "Chi phí khác", category: "expense_admin" },
];
