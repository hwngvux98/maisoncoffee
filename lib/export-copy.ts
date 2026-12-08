import { CONTACT_EMAIL } from "@/lib/site";
import type { Locale } from "@/lib/i18n";

/**
 * Copy for the Export / B2B page (`/export`, `/vi/export`, `/zh/export`).
 * Kept apart from `lib/i18n.ts` because only this page uses it.
 * Prices are never published here: quotes go out per buyer (EXW/FOB/DDP).
 */
export interface ExportCopy {
  meta: { title: string; description: string };
  hero: {
    eyebrow: string;
    heading: string;
    subhead: string;
    ctaInquiry: string;
    ctaLines: string;
    markets: string[];
  };
  facts: { value: string; label: string }[];
  lines: {
    eyebrow: string;
    heading: string;
    items: { name: string; process: string; body: string; formats: string }[];
    note: string;
  };
  terms: {
    eyebrow: string;
    heading: string;
    body: string;
    items: { code: string; title: string; body: string }[];
  };
  docs: {
    eyebrow: string;
    heading: string;
    items: { title: string; body: string; status?: string }[];
  };
  steps: {
    eyebrow: string;
    heading: string;
    items: { title: string; body: string }[];
  };
  shows: { eyebrow: string; heading: string; items: string[]; imageAlt: string };
  form: {
    eyebrow: string;
    heading: string;
    body: string;
    companyLabel: string;
    contactNameLabel: string;
    emailLabel: string;
    countryLabel: string;
    businessTypeLabel: string;
    businessTypes: string[];
    interestLabel: string;
    interests: string[];
    volumeLabel: string;
    volumes: string[];
    messengerLabel: string;
    messengerPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    selectPlaceholder: string;
    submit: string;
    submitting: string;
    success: string;
    error: string;
  };
}

const en: ExportCopy = {
  meta: {
    title: "Export & Wholesale — Vietnam Arabica from Sơn La",
    description:
      "Roasted highland Arabica and drip bags from Maison Coffee's roastery in Sơn La, Vietnam, for importers, distributors and cafés in China, Korea and Southeast Asia. EXW, FOB Hai Phong and DDP quotes, COA per lot.",
  },
  hero: {
    eyebrow: "Export & Wholesale",
    heading: "Vietnam Arabica, roasted at origin, shipped to your market",
    subhead:
      "We grow, process and roast highland Arabica in Mai Sơn, Sơn La, and pack it in our own roastery. Importers, distributors and cafés get one supplier from farm to container.",
    ctaInquiry: "Request samples & a quote",
    ctaLines: "See product lines",
    markets: ["China", "Korea", "Southeast Asia"],
  },
  facts: [
    { value: "800m+", label: "Growing altitude in Sơn La" },
    { value: "PROBAT", label: "Drum roaster at our own roastery" },
    { value: "COA", label: "Certificate of analysis for every lot" },
    { value: "EXW · FOB · DDP", label: "Quoted in USD or CNY" },
  ],
  lines: {
    eyebrow: "Product lines",
    heading: "Two whole-bean lines and drip bags",
    items: [
      {
        name: "Maison Specialty",
        process: "Honey processed · medium-light roast",
        body: "Our flagship. Body and caramel sweetness from honey processing, with notes of caramel, dark chocolate and black tea.",
        formats: "Whole bean · 250 g · 500 g · 1 kg",
      },
      {
        name: "Maison Premium",
        process: "Washed · medium roast",
        body: "A clean, balanced washed Arabica for cafés and retail shelves that want a dependable everyday cup.",
        formats: "Whole bean · 250 g · 500 g",
      },
      {
        name: "Drip bags",
        process: "Maison Specialty · nitrogen-flushed",
        body: "Single-serve pour-over: 8 g per bag, each bag sealed with nitrogen to keep it fresh on the shelf.",
        formats: "Boxes of 5 or 10 bags",
      },
    ],
    note: "Green Arabica from Sơn La is available on request.",
  },
  terms: {
    eyebrow: "Trade terms",
    heading: "Quoted the way you buy",
    body: "Every quote is made for your volume, packing and destination. Trial lots can ship LCL, so you can start small.",
    items: [
      {
        code: "EXW",
        title: "Ex Works, Sơn La",
        body: "Collect from our roastery in Mai Sơn with your own forwarder.",
      },
      {
        code: "FOB",
        title: "Free on Board, Hai Phong",
        body: "We handle inland transport, export customs and origin documents to the port of Hai Phong.",
      },
      {
        code: "DDP",
        title: "Delivered Duty Paid, China",
        body: "Delivered to your warehouse in China with duties and import VAT paid, through our customs partner. CIF on request.",
      },
    ],
  },
  docs: {
    eyebrow: "Quality & documents",
    heading: "Paperwork ready for import",
    items: [
      {
        title: "Certificate of analysis",
        body: "A COA for every export lot: moisture, roast date, batch code and sensory notes.",
      },
      {
        title: "Food safety test report",
        body: "Laboratory test report for our roasted coffee, shared with every quote.",
      },
      {
        title: "Certificate of origin",
        body: "Form E for China under the ASEAN–China agreement, other forms on request.",
      },
      {
        title: "Chinese labelling",
        body: "Chinese back labels for shipments to mainland China.",
      },
      {
        title: "HACCP",
        body: "Our roastery is being audited for HACCP certification.",
        status: "In progress",
      },
    ],
  },
  steps: {
    eyebrow: "How it works",
    heading: "From first sample to first container",
    items: [
      {
        title: "Tell us what you need",
        body: "Send the form below with your market, products and volume.",
      },
      {
        title: "Samples & quotation",
        body: "We ship a sample kit and quote EXW, FOB or DDP within a few working days.",
      },
      {
        title: "Trial order",
        body: "Start with a small LCL lot, packed and labelled for your market.",
      },
      {
        title: "Ship with documents",
        body: "Each shipment leaves with its COA, certificate of origin, invoice and packing list.",
      },
    ],
  },
  shows: {
    eyebrow: "Meet us",
    heading: "Trade shows we have poured at",
    items: [
      "CIIE Shanghai 2026",
      "World of Coffee Bangkok 2026",
      "Vietnam Expo 2026",
      "Cafe Show Hanoi 2025 · 2026",
      "Coffee Show Seoul 2025",
      "Seoul Food 2025",
    ],
    imageAlt: "Maison Coffee's booth at CIIE 2026 in Shanghai",
  },
  form: {
    eyebrow: "Wholesale inquiry",
    heading: "Request samples & a quote",
    body: `We reply within two working days. You can also write to ${CONTACT_EMAIL} or reach us on WeChat, WhatsApp or Zalo.`,
    companyLabel: "Company",
    contactNameLabel: "Your name",
    emailLabel: "Work email",
    countryLabel: "Country / market",
    businessTypeLabel: "Business type",
    businessTypes: [
      "Importer / distributor",
      "Café or roaster",
      "Retail or e-commerce",
      "Hotel, office or HoReCa",
      "Other",
    ],
    interestLabel: "Interested in",
    interests: ["Maison Specialty", "Maison Premium", "Drip bags", "Green beans"],
    volumeLabel: "Expected volume per order",
    volumes: ["Samples only for now", "Under 100 kg", "100–500 kg", "500 kg – 1 tonne", "Over 1 tonne"],
    messengerLabel: "WeChat / WhatsApp / KakaoTalk (optional)",
    messengerPlaceholder: "e.g. WeChat: maison_buyer",
    messageLabel: "Message (optional)",
    messagePlaceholder: "Destination port, packing, certifications you need…",
    selectPlaceholder: "Choose…",
    submit: "Send inquiry",
    submitting: "Sending…",
    success: "Thank you. We have your inquiry and will reply within two working days.",
    error: `Something went wrong sending your inquiry. Please try again or email ${CONTACT_EMAIL}.`,
  },
};

const vi: ExportCopy = {
  meta: {
    title: "Xuất khẩu & Bán sỉ — Arabica Sơn La",
    description:
      "Cà phê Arabica rang và drip bag từ xưởng rang của Maison Coffee tại Sơn La, cho nhà nhập khẩu, nhà phân phối và quán cà phê tại Trung Quốc, Hàn Quốc và Đông Nam Á. Báo giá EXW, FOB Hải Phòng, DDP, COA theo từng lô.",
  },
  hero: {
    eyebrow: "Xuất khẩu & Bán sỉ",
    heading: "Arabica Việt Nam, rang tại vùng trồng, giao tới thị trường của bạn",
    subhead:
      "Chúng tôi trồng, sơ chế và rang Arabica vùng cao tại Mai Sơn, Sơn La, đóng gói ngay tại xưởng của mình. Nhà nhập khẩu, nhà phân phối và quán cà phê làm việc với một nhà cung cấp duy nhất từ nông trại tới container.",
    ctaInquiry: "Nhận mẫu & báo giá",
    ctaLines: "Xem các dòng sản phẩm",
    markets: ["Trung Quốc", "Hàn Quốc", "Đông Nam Á"],
  },
  facts: [
    { value: "800m+", label: "Độ cao vùng trồng tại Sơn La" },
    { value: "PROBAT", label: "Máy rang trống tại xưởng riêng" },
    { value: "COA", label: "Phiếu phân tích cho từng lô" },
    { value: "EXW · FOB · DDP", label: "Báo giá bằng USD hoặc CNY" },
  ],
  lines: {
    eyebrow: "Dòng sản phẩm",
    heading: "Hai dòng cà phê hạt và drip bag",
    items: [
      {
        name: "Maison Specialty",
        process: "Sơ chế mật ong · rang vừa-sáng",
        body: "Dòng chủ lực. Thân dày và vị ngọt caramel từ sơ chế mật ong, hậu vị caramel, sô-cô-la đen và trà đen.",
        formats: "Nguyên hạt · 250 g · 500 g · 1 kg",
      },
      {
        name: "Maison Premium",
        process: "Sơ chế ướt · rang vừa",
        body: "Arabica sơ chế ướt sạch vị, cân bằng, phù hợp quán cà phê và kệ bán lẻ cần một ly ổn định hằng ngày.",
        formats: "Nguyên hạt · 250 g · 500 g",
      },
      {
        name: "Drip bag",
        process: "Maison Specialty · bơm khí N₂",
        body: "Cà phê phin giấy pha một ly: 8 g mỗi gói, từng gói bơm khí nitơ để giữ độ tươi trên kệ.",
        formats: "Hộp 5 hoặc 10 gói",
      },
    ],
    note: "Có cung cấp nhân xanh Arabica Sơn La theo yêu cầu.",
  },
  terms: {
    eyebrow: "Điều kiện giao hàng",
    heading: "Báo giá theo cách bạn mua",
    body: "Mỗi báo giá được làm theo sản lượng, quy cách đóng gói và điểm đến của bạn. Lô thử có thể đi hàng lẻ (LCL) để bắt đầu với số lượng nhỏ.",
    items: [
      {
        code: "EXW",
        title: "Giao tại xưởng, Sơn La",
        body: "Nhận hàng tại xưởng rang ở Mai Sơn bằng đơn vị vận chuyển của bạn.",
      },
      {
        code: "FOB",
        title: "Giao lên tàu, cảng Hải Phòng",
        body: "Chúng tôi lo vận chuyển nội địa, thủ tục hải quan xuất khẩu và chứng từ xuất xứ tới cảng Hải Phòng.",
      },
      {
        code: "DDP",
        title: "Giao tận kho, Trung Quốc",
        body: "Giao tới kho của bạn tại Trung Quốc, đã gồm thuế nhập khẩu và VAT, qua đối tác thông quan. Có báo giá CIF theo yêu cầu.",
      },
    ],
  },
  docs: {
    eyebrow: "Chất lượng & chứng từ",
    heading: "Chứng từ sẵn sàng cho nhập khẩu",
    items: [
      {
        title: "Phiếu phân tích (COA)",
        body: "COA cho từng lô xuất khẩu: độ ẩm, ngày rang, mã lô và ghi chú cảm quan.",
      },
      {
        title: "Phiếu kiểm nghiệm an toàn thực phẩm",
        body: "Phiếu kiểm nghiệm của phòng thí nghiệm cho cà phê rang, gửi kèm mỗi báo giá.",
      },
      {
        title: "Chứng nhận xuất xứ",
        body: "C/O mẫu E đi Trung Quốc theo hiệp định ASEAN–Trung Quốc, các mẫu khác theo yêu cầu.",
      },
      {
        title: "Nhãn tiếng Trung",
        body: "Nhãn phụ tiếng Trung cho hàng đi Trung Quốc đại lục.",
      },
      {
        title: "HACCP",
        body: "Xưởng rang đang được đánh giá chứng nhận HACCP.",
        status: "Đang thực hiện",
      },
    ],
  },
  steps: {
    eyebrow: "Quy trình",
    heading: "Từ mẫu đầu tiên tới container đầu tiên",
    items: [
      {
        title: "Cho chúng tôi biết nhu cầu",
        body: "Gửi form bên dưới với thị trường, sản phẩm và sản lượng.",
      },
      {
        title: "Mẫu & báo giá",
        body: "Chúng tôi gửi bộ mẫu và báo giá EXW, FOB hoặc DDP trong vài ngày làm việc.",
      },
      {
        title: "Đơn hàng thử",
        body: "Bắt đầu với một lô LCL nhỏ, đóng gói và dán nhãn theo thị trường của bạn.",
      },
      {
        title: "Giao hàng kèm chứng từ",
        body: "Mỗi lô hàng đi kèm COA, C/O, hóa đơn thương mại và phiếu đóng gói.",
      },
    ],
  },
  shows: {
    eyebrow: "Gặp chúng tôi",
    heading: "Các hội chợ Maison đã tham gia",
    items: [
      "CIIE Thượng Hải 2026",
      "World of Coffee Bangkok 2026",
      "Vietnam Expo 2026",
      "Cafe Show Hà Nội 2025 · 2026",
      "Coffee Show Seoul 2025",
      "Seoul Food 2025",
    ],
    imageAlt: "Gian hàng Maison Coffee tại CIIE 2026, Thượng Hải",
  },
  form: {
    eyebrow: "Yêu cầu bán sỉ",
    heading: "Nhận mẫu & báo giá",
    body: `Chúng tôi phản hồi trong hai ngày làm việc. Bạn cũng có thể gửi email tới ${CONTACT_EMAIL} hoặc nhắn qua WeChat, WhatsApp, Zalo.`,
    companyLabel: "Công ty",
    contactNameLabel: "Họ tên",
    emailLabel: "Email công việc",
    countryLabel: "Quốc gia / thị trường",
    businessTypeLabel: "Loại hình",
    businessTypes: [
      "Nhà nhập khẩu / phân phối",
      "Quán cà phê hoặc xưởng rang",
      "Bán lẻ hoặc thương mại điện tử",
      "Khách sạn, văn phòng, HoReCa",
      "Khác",
    ],
    interestLabel: "Sản phẩm quan tâm",
    interests: ["Maison Specialty", "Maison Premium", "Drip bag", "Nhân xanh"],
    volumeLabel: "Sản lượng dự kiến mỗi đơn",
    volumes: ["Hiện chỉ cần mẫu", "Dưới 100 kg", "100–500 kg", "500 kg – 1 tấn", "Trên 1 tấn"],
    messengerLabel: "WeChat / WhatsApp / Zalo (không bắt buộc)",
    messengerPlaceholder: "VD: Zalo: 0912…",
    messageLabel: "Lời nhắn (không bắt buộc)",
    messagePlaceholder: "Cảng đến, quy cách đóng gói, chứng nhận cần có…",
    selectPlaceholder: "Chọn…",
    submit: "Gửi yêu cầu",
    submitting: "Đang gửi…",
    success: "Cảm ơn bạn. Chúng tôi đã nhận yêu cầu và sẽ phản hồi trong hai ngày làm việc.",
    error: `Không gửi được yêu cầu. Vui lòng thử lại hoặc email tới ${CONTACT_EMAIL}.`,
  },
};

const zh: ExportCopy = {
  meta: {
    title: "出口与批发 — 越南山罗省阿拉比卡咖啡",
    description:
      "Maison Coffee 在越南山罗省自有烘焙厂生产的高地阿拉比卡烘焙咖啡豆与挂耳咖啡,面向中国、韩国及东南亚的进口商、经销商和咖啡馆。提供 EXW、FOB 海防及 DDP 报价,每批附 COA。",
  },
  hero: {
    eyebrow: "出口与批发",
    heading: "越南阿拉比卡,产地烘焙,直送您的市场",
    subhead:
      "我们在越南山罗省梅山种植、处理并烘焙高地阿拉比卡,在自有烘焙厂完成包装。进口商、经销商和咖啡馆从农场到货柜只需对接一家供应商。",
    ctaInquiry: "索取样品与报价",
    ctaLines: "查看产品线",
    markets: ["中国", "韩国", "东南亚"],
  },
  facts: [
    { value: "800m+", label: "山罗省种植海拔" },
    { value: "PROBAT", label: "自有烘焙厂滚筒烘焙机" },
    { value: "COA", label: "每批次附分析证书" },
    { value: "EXW · FOB · DDP", label: "可用美元或人民币报价" },
  ],
  lines: {
    eyebrow: "产品线",
    heading: "两条咖啡豆产品线及挂耳咖啡",
    items: [
      {
        name: "Maison Specialty 精品系列",
        process: "蜜处理 · 中浅烘焙",
        body: "我们的主打产品。蜜处理带来饱满醇厚与焦糖甜感,风味有焦糖、黑巧克力和红茶。",
        formats: "整豆 · 250 克 · 500 克 · 1 公斤",
      },
      {
        name: "Maison Premium 优选系列",
        process: "水洗处理 · 中度烘焙",
        body: "干净、平衡的水洗阿拉比卡,适合需要稳定日常口感的咖啡馆与零售货架。",
        formats: "整豆 · 250 克 · 500 克",
      },
      {
        name: "挂耳咖啡",
        process: "Maison Specialty · 充氮保鲜",
        body: "单杯手冲:每包 8 克,每包充氮密封,货架上保持新鲜。",
        formats: "每盒 5 包或 10 包",
      },
    ],
    note: "可按需供应山罗省阿拉比卡生豆。",
  },
  terms: {
    eyebrow: "贸易条款",
    heading: "按您的采购方式报价",
    body: "每份报价均根据您的采购量、包装和目的地制定。试单可走拼箱(LCL),小批量起步。",
    items: [
      {
        code: "EXW",
        title: "工厂交货,山罗省",
        body: "由您的货代到梅山烘焙厂提货。",
      },
      {
        code: "FOB",
        title: "船上交货,海防港",
        body: "我们负责内陆运输、出口报关及原产地文件,交货至海防港。",
      },
      {
        code: "DDP",
        title: "完税后交货,中国",
        body: "通过清关合作伙伴送至您在中国的仓库,已含进口关税和增值税。CIF 可按需报价。",
      },
    ],
  },
  docs: {
    eyebrow: "质量与单证",
    heading: "进口所需单证齐全",
    items: [
      {
        title: "分析证书 (COA)",
        body: "每个出口批次附 COA:含水量、烘焙日期、批号及感官描述。",
      },
      {
        title: "食品安全检测报告",
        body: "烘焙咖啡的实验室检测报告,随报价一并提供。",
      },
      {
        title: "原产地证书",
        body: "出口中国提供中国—东盟自贸协定 E 表(Form E),其他格式可按需办理。",
      },
      {
        title: "中文标签",
        body: "出口中国大陆的货物附中文背标。",
      },
      {
        title: "HACCP",
        body: "我们的烘焙厂正在进行 HACCP 认证审核。",
        status: "进行中",
      },
    ],
  },
  steps: {
    eyebrow: "合作流程",
    heading: "从第一份样品到第一个货柜",
    items: [
      {
        title: "告诉我们您的需求",
        body: "填写下方表格,注明市场、产品和采购量。",
      },
      {
        title: "样品与报价",
        body: "我们寄送样品,并在几个工作日内提供 EXW、FOB 或 DDP 报价。",
      },
      {
        title: "试单",
        body: "从小批量拼箱开始,按您的市场包装并贴标。",
      },
      {
        title: "随附单证发货",
        body: "每批货物随附 COA、原产地证书、商业发票和装箱单。",
      },
    ],
  },
  shows: {
    eyebrow: "与我们见面",
    heading: "我们参加过的展会",
    items: [
      "上海进博会 CIIE 2026",
      "World of Coffee 曼谷 2026",
      "越南国际博览会 2026",
      "河内咖啡展 2025 · 2026",
      "首尔咖啡展 2025",
      "首尔食品展 2025",
    ],
    imageAlt: "Maison Coffee 在 2026 年上海进博会的展位",
  },
  form: {
    eyebrow: "批发询价",
    heading: "索取样品与报价",
    body: `我们会在两个工作日内回复。您也可以发邮件至 ${CONTACT_EMAIL},或通过微信、WhatsApp 联系我们。`,
    companyLabel: "公司名称",
    contactNameLabel: "联系人",
    emailLabel: "工作邮箱",
    countryLabel: "国家 / 市场",
    businessTypeLabel: "业务类型",
    businessTypes: ["进口商 / 经销商", "咖啡馆或烘焙商", "零售或电商", "酒店、办公室或餐饮渠道", "其他"],
    interestLabel: "感兴趣的产品",
    interests: ["Maison Specialty 精品系列", "Maison Premium 优选系列", "挂耳咖啡", "生豆"],
    volumeLabel: "每单预计采购量",
    volumes: ["目前只需样品", "100 公斤以下", "100–500 公斤", "500 公斤 – 1 吨", "1 吨以上"],
    messengerLabel: "微信 / WhatsApp(选填)",
    messengerPlaceholder: "例如:微信 maison_buyer",
    messageLabel: "留言(选填)",
    messagePlaceholder: "目的港、包装要求、所需认证……",
    selectPlaceholder: "请选择……",
    submit: "提交询价",
    submitting: "提交中……",
    success: "感谢您的询价,我们会在两个工作日内回复。",
    error: `提交失败,请重试或发邮件至 ${CONTACT_EMAIL}。`,
  },
};

const exportCopy: Record<Locale, ExportCopy> = { en, vi, zh };

export function getExportCopy(locale: Locale): ExportCopy {
  return exportCopy[locale];
}
