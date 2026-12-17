/**
 * Chart of accounts: Thông tư 133/2016/TT-BTC (chế độ kế toán doanh nghiệp
 * nhỏ và vừa), the accounts a coffee roaster and exporter uses. Under TT133
 * selling and administrative costs are sub-accounts of 642 (6421, 6422).
 */
export type AccountType = "asset" | "liability" | "equity" | "revenue" | "expense" | "closing";

export interface LedgerAccount {
  code: string;
  name: string;
  type: AccountType;
  /** Contra account: its balance has the opposite sign of its type (214). */
  contra?: boolean;
}

export const CHART_OF_ACCOUNTS: LedgerAccount[] = [
  { code: "111", name: "Tiền mặt", type: "asset" },
  { code: "112", name: "Tiền gửi ngân hàng / ví điện tử", type: "asset" },
  { code: "131", name: "Phải thu của khách hàng", type: "asset" },
  { code: "133", name: "Thuế GTGT được khấu trừ", type: "asset" },
  { code: "138", name: "Phải thu khác", type: "asset" },
  { code: "141", name: "Tạm ứng", type: "asset" },
  { code: "152", name: "Nguyên liệu, vật liệu", type: "asset" },
  { code: "153", name: "Công cụ, dụng cụ", type: "asset" },
  { code: "154", name: "Chi phí SXKD dở dang (cà phê rang chưa đóng gói)", type: "asset" },
  { code: "155", name: "Thành phẩm", type: "asset" },
  { code: "156", name: "Hàng hóa", type: "asset" },
  { code: "211", name: "Tài sản cố định", type: "asset" },
  { code: "214", name: "Hao mòn tài sản cố định", type: "asset", contra: true },
  { code: "242", name: "Chi phí trả trước", type: "asset" },
  { code: "331", name: "Phải trả cho người bán", type: "liability" },
  { code: "3331", name: "Thuế GTGT phải nộp", type: "liability" },
  { code: "3334", name: "Thuế thu nhập doanh nghiệp", type: "liability" },
  { code: "3335", name: "Thuế thu nhập cá nhân", type: "liability" },
  { code: "3338", name: "Thuế khác, phí, lệ phí", type: "liability" },
  { code: "334", name: "Phải trả người lao động", type: "liability" },
  { code: "338", name: "Phải trả, phải nộp khác (BHXH, KPCĐ, phải trả cá nhân chi hộ)", type: "liability" },
  { code: "341", name: "Vay và nợ thuê tài chính", type: "liability" },
  { code: "411", name: "Vốn đầu tư của chủ sở hữu", type: "equity" },
  { code: "421", name: "Lợi nhuận sau thuế chưa phân phối", type: "equity" },
  { code: "511", name: "Doanh thu bán hàng và cung cấp dịch vụ", type: "revenue" },
  { code: "515", name: "Doanh thu hoạt động tài chính", type: "revenue" },
  { code: "711", name: "Thu nhập khác", type: "revenue" },
  { code: "632", name: "Giá vốn hàng bán", type: "expense" },
  { code: "635", name: "Chi phí tài chính", type: "expense" },
  { code: "6421", name: "Chi phí bán hàng", type: "expense" },
  { code: "6422", name: "Chi phí quản lý doanh nghiệp", type: "expense" },
  { code: "811", name: "Chi phí khác", type: "expense" },
  { code: "821", name: "Chi phí thuế thu nhập doanh nghiệp", type: "expense" },
  { code: "911", name: "Xác định kết quả kinh doanh", type: "closing" },
];

export const ACCOUNT_NAME: Record<string, string> = Object.fromEntries(CHART_OF_ACCOUNTS.map((a) => [a.code, a.name]));

export function accountOf(code: string): LedgerAccount | undefined {
  return CHART_OF_ACCOUNTS.find((a) => a.code === code);
}

/** True when the account's balance normally sits on the debit side. */
export function debitNormal(a: LedgerAccount | undefined): boolean {
  if (!a) return true;
  const base = a.type === "asset" || a.type === "expense" || a.type === "closing";
  return a.contra ? !base : base;
}

/**
 * Accounts a manual journal voucher may not touch, because a business document
 * keeps their detail: cash and bank (phiếu thu/chi, so cash balances stay
 * right), receivables and payables (per order and purchase), and stock (per
 * item and lot). Changes there go through those documents.
 */
export const DOCUMENT_ACCOUNTS: Record<string, string> = {
  "111": "phiếu thu/chi",
  "112": "phiếu thu/chi",
  "131": "đơn hàng và phiếu thu",
  "331": "phiếu mua và phiếu chi",
  "152": "phiếu nhập/xuất kho",
  "154": "lệnh rang/đóng gói",
  "155": "phiếu nhập/xuất kho",
  "156": "phiếu nhập/xuất kho",
  "911": "bút toán kết chuyển cuối kỳ",
};

/** VAT rates on purchase invoices, in percent. */
/** Accounts an expense claim (đề nghị thanh toán) may charge. Stock goes through Mua hàng. */
export const CLAIM_ACCOUNTS = ["6421", "6422", "153", "242", "635", "811"];

export const VAT_RATES = [0, 5, 8, 10] as const;

/**
 * Nghị định 320/2025/NĐ-CP (from 15/12/2025): a purchase or payment of this
 * amount or more counts as a deductible expense only when paid without cash.
 * The same applies to one farmer's purchases totalling this much in a day.
 */
export const NON_CASH_THRESHOLD = 5_000_000;
