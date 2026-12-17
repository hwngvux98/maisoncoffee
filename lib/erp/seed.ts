/**
 * Demo data: ~6 months of plausible Maison Coffee operations, generated
 * deterministically by replaying real business operations (ops.ts), so the
 * seeded books are internally consistent — stock never goes negative, every
 * receipt matches an order, the trial balance balances.
 *
 * All names below are fictional sample data.
 */
import {
  createOrder,
  createProduction,
  createPurchase,
  createRoast,
  newLot,
  recordQc,
  usableQty,
  createVoucher,
  onHand,
  orderTotals,
  purchaseTotal,
  receivePurchase,
  setOrderStatus,
  upsertCustomer,
  upsertSupplier,
  cashBalance,
} from "./ops";
import { addDays, addMonths, daysBetween, startOfMonth } from "./format";
import { defaultWebProducts } from "./web";
import type { Customer, CustomerType, ErpData, ISODate, Item, OrderLine, QcMetrics, SalesChannel } from "./types";

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function emptyData(openingDate: ISODate): ErpData {
  return {
    version: 1,
    company: {
      name: "Maison Coffee",
      taxCode: "",
      address: "Mai Sơn, Sơn La, Việt Nam",
      phone: "",
      email: "",
    },
    openingDate,
    items: [],
    stockMoves: [],
    customers: [],
    orders: [],
    suppliers: [],
    purchases: [],
    production: [],
    adjustments: [],
    cashAccounts: [],
    vouchers: [],
    journalVouchers: [],
    expenseClaims: [],
    lots: [],
    qcChecks: [],
    webProducts: [],
    counters: {},
  };
}

const M = (id: string, sku: string, name: string, unit: string, avgCost: number, reorderPoint: number): Item => ({
  id, sku, name, kind: "material", unit, price: 0, avgCost, reorderPoint, active: true,
});

/** Lots for coffee; packaging is not lot-tracked. */
const LOTS = { trackLots: true, requireQc: true } as const;

export const BASE_ITEMS: Item[] = [
  { ...M("nvl-green", "NVL-NHAN", "Cà phê nhân Arabica Sơn La (honey)", "kg", 140000, 150), ...LOTS, shelfLifeDays: 365 },
  {
    id: "btp-roast", sku: "BTP-RANG", name: "Cà phê rang mộc Arabica Sơn La (chưa đóng gói)", kind: "semi", unit: "kg",
    price: 0, avgCost: 168000, reorderPoint: 30, active: true, ...LOTS, shelfLifeDays: 60,
  },
  M("nvl-bag250", "NVL-TUI250", "Túi van 1 chiều 250g", "cái", 3500, 200),
  M("nvl-bag500", "NVL-TUI500", "Túi van 1 chiều 500g", "cái", 4500, 100),
  M("nvl-bag1k", "NVL-TUI1K", "Túi van 1 chiều 1kg", "cái", 6000, 100),
  M("nvl-drip", "NVL-DRIP", "Túi lọc drip (giấy lọc + màng)", "cái", 600, 1000),
  M("nvl-box10", "NVL-HOP10", "Hộp giấy drip 10 gói", "cái", 7000, 100),
  M("nvl-box5", "NVL-HOP5", "Hộp giấy drip 5 gói", "cái", 5000, 100),
  {
    id: "tp-wb250", sku: "MS-WB250", name: "Maison Specialty · Hạt rang 250g", kind: "finished", unit: "túi",
    price: 200000, avgCost: 0, reorderPoint: 40, productSlug: "whole-bean-250g", active: true, ...LOTS, shelfLifeDays: 365,
    bom: [{ itemId: "btp-roast", qty: 0.25 }, { itemId: "nvl-bag250", qty: 1 }],
  },
  {
    id: "tp-wb500", sku: "MS-WB500", name: "Maison Specialty · Hạt rang 500g", kind: "finished", unit: "túi",
    price: 370000, avgCost: 0, reorderPoint: 20, productSlug: "whole-bean-500g", active: true, ...LOTS, shelfLifeDays: 365,
    bom: [{ itemId: "btp-roast", qty: 0.5 }, { itemId: "nvl-bag500", qty: 1 }],
  },
  {
    id: "tp-wb1k", sku: "MS-WB1K", name: "Maison Specialty · Hạt rang 1kg", kind: "finished", unit: "túi",
    price: 720000, avgCost: 0, reorderPoint: 20, productSlug: "whole-bean-1kg", active: true, ...LOTS, shelfLifeDays: 365,
    bom: [{ itemId: "btp-roast", qty: 1 }, { itemId: "nvl-bag1k", qty: 1 }],
  },
  {
    id: "tp-drip10", sku: "MS-DRIP10", name: "Maison Specialty · Drip hộp 10 gói", kind: "finished", unit: "hộp",
    price: 125000, avgCost: 0, reorderPoint: 30, productSlug: "drip-bags-10", active: true, ...LOTS, shelfLifeDays: 365,
    bom: [{ itemId: "btp-roast", qty: 0.1 }, { itemId: "nvl-drip", qty: 10 }, { itemId: "nvl-box10", qty: 1 }],
  },
  {
    id: "tp-drip5", sku: "MS-DRIP5", name: "Maison Specialty · Drip hộp 5 gói", kind: "finished", unit: "hộp",
    price: 62000, avgCost: 0, reorderPoint: 30, productSlug: "drip-bags-5", active: true, ...LOTS, shelfLifeDays: 365,
    bom: [{ itemId: "btp-roast", qty: 0.05 }, { itemId: "nvl-drip", qty: 5 }, { itemId: "nvl-box5", qty: 1 }],
  },
];

/** A clean slate: master data + accounts, no transactions. */
export function blankData(today: ISODate): ErpData {
  const d = emptyData(today);
  return {
    ...d,
    items: BASE_ITEMS.map((i) => ({ ...i, avgCost: i.kind === "material" ? i.avgCost : 0 })),
    webProducts: defaultWebProducts(),
    cashAccounts: [
      { id: "acc-cash", name: "Quỹ tiền mặt", kind: "cash", openingBalance: 0 },
      { id: "acc-bank", name: "Tài khoản ngân hàng", kind: "bank", openingBalance: 0 },
      { id: "acc-momo", name: "Ví MoMo", kind: "ewallet", openingBalance: 0 },
    ],
    counters: {},
  };
}

const RETAIL_NAMES = [
  "Nguyễn Thu Hà", "Trần Minh Đức", "Lê Phương Anh", "Phạm Quốc Bảo", "Hoàng Ngọc Lan",
  "Vũ Đức Thắng", "Đặng Mai Linh", "Bùi Thanh Tùng", "Đỗ Khánh Vy", "Ngô Gia Huy",
  "Dương Hải Yến", "Lý Hoàng Nam", "Mai Bảo Ngọc", "Trịnh Văn Khoa", "Phan Thảo My",
];

const BUSINESS: { name: string; type: CustomerType; address: string }[] = [
  { name: "Cà phê Gác Nhỏ", type: "cafe", address: "Hoàn Kiếm, Hà Nội" },
  { name: "Đồi Thông Coffee", type: "cafe", address: "TP. Đà Lạt, Lâm Đồng" },
  { name: "The Morning Brew House", type: "cafe", address: "Quận 3, TP. Hồ Chí Minh" },
  { name: "Công ty TNHH Thực phẩm An Nhiên", type: "wholesale", address: "Cầu Giấy, Hà Nội" },
  { name: "Đại lý Tây Bắc Xanh", type: "agent", address: "TP. Sơn La" },
  { name: "Lotus Bean Trading Co.", type: "wholesale", address: "Shanghai, China" },
];

export function seedData(today: ISODate): ErpData {
  const rand = mulberry32(20260601);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));

  const start = addMonths(today, -5); // first day of the month, 5 months back
  let d: ErpData = {
    ...blankData(start),
    cashAccounts: [
      { id: "acc-cash", name: "Quỹ tiền mặt", kind: "cash", openingBalance: 60_000_000 },
      { id: "acc-bank", name: "Ngân hàng Vietcombank", kind: "bank", openingBalance: 350_000_000 },
      { id: "acc-momo", name: "Ví MoMo", kind: "ewallet", openingBalance: 5_000_000 },
    ],
  };

  // Opening stock (costed at standard cost)
  const opening: [string, number, number][] = [
    ["nvl-green", 450, 140000], ["nvl-bag250", 600, 3500], ["nvl-bag500", 300, 4500],
    ["nvl-bag1k", 300, 6000], ["nvl-drip", 4000, 600], ["nvl-box10", 300, 7000], ["nvl-box5", 300, 5000],
    ["btp-roast", 40, 168000],
    ["tp-wb250", 80, 45500], ["tp-wb500", 40, 87000], ["tp-wb1k", 40, 174000],
    ["tp-drip10", 60, 27000], ["tp-drip5", 60, 17000],
  ];
  d = {
    ...d,
    items: d.items.map((i) => {
      const o = opening.find((x) => x[0] === i.id);
      return o ? { ...i, avgCost: o[2] } : i;
    }),
  };
  // Opening stock: coffee gets one lot per item, counted and accepted at the start.
  for (const [idx, [itemId, q, c]] of opening.entries()) {
    let lotId: string | undefined;
    if (d.items.find((i) => i.id === itemId)?.trackLots) {
      const [next, lot] = newLot(d, { itemId, date: start, source: "opening", note: "Tồn đầu kỳ" });
      d = { ...next, lots: next.lots.map((l) => (l.id === lot.id ? { ...l, qcStatus: "passed" as const } : l)) };
      lotId = lot.id;
    }
    d = {
      ...d,
      stockMoves: [...d.stockMoves, {
        id: `mv_open_${idx}`, date: start, itemId, qty: q, unitCost: c, kind: "opening" as const, note: "Tồn đầu kỳ",
        ...(lotId ? { lotId } : {}),
      }],
    };
  }

  // Suppliers
  const supplierIds: string[] = [];
  for (const s of [
    { name: "HTX Nông nghiệp Chiềng Mai", phone: "0212 000 111", address: "Mai Sơn, Sơn La", note: "Nhân xanh Arabica, chế biến honey" },
    { name: "Công ty Bao bì Xanh Việt", phone: "024 0000 222", address: "Long Biên, Hà Nội", note: "Túi van, túi lọc drip" },
    { name: "Xưởng in Hộp giấy Minh Phát", phone: "024 0000 333", address: "Hoàng Mai, Hà Nội", note: "Hộp giấy drip" },
  ]) {
    const [next, sup] = upsertSupplier(d, s);
    d = next;
    supplierIds.push(sup.id);
  }
  const [SUP_FARM, SUP_PACK, SUP_BOX] = supplierIds;

  // Customers
  const walkIn = upsertCustomer(d, { name: "Khách lẻ (vãng lai)", type: "retail", phone: "", email: "", address: "", taxCode: "", note: "Dùng cho bán lẻ tại quầy" }, start);
  d = walkIn[0];
  const retail: Customer[] = [];
  for (const name of RETAIL_NAMES) {
    const [next, c] = upsertCustomer(d, {
      name, type: "retail",
      phone: `09${between(10000000, 99999999)}`,
      email: "", address: pick(["Hà Nội", "TP. Hồ Chí Minh", "Đà Nẵng", "Hải Phòng", "Sơn La"]),
      taxCode: "", note: "",
    }, addDays(start, between(0, 60)));
    d = next;
    retail.push(c);
  }
  const business: Customer[] = [];
  for (const b of BUSINESS) {
    const [next, c] = upsertCustomer(d, {
      name: b.name, type: b.type, phone: `0${between(200000000, 999999999)}`, email: "",
      address: b.address, taxCode: b.type === "cafe" ? "" : `0${between(100000000, 999999999)}`,
      note: b.type === "cafe" ? "Giao hàng 2 tuần/lần, công nợ 15 ngày" : "Công nợ 30 ngày",
    }, start);
    d = next;
    business.push(c);
  }

  // Helpers
  const QC_TEAM = ["Lò Thị Mai", "Quàng Văn Sơn"];
  const qcPass = (date: ISODate, lotId: string) => {
    const lot = d.lots.find((l) => l.id === lotId)!;
    const kind = d.items.find((i) => i.id === lot.itemId)!.kind;
    const metrics: QcMetrics =
      kind === "material"
        ? { moisture: between(105, 118) / 10, defects: between(1, 5), screen: "S16–18", smell: "Thơm, sạch" }
        : kind === "semi"
          ? { agtron: between(58, 68), cupping: between(820, 860) / 10, quakers: between(0, 3) }
          : { netWeightOk: true, seal: true, label: true, valve: true };
    d = recordQc(d, { date, lotId, inspector: pick(QC_TEAM), metrics, result: "passed", note: "" })[0];
  };
  const qcNewLots = (date: ISODate, refId: string) => {
    for (const l of d.lots) if (l.refId === refId && l.qcStatus === "pending") qcPass(date, l.id);
  };

  const purchase = (date: ISODate, supplierId: string, lines: { itemId: string; qty: number; unitCost: number }[], payAfter: number) => {
    const [next, p] = createPurchase(d, { date, supplierId, lines, note: "" });
    d = receivePurchase(next, p.id, addDays(date, 2));
    qcNewLots(addDays(date, 2), p.id);
    const payDate = addDays(date, payAfter);
    if (payDate <= today) {
      const amount = purchaseTotal(p);
      const acc = cashBalance(d, "acc-bank") >= amount ? "acc-bank" : null;
      if (acc) {
        d = createVoucher(d, {
          date: payDate, direction: "out", accountId: acc, amount, category: "supplier_payment",
          label: "Thanh toán nhà cung cấp", refType: "purchase", refId: p.id,
          party: d.suppliers.find((s) => s.id === supplierId)?.name ?? "", note: p.code,
        })[0];
      }
    }
  };

  const buyGreen = (date: ISODate, kg: number) => {
    const [next, p] = createPurchase(d, { date: addDays(date, -3), supplierId: SUP_FARM, lines: [{ itemId: "nvl-green", qty: kg, unitCost: between(138, 148) * 1000 }], note: "Nhập bổ sung" });
    const recv = addDays(date, -1) < start ? start : addDays(date, -1);
    d = receivePurchase(next, p.id, recv);
    qcNewLots(recv, p.id);
  };
  const roast = (date: ISODate, needKg: number) => {
    // Batches of 15 kg green, the roaster's capacity.
    const kgIn = Math.max(30, Math.ceil(needKg / 0.8 / 15) * 15);
    if (usableQty(d, "nvl-green", date) < kgIn) buyGreen(date, 300);
    const loss = between(140, 180) / 1000;
    const [next, b] = createRoast(d, {
      date, inputItemId: "nvl-green", kgIn, outputItemId: "btp-roast", kgOut: Math.round(kgIn * (1 - loss) * 10) / 10,
      machine: "Giesen W15", profile: pick(["Medium · Filter", "Medium-dark · Espresso"]), roaster: "Cầm Văn Hùng", note: "",
    });
    d = next;
    if (b.outputLotId) qcPass(date, b.outputLotId);
  };

  const produce = (date: ISODate, itemId: string, q: number) => {
    const item = d.items.find((i) => i.id === itemId)!;
    for (const b of item.bom ?? []) {
      const need = b.qty * q;
      if (b.itemId === "btp-roast") {
        const have = usableQty(d, "btp-roast", date);
        if (have < need) roast(date, need - have);
        continue;
      }
      if (onHand(d, b.itemId) < need) {
        const mat = d.items.find((i) => i.id === b.itemId)!;
        const sup = b.itemId === "nvl-green" ? SUP_FARM : b.itemId.startsWith("nvl-box") ? SUP_BOX : SUP_PACK;
        const buyQty = b.itemId === "nvl-green" ? 300 : Math.ceil(need / 100) * 100 + 500;
        const [next, p] = createPurchase(d, { date: addDays(date, -3), supplierId: sup, lines: [{ itemId: b.itemId, qty: buyQty, unitCost: mat.avgCost }], note: "Nhập bổ sung" });
        d = receivePurchase(next, p.id, addDays(date, -1) < start ? start : addDays(date, -1));
      }
    }
    d = createProduction(d, { date, outputItemId: itemId, qty: q, note: "Đóng gói định kỳ" });
    const batch = d.production[d.production.length - 1];
    if (batch.outputLotId) qcPass(date, batch.outputLotId);
  };

  const finished = d.items.filter((i) => i.kind === "finished");
  const ensure = (date: ISODate, itemId: string, q: number) => {
    const item = finished.find((i) => i.id === itemId)!;
    if (usableQty(d, itemId, date) - q < item.reorderPoint) {
      const batch = itemId === "tp-wb250" ? 120 : itemId.startsWith("tp-drip") ? 100 : 50;
      produce(date, itemId, Math.max(batch, q));
    }
  };

  const expense = (date: ISODate, label: string, category: "expense_admin" | "expense_selling", amount: number, accountId = "acc-bank") => {
    if (date > today) return;
    if (cashBalance(d, accountId) < amount) accountId = "acc-bank";
    if (cashBalance(d, accountId) < amount) return;
    d = createVoucher(d, { date, direction: "out", accountId, amount, category, label, party: "", note: "" })[0];
  };

  const retailWeights: [string, number][] = [["tp-wb250", 5], ["tp-drip10", 4], ["tp-drip5", 3], ["tp-wb500", 2], ["tp-wb1k", 1]];
  const weighted = () => {
    const total = retailWeights.reduce((s, w) => s + w[1], 0);
    let r = rand() * total;
    for (const [id, w] of retailWeights) if ((r -= w) < 0) return id;
    return retailWeights[0][0];
  };
  const priceOf = (id: string) => d.items.find((i) => i.id === id)!.price;

  const totalDays = daysBetween(start, today);
  for (let day = 0; day <= totalDays; day++) {
    const date = addDays(start, day);
    const dom = Number(date.slice(8, 10));
    const age = daysBetween(date, today);

    // Monthly fixed costs
    if (dom === 1) {
      expense(date, "Thuê mặt bằng / xưởng rang", "expense_admin", 18_000_000);
      expense(date, "Văn phòng phẩm, phần mềm", "expense_admin", between(800, 1500) * 1000, "acc-cash");
      // Packaging restock each month
      purchase(date, SUP_PACK, [
        { itemId: "nvl-bag250", qty: 150, unitCost: 3500 },
        { itemId: "nvl-drip", qty: 2000, unitCost: 600 },
      ], 20);
    }
    if (dom === 3 && Number(date.slice(5, 7)) % 2 === 0) {
      purchase(date, SUP_FARM, [{ itemId: "nvl-green", qty: 250, unitCost: between(138, 148) * 1000 }], 10);
      purchase(date, SUP_BOX, [
        { itemId: "nvl-box10", qty: 200, unitCost: 7000 },
        { itemId: "nvl-box5", qty: 200, unitCost: 5000 },
      ], 25);
    }
    if (day === 40) expense(date, "Hội chợ, triển lãm", "expense_selling", 35_000_000);
    if (dom === 5) expense(date, "Lương nhân viên", "expense_admin", 52_000_000);
    if (dom === 10) expense(date, "Điện, nước, gas rang", "expense_admin", between(28, 42) * 100_000);
    if (dom === 12) expense(date, "Marketing, quảng cáo", "expense_selling", between(50, 90) * 100_000);
    if (dom === 15) expense(date, "Phí sàn TMĐT", "expense_selling", between(15, 30) * 100_000, "acc-momo");
    if (dom === 25) expense(date, "Phí vận chuyển", "expense_selling", between(30, 55) * 100_000);
    if (dom === 20 && day > 25) {
      // Pay VAT collected during the previous month
      const prevStart = addMonths(date, -1);
      const vat = d.orders
        .filter((o) => o.date >= prevStart && o.date < startOfMonth(date) && o.status !== "cancelled" && o.status !== "draft")
        .reduce((s, o) => s + orderTotals(o).vat, 0);
      if (vat > 0) d = createVoucher(d, { date, direction: "out", accountId: "acc-bank", amount: vat, category: "tax_payment", label: "Nộp thuế GTGT", party: "Kho bạc Nhà nước", note: "" })[0];
    }

    // Retail orders
    const nOrders = between(1, 4) + (date.slice(5, 7) >= "11" ? 1 : 0);
    for (let k = 0; k < nOrders; k++) {
      const channel: SalesChannel = pick(["website", "website", "store", "shopee", "shopee", "tiktok"]);
      const customer = channel === "store" && rand() < 0.6 ? walkIn[1] : pick(retail);
      const nLines = between(1, 2);
      const lines: OrderLine[] = [];
      for (let l = 0; l < nLines; l++) {
        const itemId = weighted();
        if (lines.some((x) => x.itemId === itemId)) continue;
        lines.push({ itemId, qty: between(1, 3), price: priceOf(itemId) });
      }
      for (const l of lines) ensure(date, l.itemId, l.qty);
      const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);
      const shippingFee = channel === "store" ? 0 : subtotal >= 500000 ? 0 : 30000;
      const discount = rand() < 0.15 ? Math.round(subtotal * 0.1 / 1000) * 1000 : 0;
      const status = age > 4 ? (rand() < 0.03 ? "cancelled" : "completed") : pick(["confirmed", "shipping", "completed", "draft"] as const);
      const postStatus = status === "cancelled" ? "confirmed" : status;
      const [next, order] = createOrder(d, {
        date, customerId: customer.id, channel, lines, discount, shippingFee, vatRate: 0,
        status: postStatus, note: "",
      });
      d = next;
      if (status === "cancelled") d = setOrderStatus(d, order.id, "cancelled");
      else if (status === "completed") {
        {
          const acc = channel === "store" ? "acc-cash" : channel === "website" ? "acc-bank" : "acc-momo";
          const payDate = channel === "shopee" || channel === "tiktok" ? addDays(date, 7) : date;
          if (payDate <= today) {
            d = createVoucher(d, {
              date: payDate, direction: "in", accountId: acc, amount: orderTotals(order).total,
              category: "sale_receipt", label: "Thu tiền bán hàng", refType: "order", refId: order.id,
              party: customer.name, note: order.code,
            })[0];
          }
        }
      }
    }

    // B2B orders: each business customer roughly every 2 weeks
    for (const [idx, biz] of business.entries()) {
      if ((day + idx * 3) % 14 !== 0) continue;
      const lines: OrderLine[] =
        biz.type === "cafe"
          ? [{ itemId: "tp-wb1k", qty: between(5, 12), price: 650000 }]
          : [
              { itemId: "tp-wb1k", qty: between(10, 25), price: 620000 },
              { itemId: "tp-drip10", qty: between(20, 50), price: 105000 },
            ];
      for (const l of lines) ensure(date, l.itemId, l.qty);
      const status = age > 6 ? "completed" : age > 2 ? "shipping" : "confirmed";
      const [next, order] = createOrder(d, {
        date, customerId: biz.id, channel: "b2b", lines, discount: 0, shippingFee: 0, vatRate: 0.08,
        status, note: biz.type === "cafe" ? "Giao hàng định kỳ" : "Hợp đồng nguyên tắc",
      });
      d = next;
      const terms = biz.type === "cafe" ? 15 : 30;
      const payDate = addDays(date, terms + between(-3, 10));
      if (payDate <= today) {
        d = createVoucher(d, {
          date: payDate, direction: "in", accountId: "acc-bank", amount: orderTotals(order).total,
          category: "sale_receipt", label: "Thu tiền bán hàng", refType: "order", refId: order.id,
          party: biz.name, note: order.code,
        })[0];
      }
    }

    // Move spare cash into the bank weekly
    if (date.endsWith("-28")) {
      const spare = cashBalance(d, "acc-cash") - 20_000_000;
      if (spare > 5_000_000) {
        const amount = Math.floor(spare / 1_000_000) * 1_000_000;
        d = createVoucher(d, { date, direction: "out", accountId: "acc-cash", amount, category: "transfer_out", label: "Chuyển tiền nội bộ", party: "Ngân hàng Vietcombank", note: "Nộp tiền mặt vào tài khoản", }, )[0];
        const out = d.vouchers[d.vouchers.length - 1];
        d = createVoucher(d, { date, direction: "in", accountId: "acc-bank", amount, category: "transfer_in", label: "Chuyển tiền nội bộ", party: "Quỹ tiền mặt", note: "Nộp tiền mặt vào tài khoản" })[0];
        const inn = d.vouchers[d.vouchers.length - 1];
        const tf = `tf_seed_${day}`;
        d = { ...d, vouchers: d.vouchers.map((v) => (v.id === out.id || v.id === inn.id ? { ...v, transferId: tf } : v)) };
      }
    }
  }

  // Leave QC some work: a green delivery waiting for inspection and one on hold.
  const recent = addDays(today, -2);
  if (recent > start) {
    for (const [kg, hold] of [[120, false], [60, true]] as const) {
      const [next, p] = createPurchase(d, { date: recent, supplierId: SUP_FARM, lines: [{ itemId: "nvl-green", qty: kg, unitCost: 142000 }], note: hold ? "Lô thử nghiệm natural" : "" });
      d = receivePurchase(next, p.id, recent);
      const lot = d.lots.find((l) => l.refId === p.id);
      if (hold && lot)
        d = recordQc(d, {
          date: recent, lotId: lot.id, inspector: QC_TEAM[0], result: "hold",
          metrics: { moisture: 12.8, defects: 4, screen: "S16–18", smell: "Hơi ngái" },
          note: "Độ ẩm 12,8% vượt chuẩn — phơi/sấy lại rồi kiểm lại",
        })[0];
    }
  }

  return d;
}
