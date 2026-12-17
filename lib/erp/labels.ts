import type {
  CashAccountKind,
  CustomerType,
  ItemKind,
  LotSource,
  OrderStatus,
  PurchaseStatus,
  QcStage,
  QcStatus,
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
  production_in: "Nhập từ sản xuất",
  production_out: "Xuất cho sản xuất",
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
  advance_out: "Chi tạm ứng",
  advance_return: "Thu hoàn tạm ứng",
  reimbursement: "Chi hoàn ứng",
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

export const ITEM_KINDS: Record<ItemKind, string> = {
  finished: "Thành phẩm",
  semi: "Bán thành phẩm (cà phê rang mộc)",
  material: "Nguyên vật liệu / bao bì",
};

export const QC_STATUS: Record<QcStatus, { label: string; tone: Tone }> = {
  pending: { label: "Chờ QC", tone: "warn" },
  passed: { label: "Đạt", tone: "good" },
  hold: { label: "Giữ", tone: "accent" },
  rejected: { label: "Loại", tone: "bad" },
};

export const QC_STAGES: Record<QcStage, string> = {
  green: "Nhân xanh đầu vào",
  roast: "Sau rang",
  pack: "Đóng gói",
};

export const LOT_SOURCES: Record<LotSource, string> = {
  opening: "Tồn đầu kỳ",
  purchase: "Nhập mua",
  roast: "Mẻ rang",
  pack: "Đóng gói",
  adjust: "Kiểm kê thừa",
};

export interface QcField {
  key: string;
  label: string;
  type: "number" | "text" | "check";
  unit?: string;
  /** Specification: values outside [min, max] are flagged on the form. */
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
}

/** What each QC form records. Specs follow common specialty-coffee practice (SCA). */
export const QC_FIELDS: Record<QcStage, QcField[]> = {
  green: [
    { key: "moisture", label: "Độ ẩm", type: "number", unit: "%", min: 10, max: 12, step: 0.1, hint: "Chuẩn 10–12%" },
    { key: "defects", label: "Lỗi / 300g", type: "number", unit: "lỗi", min: 0, max: 5, step: 1, hint: "Specialty: ≤ 5 lỗi toàn phần" },
    { key: "screen", label: "Cỡ sàng", type: "text", hint: "VD: S16–18" },
    { key: "smell", label: "Mùi", type: "text", hint: "Sạch, không mốc, không lạ" },
  ],
  roast: [
    { key: "agtron", label: "Màu rang (Agtron)", type: "number", min: 45, max: 75, step: 1, hint: "Theo profile: espresso ~50–60, filter ~60–70" },
    { key: "cupping", label: "Điểm cupping SCA", type: "number", unit: "điểm", min: 80, max: 100, step: 0.25, hint: "Specialty: ≥ 80" },
    { key: "quakers", label: "Hạt non (quaker) / 100g", type: "number", min: 0, max: 3, step: 1 },
    { key: "notes", label: "Hương vị", type: "text", hint: "VD: chocolate, cam, mật ong" },
  ],
  pack: [
    { key: "netWeight", label: "Khối lượng tịnh (mẫu)", type: "number", unit: "g", step: 1, hint: "Cân 5 gói, ghi gói nhẹ nhất" },
    { key: "netWeightOk", label: "Khối lượng đạt (không thiếu)", type: "check" },
    { key: "seal", label: "Hàn kín, không xì", type: "check" },
    { key: "valve", label: "Van 1 chiều hoạt động", type: "check" },
    { key: "label", label: "Nhãn đúng: ngày rang, HSD, mã lô", type: "check" },
  ],
};

/** Fields of a QC form that are outside spec. */
export function qcOutOfSpec(stage: QcStage, metrics: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const f of QC_FIELDS[stage]) {
    const v = metrics[f.key];
    if (f.type === "number" && typeof v === "number") {
      if ((f.min !== undefined && v < f.min) || (f.max !== undefined && v > f.max)) out.push(f.label);
    }
    if (f.type === "check" && v === false) out.push(f.label);
  }
  return out;
}
