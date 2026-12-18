import { CONTACT_EMAIL } from "@/lib/site";

export type Locale = "en" | "vi" | "zh";

const localePrefixes: Record<Locale, string> = {
  en: "",
  vi: "/vi",
  zh: "/zh",
};

export interface StatItem {
  value: string;
  label: string;
}

export interface RoastStep {
  number: string;
  title: string;
  body: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface Dictionary {
  locale: Locale;
  nav: {
    coffee: string;
    story: string;
    roasting: string;
    wholesale: string;
    brewGuide: string;
    shop: string;
    cartLabel: string;
    menuLabel: string;
    closeMenuLabel: string;
  };
  hero: {
    eyebrow: string;
    heading: string;
    subhead: string;
    ctaShop: string;
    ctaStory: string;
    slideAlts: string[];
    slideAlts2: string[];
    prevLabel: string;
    nextLabel: string;
    slideLabel: string;
  };
  stats: StatItem[];
  story: {
    eyebrow: string;
    heading: string;
    paragraphs: string[];
    cta: string;
    imageAlt: string;
  };
  roasting: {
    eyebrow: string;
    heading: string;
    steps: RoastStep[];
  };
  featured: {
    heading: string;
    viewAll: string;
  };
  provenance: {
    ribbon1: string;
    ribbon2: string;
    line: string;
  };
  wholesale: {
    eyebrow: string;
    heading: string;
    body: string;
    tags: string[];
    formTitle: string;
    businessNameLabel: string;
    workEmailLabel: string;
    submit: string;
    submitting: string;
    success: string;
    error: string;
  };
  footer: {
    description: string;
    shopHeading: string;
    companyHeading: string;
    contactHeading: string;
    shopAllLink: string;
    cartLink: string;
    ourStoryLink: string;
    roastingLink: string;
    brewGuideLink: string;
    wholesaleLink: string;
    address: string;
    copyright: string;
  };
  shop: {
    eyebrow: string;
    heading: string;
    subhead: string;
    addToCart: string;
    vatNote: string;
    soldOut: string;
    /** Lowest price of a product sold in several sizes; {price} is replaced. */
    fromPrice: string;
    /** Button on a card whose product needs a size or grind picked first. */
    chooseOptions: string;
  };
  product: {
    addToCart: string;
    quantityLabel: string;
    specTitle: string;
    brewingTitle: string;
    crossSellTitle: string;
    farmLabel: string;
    regionLabel: string;
    altitudeLabel: string;
    processLabel: string;
    roastLabel: string;
    flavorLabel: string;
    vatNote: string;
    soldOut: string;
    breadcrumbShop: string;
    prevImageLabel: string;
    nextImageLabel: string;
    sizeLabel: string;
    grindLabel: string;
  };
  cart: {
    title: string;
    empty: string;
    browse: string;
    subtotal: string;
    shippingNote: string;
    checkout: string;
    checkoutNotice: string;
    remove: string;
    soldOut: string;
    quantityLabel: string;
    continueShopping: string;
  };
  checkout: {
    title: string;
    contactTitle: string;
    name: string;
    phone: string;
    email: string;
    address: string;
    note: string;
    notePlaceholder: string;
    paymentTitle: string;
    cod: string;
    codHint: string;
    bank: string;
    bankHint: string;
    summaryTitle: string;
    subtotal: string;
    shipping: string;
    shippingFree: string;
    freeShippingFrom: string;
    total: string;
    placeOrder: string;
    placing: string;
    editCart: string;
    successTitle: string;
    successBody: string;
    bankInstructions: string;
    transferNote: string;
    backToShop: string;
    errorInvalid: string;
    errorOutOfStock: string;
    errorUnavailable: string;
    errorClosed: string;
    errorPriceChanged: string;
    errorGeneric: string;
  };
  contactWidget: {
    toggleLabel: string;
    closeLabel: string;
    zaloLabel: string;
    whatsappLabel: string;
    instagramLabel: string;
    wechatLabel: string;
    wechatModalTitle: string;
    wechatModalBody: string;
  };
  brewingGuides: {
    heroHeading: string;
    heroSubhead: string;
    sectionHeading: string;
    equipmentLabel: string;
    specLabels: {
      bean: string;
      grind: string;
      water: string;
      temp: string;
      time: string;
    };
    stepLabel: string;
    otherMethodsHeading: string;
    backToGuides: string;
  };
  faq: FaqItem[];
}

export const dictionaries: Record<Locale, Dictionary> = {
  en: {
    locale: "en",
    nav: {
      coffee: "Coffee",
      story: "Our Story",
      roasting: "Roasting",
      wholesale: "Export & Wholesale",
      brewGuide: "Brew Guide",
      shop: "Shop",
      cartLabel: "Open cart",
      menuLabel: "Open menu",
      closeMenuLabel: "Close menu",
    },
    hero: {
      eyebrow: "From Mai Son · Son La · Vietnam",
      heading: "Specialty Arabica from Northwest Vietnam",
      subhead:
        "Grown with dedication, roasted at origin. We partner directly with Thái, H'Mông and Kinh farming families in Mai Sơn, Sơn La, 800–1,100 m above sea level, and roast every batch just kilometers from their farms.",
      ctaShop: "Shop the collection",
      ctaStory: "Our story",
      slideAlts: [
        "Terraced Arabica coffee farm on a misty highland slope in Mai Sơn, Sơn La",
        "Ripe Arabica coffee cherries ready for hand-picking on the branch in Sơn La, Vietnam",
        "A H'Mông farmer hand-picking ripe coffee cherries on a hillside in Mai Sơn, Sơn La",
        "Freshly picked coffee cherries held in the hands of Maison's farmer partners in Sơn La, Vietnam",
      ],
      slideAlts2: [
        "COFFEE SHOW HANOI 2025",
        "COFFEE SHOW SEOUL 2025",
        "WORLD OF COFFEE BANGKOK 2026",
        "COFFEE SHOW SEOUL 2025",
        "VIETNAM EXPO 2026",
        "VIETNAM EXPO 2026",
        "SEOUL FOOD 2025",
        "CIIE SHANGHAI 2026",
        "CAFE SHOW HANOI 2026",
      ],
      prevLabel: "Previous slide",
      nextLabel: "Next slide",
      slideLabel: "Go to slide",
    },
    stats: [
      { value: "800–1,100m", label: "Growing altitude" },
      { value: "100%", label: "Highland Arabica" },
      { value: "At origin", label: "Roasted in Mai Sơn" },
      { value: "Direct", label: "Partnership with farmers" },
    ],
    story: {
      eyebrow: "Our Origin",
      heading: "Grown in the highlands of Sơn La",
      paragraphs: [
        "Maison Coffee was founded in Mai Sơn, Sơn La, in the highlands of northwest Vietnam — the region with the largest Arabica-growing area in the country.",
        "We don't buy through middlemen. We partner directly with the Thái, H'Mông and Kinh families who farm these hillsides at 800–1,100 meters, working with them season by season on ripe-cherry picking and careful processing, so every lot can be traced back to the farm it came from.",
        "Then we roast at origin, just kilometers away: honey-processed Specialty from Aratay farm, roasted medium-light, and washed Premium from Bích Thảo, roasted medium-dark. Our goal is simple — to put Sơn La Arabica on the world's specialty coffee map.",
      ],
      cta: "Partner with us",
      imageAlt:
        "Coffee farmer tending Arabica cherries on a terraced hillside in Mai Sơn, Sơn La",
    },
    roasting: {
      eyebrow: "The Craft",
      heading: "From cherry to cup, roasted at origin",
      steps: [
        {
          number: "01",
          title: "Selective harvest",
          body: "Only fully ripe cherries, picked by hand across multiple passes through each row.",
        },
        {
          number: "02",
          title: "Honey processing",
          body: "Mucilage left intact, dried on raised beds in the highland sun — the source of the body and caramel sweetness.",
        },
        {
          number: "03",
          title: "Small-batch roast",
          body: "Roasted on our PROBAT UG22 drum roaster with gentle profiles that protect origin character and keep every batch consistent, so you can taste the farm behind the cup.",
        },
        {
          number: "04",
          title: "Sealed fresh",
          body: "Packed within days of roasting, with the roast date printed on every bag.",
        },
      ],
    },
    featured: {
      heading: "Featured coffees",
      viewAll: "View all coffees →",
    },
    provenance: {
      ribbon1: "FROM SON LA,",
      ribbon2: "VIETNAM",
      line: "Driven by the passion to share the unique flavors of our mountains with the world.",
    },
    wholesale: {
      eyebrow: "Wholesale & Export",
      heading: "For cafés, roasters & export partners",
      body: "We supply green and roasted highland Arabica at scale, with full traceability back to farm, region, altitude and process — plus sample kits shipped worldwide so you can taste before you commit.",
      tags: ["Full traceability", "Green or roasted", "Worldwide shipping"],
      formTitle: "Request a sample kit",
      businessNameLabel: "Business name",
      workEmailLabel: "Work email",
      submit: "Request sample kit",
      submitting: "Sending…",
      success: "Thank you — we'll be in touch about your sample kit shortly.",
      error: `Something went wrong sending your request. Please try again or email ${CONTACT_EMAIL} directly.`,
    },
    footer: {
      description:
        "Grown with dedication, roasted at origin. Specialty Arabica from the highlands of Sơn La, northwest Vietnam.",
      shopHeading: "Shop",
      companyHeading: "Company",
      contactHeading: "Contact",
      shopAllLink: "All coffee",
      cartLink: "Cart",
      ourStoryLink: "Our story",
      roastingLink: "Roasting",
      brewGuideLink: "Brew Guide",
      wholesaleLink: "Export & Wholesale",
      address: "Mai Sơn, Sơn La, Vietnam",
      copyright: "© 2026 Maison Coffee · Mai Sơn, Sơn La, Vietnam",
    },
    shop: {
      eyebrow: "The Collection",
      heading: "Highland Arabica, every way you brew",
      subhead:
        "Single-origin Sơn La coffee — whole bean for your own grind, or drip bags for wherever you are.",
      addToCart: "Add to cart",
      vatNote: "VAT included",
      soldOut: "Sold out",
      fromPrice: "From {price}",
      chooseOptions: "Choose options",
    },
    product: {
      addToCart: "Add to cart",
      quantityLabel: "Quantity",
      specTitle: "Specifications",
      brewingTitle: "Brewing guidance",
      crossSellTitle: "You might also like",
      farmLabel: "Farm",
      regionLabel: "Region",
      altitudeLabel: "Altitude",
      processLabel: "Process",
      roastLabel: "Roast",
      flavorLabel: "Flavor notes",
      vatNote: "VAT included",
      soldOut: "Sold out",
      breadcrumbShop: "Shop",
      prevImageLabel: "Previous image",
      nextImageLabel: "Next image",
      sizeLabel: "Size",
      grindLabel: "Grind",
    },
    cart: {
      title: "Your cart",
      empty: "Your cart is empty.",
      browse: "Browse coffees",
      subtotal: "Subtotal",
      shippingNote: "Shipping & taxes calculated at checkout",
      checkout: "Checkout",
      checkoutNotice: `Online checkout is coming soon — email ${CONTACT_EMAIL} to place this order.`,
      remove: "Remove",
      soldOut: "Not enough stock — reduce the quantity or remove it",
      quantityLabel: "Quantity",
      continueShopping: "Continue shopping",
    },
    checkout: {
      title: "Checkout",
      contactTitle: "Delivery details",
      name: "Full name",
      phone: "Phone number",
      email: "Email (optional)",
      address: "Delivery address",
      note: "Note",
      notePlaceholder: "Delivery time, grind size, gift message…",
      paymentTitle: "Payment",
      cod: "Cash on delivery (COD)",
      codHint: "Pay the courier when your coffee arrives.",
      bank: "Bank transfer",
      bankHint: "We'll show our bank details after you place the order.",
      summaryTitle: "Your order",
      subtotal: "Subtotal",
      shipping: "Shipping",
      shippingFree: "Free",
      freeShippingFrom: "Free shipping on orders from {amount}",
      total: "Total",
      placeOrder: "Place order",
      placing: "Placing your order…",
      editCart: "Edit cart",
      successTitle: "Thank you — your order is in",
      successBody: "Order {code} has been received. We'll call {phone} to confirm before shipping.",
      bankInstructions: "Please transfer {total} to:",
      transferNote: "Transfer note: {code}",
      backToShop: "Back to the shop",
      errorInvalid: "Please check your name, phone number and address.",
      errorOutOfStock: "{product} doesn't have enough stock for that quantity. Please adjust your cart.",
      errorUnavailable: "{product} is no longer available. Please remove it from your cart.",
      errorPriceChanged: "Prices or shipping changed while you were checking out. Please review the updated total and place your order again.",
      errorClosed: `Online ordering is paused right now — email ${CONTACT_EMAIL} and we'll take your order.`,
      errorGeneric: `Something went wrong and your order was not placed. Please try again or email ${CONTACT_EMAIL}.`,
    },
    contactWidget: {
      toggleLabel: "Chat with us",
      closeLabel: "Close",
      zaloLabel: "Chat on Zalo",
      whatsappLabel: "Chat on WhatsApp",
      instagramLabel: "Message us on Instagram",
      wechatLabel: "Add us on WeChat",
      wechatModalTitle: "Scan to add us on WeChat",
      wechatModalBody: "Open WeChat, tap Scan, and point your camera at this code.",
    },
    brewingGuides: {
      heroHeading: "Brew Maison coffee, your way",
      heroSubhead:
        "However you make your coffee, these are our house methods for getting the most out of every batch of Maison Specialty.",
      sectionHeading: "Brew Guide",
      equipmentLabel: "What you'll need",
      specLabels: {
        bean: "Coffee",
        grind: "Grind size",
        water: "Water",
        temp: "Water temp",
        time: "Brew time",
      },
      stepLabel: "Step",
      otherMethodsHeading: "Other ways to brew",
      backToGuides: "All brewing guides",
    },
    faq: [
      {
        question: "Where is Maison Coffee grown?",
        answer:
          "In Mai Sơn, Sơn La — the highland region with the largest Arabica-growing area in Vietnam, above 800 meters, grown by our Thái, H'Mông and Kinh farmer partners.",
      },
      {
        question: "How is it processed?",
        answer:
          "Honey processed: the mucilage is left on the bean and dried on raised beds in the highland sun, then roasted medium-light at our roastery at origin.",
      },
      {
        question: "Do you supply cafés or export partners?",
        answer:
          "Yes. We supply green and roasted highland Arabica at scale with full traceability to farm, region, altitude and process, and ship sample kits worldwide.",
      },
    ],
  },
  vi: {
    locale: "vi",
    nav: {
      coffee: "Cà phê",
      story: "Câu chuyện",
      roasting: "Rang xay",
      wholesale: "Xuất khẩu & Bán sỉ",
      brewGuide: "Hướng dẫn pha",
      shop: "Cửa hàng",
      cartLabel: "Mở giỏ hàng",
      menuLabel: "Mở menu",
      closeMenuLabel: "Đóng menu",
    },
    hero: {
      eyebrow: "Từ Mai Sơn · Sơn La · Việt Nam",
      heading: "Arabica đặc sản từ Tây Bắc Việt Nam",
      subhead:
        "Trồng bằng tâm huyết, rang tại vùng trồng. Chúng tôi hợp tác trực tiếp với các hộ nông dân Thái, H'Mông và Kinh ở Mai Sơn, Sơn La, độ cao 800–1.100 m, và rang từng mẻ chỉ cách nông trại vài chục cây số.",
      ctaShop: "Xem bộ sưu tập",
      ctaStory: "Câu chuyện của chúng tôi",
      slideAlts: [
        "Nương cà phê Arabica bậc thang trong sương sớm tại Mai Sơn, Sơn La",
        "Quả cà phê Arabica chín mọng sẵn sàng thu hái bằng tay tại Sơn La, Việt Nam",
        "Người nông dân H'Mông hái cà phê chín trên nương đồi tại Mai Sơn, Sơn La",
        "Cà phê vừa hái được nâng niu trên tay các nông dân đối tác của Maison tại Sơn La, Việt Nam",
      ],
      slideAlts2: [
        "Gian hàng Maison Coffee tại Cafe Show Hà Nội, với các kệ cà phê Maison Specialty và nhân viên đang pha pour-over",
        "Gian trưng bày Maison Coffee tại Cafe Show Hà Nội, giới thiệu câu chuyện và quy trình sản xuất cà phê",
        "Đội ngũ Maison Coffee tại gian hàng hội chợ quốc tế ở Bangkok",
        "Khách tham quan tụ tập tại gian hàng Maison Coffee ở một hội chợ cà phê",
        "Khách tham quan xem cà phê Maison Specialty tại gian hàng hội chợ xuất khẩu",
        "Nhân viên Maison Coffee pha cà phê cho khách tại lối đi đông đúc của hội chợ",
        "Đội ngũ Maison Coffee tại một hội chợ quốc tế, cùng bộ dụng cụ cupping và thẻ thông số nông trại",
        "Gian hàng Maison Coffee tại Hội chợ Nhập khẩu Quốc tế Trung Quốc (CIIE) ở Thượng Hải, trưng bày cà phê nguyên hạt và túi lọc cùng góc pha pour-over",
        "Gian hàng Maison Coffee tại Cafe Show Hà Nội 2026, nhân viên pha chế đang xay cà phê bên cạnh kệ trưng bày hộp Maison Specialty",
      ],
      prevLabel: "Ảnh trước",
      nextLabel: "Ảnh tiếp theo",
      slideLabel: "Đến ảnh",
    },
    stats: [
      { value: "800–1.100m", label: "Độ cao canh tác" },
      { value: "100%", label: "Arabica vùng cao" },
      { value: "Tại vùng trồng", label: "Rang ở Mai Sơn" },
      { value: "Trực tiếp", label: "Hợp tác cùng nông dân" },
    ],
    story: {
      eyebrow: "Nguồn gốc",
      heading: "Trồng trên vùng cao Sơn La",
      paragraphs: [
        "Maison Coffee được thành lập tại Mai Sơn, Sơn La, vùng cao Tây Bắc Việt Nam — nơi có diện tích trồng Arabica lớn nhất cả nước.",
        "Chúng tôi không mua qua trung gian. Chúng tôi hợp tác trực tiếp với các hộ nông dân Thái, H'Mông và Kinh canh tác trên những triền đồi ở độ cao 800–1.100 mét, cùng họ chăm chút từng vụ từ khâu hái quả chín đến sơ chế, để mỗi lô cà phê đều truy xuất được tới nông trại.",
        "Rồi chúng tôi rang ngay tại vùng trồng, chỉ cách vài chục cây số: dòng Specialty chế biến honey từ nông trại Aratay, rang medium-light, và dòng Premium chế biến ướt từ Bích Thảo, rang medium-dark. Mục tiêu của chúng tôi rất rõ: đưa Arabica Sơn La lên bản đồ cà phê specialty thế giới.",
      ],
      cta: "Hợp tác cùng chúng tôi",
      imageAlt:
        "Người nông dân chăm sóc cà phê Arabica trên nương bậc thang tại Mai Sơn, Sơn La",
    },
    roasting: {
      eyebrow: "Quy trình",
      heading: "Từ quả cà phê đến tách cà phê, rang tại vùng nguyên liệu",
      steps: [
        {
          number: "01",
          title: "Hái chọn lọc",
          body: "Chỉ hái những quả chín đỏ hoàn toàn, bằng tay, qua nhiều đợt hái trên từng hàng cây.",
        },
        {
          number: "02",
          title: "Chế biến honey",
          body: "Giữ nguyên lớp nhớt trên vỏ, phơi trên giàn cao dưới nắng vùng cao — tạo nên độ dày vị và vị ngọt caramel đặc trưng.",
        },
        {
          number: "03",
          title: "Rang mẻ nhỏ",
          body: "Rang trên máy PROBAT UG22 với profile nhẹ nhàng, giữ trọn hương vị vùng trồng và đồng đều giữa các mẻ, để bạn nếm được nông trại phía sau tách cà phê.",
        },
        {
          number: "04",
          title: "Đóng gói khi còn tươi",
          body: "Đóng gói trong vài ngày sau khi rang, với ngày rang được in trên mỗi túi.",
        },
      ],
    },
    featured: {
      heading: "Cà phê nổi bật",
      viewAll: "Xem tất cả →",
    },
    provenance: {
      ribbon1: "TỪ SƠN LA,",
      ribbon2: "VIỆT NAM",
      line: "Với khát khao mang hương vị riêng có của núi rừng quê hương đến với thế giới.",
    },
    wholesale: {
      eyebrow: "Bán sỉ & Xuất khẩu",
      heading: "Dành cho quán cà phê, xưởng rang & đối tác xuất khẩu",
      body: "Chúng tôi cung cấp cà phê Arabica vùng cao — cả nhân xanh và đã rang — với số lượng lớn, truy xuất nguồn gốc đầy đủ đến từng nông trại, vùng trồng, độ cao và phương pháp chế biến, cùng bộ mẫu thử gửi đi khắp thế giới.",
      tags: [
        "Truy xuất nguồn gốc",
        "Nhân xanh hoặc đã rang",
        "Giao hàng toàn cầu",
      ],
      formTitle: "Yêu cầu bộ mẫu thử",
      businessNameLabel: "Tên doanh nghiệp",
      workEmailLabel: "Email công việc",
      submit: "Yêu cầu bộ mẫu thử",
      submitting: "Đang gửi…",
      success: "Cảm ơn bạn — chúng tôi sẽ liên hệ sớm về bộ mẫu thử.",
      error: `Có lỗi khi gửi yêu cầu. Vui lòng thử lại hoặc gửi email trực tiếp đến ${CONTACT_EMAIL}.`,
    },
    footer: {
      description:
        "Trồng bằng tâm huyết, rang tại vùng trồng. Cà phê Arabica đặc sản từ vùng cao Sơn La, Tây Bắc Việt Nam.",
      shopHeading: "Cửa hàng",
      companyHeading: "Công ty",
      contactHeading: "Liên hệ",
      shopAllLink: "Tất cả cà phê",
      cartLink: "Giỏ hàng",
      ourStoryLink: "Câu chuyện",
      roastingLink: "Rang xay",
      brewGuideLink: "Hướng dẫn pha",
      wholesaleLink: "Xuất khẩu & Bán sỉ",
      address: "Mai Sơn, Sơn La, Việt Nam",
      copyright: "© 2026 Maison Coffee · Mai Sơn, Sơn La, Việt Nam",
    },
    shop: {
      eyebrow: "Bộ sưu tập",
      heading: "Arabica vùng cao, mọi cách pha",
      subhead:
        "Cà phê đơn vùng Sơn La — nguyên hạt để tự xay, hoặc túi lọc drip cho mọi lúc mọi nơi.",
      addToCart: "Thêm vào giỏ",
      vatNote: "Đã bao gồm VAT",
      soldOut: "Tạm hết hàng",
      fromPrice: "Từ {price}",
      chooseOptions: "Chọn khối lượng",
    },
    product: {
      addToCart: "Thêm vào giỏ",
      quantityLabel: "Số lượng",
      specTitle: "Thông số",
      brewingTitle: "Hướng dẫn pha",
      crossSellTitle: "Có thể bạn cũng thích",
      farmLabel: "Nông trại",
      regionLabel: "Vùng trồng",
      altitudeLabel: "Độ cao",
      processLabel: "Chế biến",
      roastLabel: "Mức rang",
      flavorLabel: "Hương vị",
      vatNote: "Đã bao gồm VAT",
      soldOut: "Tạm hết hàng",
      breadcrumbShop: "Cửa hàng",
      prevImageLabel: "Ảnh trước",
      nextImageLabel: "Ảnh tiếp theo",
      sizeLabel: "Khối lượng",
      grindLabel: "Mức xay",
    },
    cart: {
      title: "Giỏ hàng của bạn",
      empty: "Giỏ hàng của bạn đang trống.",
      browse: "Khám phá cà phê",
      subtotal: "Tạm tính",
      shippingNote: "Phí vận chuyển & thuế được tính khi thanh toán",
      checkout: "Thanh toán",
      checkoutNotice: `Thanh toán trực tuyến sắp ra mắt — vui lòng email ${CONTACT_EMAIL} để đặt hàng.`,
      remove: "Xóa",
      soldOut: "Không đủ hàng — vui lòng giảm số lượng hoặc xóa",
      quantityLabel: "Số lượng",
      continueShopping: "Tiếp tục mua sắm",
    },
    checkout: {
      title: "Thanh toán",
      contactTitle: "Thông tin giao hàng",
      name: "Họ và tên",
      phone: "Số điện thoại",
      email: "Email (không bắt buộc)",
      address: "Địa chỉ nhận hàng",
      note: "Ghi chú",
      notePlaceholder: "Thời gian nhận, độ xay, lời nhắn tặng quà…",
      paymentTitle: "Thanh toán",
      cod: "Thanh toán khi nhận hàng (COD)",
      codHint: "Trả tiền cho bên giao hàng khi nhận cà phê.",
      bank: "Chuyển khoản ngân hàng",
      bankHint: "Thông tin tài khoản sẽ hiện sau khi bạn đặt hàng.",
      summaryTitle: "Đơn hàng của bạn",
      subtotal: "Tạm tính",
      shipping: "Phí vận chuyển",
      shippingFree: "Miễn phí",
      freeShippingFrom: "Miễn phí vận chuyển cho đơn từ {amount}",
      total: "Tổng cộng",
      placeOrder: "Đặt hàng",
      placing: "Đang đặt hàng…",
      editCart: "Sửa giỏ hàng",
      successTitle: "Cảm ơn bạn — đơn hàng đã được ghi nhận",
      successBody: "Đơn {code} đã được tiếp nhận. Chúng tôi sẽ gọi {phone} để xác nhận trước khi giao.",
      bankInstructions: "Vui lòng chuyển khoản {total} tới:",
      transferNote: "Nội dung chuyển khoản: {code}",
      backToShop: "Quay lại cửa hàng",
      errorInvalid: "Vui lòng kiểm tra họ tên, số điện thoại và địa chỉ.",
      errorOutOfStock: "{product} không còn đủ số lượng bạn chọn. Vui lòng điều chỉnh giỏ hàng.",
      errorUnavailable: "{product} hiện không còn bán. Vui lòng xóa khỏi giỏ hàng.",
      errorPriceChanged: "Giá hoặc phí vận chuyển vừa thay đổi. Vui lòng xem lại tổng tiền mới và đặt hàng lại.",
      errorClosed: `Cửa hàng tạm ngừng nhận đơn online — vui lòng email ${CONTACT_EMAIL} để đặt hàng.`,
      errorGeneric: `Có lỗi xảy ra, đơn hàng chưa được đặt. Vui lòng thử lại hoặc email ${CONTACT_EMAIL}.`,
    },
    contactWidget: {
      toggleLabel: "Nhắn tin cho chúng tôi",
      closeLabel: "Đóng",
      zaloLabel: "Nhắn tin qua Zalo",
      whatsappLabel: "Nhắn tin qua WhatsApp",
      instagramLabel: "Nhắn tin qua Instagram",
      wechatLabel: "Kết bạn qua WeChat",
      wechatModalTitle: "Quét mã để kết bạn WeChat",
      wechatModalBody: "Mở WeChat, chọn Quét (Scan) và đưa camera vào mã này.",
    },
    brewingGuides: {
      heroHeading: "Pha cà phê Maison theo cách của bạn",
      heroSubhead:
        "Dù bạn quen pha theo cách nào, đây là những phương pháp chúng tôi khuyên dùng để tận dụng trọn vẹn hương vị của mỗi mẻ Maison Specialty.",
      sectionHeading: "Hướng dẫn pha",
      equipmentLabel: "Dụng cụ cần chuẩn bị",
      specLabels: {
        bean: "Cà phê",
        grind: "Độ xay",
        water: "Lượng nước",
        temp: "Nhiệt độ nước",
        time: "Thời gian pha",
      },
      stepLabel: "Bước",
      otherMethodsHeading: "Các cách pha khác",
      backToGuides: "Tất cả hướng dẫn pha",
    },
    faq: [
      {
        question: "Cà phê Maison được trồng ở đâu?",
        answer:
          "Tại Mai Sơn, Sơn La — vùng cao Tây Bắc có diện tích trồng Arabica lớn nhất Việt Nam, ở độ cao 800–1.100 mét, bởi các hộ nông dân đối tác người Thái, H'Mông và Kinh mà Maison hợp tác trực tiếp.",
      },
      {
        question: "Cà phê được chế biến như thế nào?",
        answer:
          "Chế biến honey: giữ nguyên lớp nhớt trên vỏ, phơi trên giàn cao dưới nắng vùng cao, sau đó rang medium-light ngay tại xưởng rang ở vùng nguyên liệu.",
      },
      {
        question: "Có cung cấp cho quán cà phê hoặc đối tác xuất khẩu không?",
        answer:
          "Có. Chúng tôi cung cấp cà phê Arabica vùng cao — nhân xanh và đã rang — với số lượng lớn, truy xuất nguồn gốc đầy đủ, và gửi bộ mẫu thử đi khắp thế giới.",
      },
    ],
  },
  zh: {
    locale: "zh",
    nav: {
      coffee: "咖啡",
      story: "品牌故事",
      roasting: "烘焙工艺",
      wholesale: "出口与批发",
      brewGuide: "冲煮指南",
      shop: "商店",
      cartLabel: "打开购物车",
      menuLabel: "打开菜单",
      closeMenuLabel: "关闭菜单",
    },
    hero: {
      eyebrow: "来自 梅山 · 山罗省 · 越南",
      heading: "来自越南西北的精品阿拉比卡",
      subhead:
        "用心种植,产地烘焙。我们与越南山罗省梅山的泰族、苗族和京族农户家庭直接合作,种植海拔800–1,100米,每一批咖啡都在距离农场仅几十公里的地方烘焙。",
      ctaShop: "选购咖啡",
      ctaStory: "品牌故事",
      slideAlts: [
        "越南山罗省梅山云雾缭绕的阶梯状阿拉比卡咖啡田",
        "越南山罗省枝头上准备手工采摘的成熟阿拉比卡咖啡果",
        "一位苗族农户在山罗省梅山的山坡上手工采摘成熟咖啡果",
        "越南山罗省 Maison 农户伙伴手中刚采摘的新鲜咖啡果",
      ],
      slideAlts2: [
        "COFFEE SHOW HANOI 2025",
        "COFFEE SHOW SEOUL 2025",
        "WORLD OF COFFEE BANGKOK 2026",
        "COFFEE SHOW SEOUL 2025",
        "VIETNAM EXPO 2026",
        "VIETNAM EXPO 2026",
        "SEOUL FOOD 2025",
        "CIIE SHANGHAI 2026",
        "CAFE SHOW HANOI 2026",
      ],
      prevLabel: "上一张",
      nextLabel: "下一张",
      slideLabel: "跳转到幻灯片",
    },
    stats: [
      { value: "800–1,100米", label: "种植海拔" },
      { value: "100%", label: "高地阿拉比卡" },
      { value: "产地", label: "梅山现场烘焙" },
      { value: "直接合作", label: "与农户携手" },
    ],
    story: {
      eyebrow: "产地故事",
      heading: "生长于山罗省高地",
      paragraphs: [
        "Maison Coffee 创立于越南西北高地的山罗省梅山——越南阿拉比卡咖啡种植面积最大的产区。",
        "我们不经过中间商,而是与在海拔800–1,100米山坡上耕作的泰族、苗族和京族农户家庭直接合作,每一季都与他们一起把好采摘成熟果实与精细处理的每一步,让每一批咖啡都能追溯到具体农场。",
        "随后我们在仅几十公里外的产地完成烘焙:来自 Aratay 农场的蜜处理精品系列,中浅烘焙;来自 Bích Thảo 的水洗优选系列,中深烘焙。我们的目标很简单——让山罗阿拉比卡登上世界精品咖啡地图。",
      ],
      cta: "与我们合作",
      imageAlt: "咖啡农户在越南山罗省梅山的阶梯状山坡上照料阿拉比卡咖啡果",
    },
    roasting: {
      eyebrow: "工艺",
      heading: "从咖啡果到咖啡杯,产地现场烘焙",
      steps: [
        {
          number: "01",
          title: "精选采摘",
          body: "只手工采摘完全成熟的咖啡果,对每一行咖啡树多次巡回采摘。",
        },
        {
          number: "02",
          title: "蜜处理加工",
          body: "保留果胶层,在高地阳光下的晒架上晾晒——这正是醇厚口感与焦糖甜味的来源。",
        },
        {
          number: "03",
          title: "小批量烘焙",
          body: "使用 PROBAT UG22 滚筒烘焙机,以细致的烘焙曲线保护产地风味并保持每一批的一致性,让您品尝到杯中咖啡背后的那片农场。",
        },
        {
          number: "04",
          title: "新鲜密封",
          body: "烘焙后数日内完成包装,每袋均印有烘焙日期。",
        },
      ],
    },
    featured: {
      heading: "精选咖啡",
      viewAll: "查看全部咖啡 →",
    },
    provenance: {
      ribbon1: "来自山罗省,",
      ribbon2: "越南",
      line: "我们怀抱热忱,致力于将故乡群山独有的风味分享给世界。",
    },
    wholesale: {
      eyebrow: "批发与出口",
      heading: "面向咖啡馆、烘焙商与出口合作伙伴",
      body: "我们可批量供应高地阿拉比卡生豆与熟豆,从农场、产区、海拔到加工方式均可完整溯源,并提供寄往全球的样品套装,方便您在下单前先行试饮。",
      tags: ["完整溯源", "生豆或熟豆", "全球配送"],
      formTitle: "申请样品套装",
      businessNameLabel: "公司名称",
      workEmailLabel: "工作邮箱",
      submit: "申请样品套装",
      submitting: "发送中…",
      success: "感谢您的申请——我们会尽快就样品套装与您联系。",
      error: `发送请求时出现问题,请重试,或直接发邮件至 ${CONTACT_EMAIL}。`,
    },
    footer: {
      description: "用心种植,产地烘焙。来自越南西北山罗省高地的精品阿拉比卡咖啡。",
      shopHeading: "商店",
      companyHeading: "公司",
      contactHeading: "联系方式",
      shopAllLink: "全部咖啡",
      cartLink: "购物车",
      ourStoryLink: "品牌故事",
      roastingLink: "烘焙工艺",
      brewGuideLink: "冲煮指南",
      wholesaleLink: "出口与批发",
      address: "越南山罗省梅山",
      copyright: "© 2026 Maison Coffee · 越南山罗省梅山",
    },
    shop: {
      eyebrow: "咖啡系列",
      heading: "高地阿拉比卡,适配每一种冲煮方式",
      subhead: "越南山罗省单一产区咖啡——整豆自行研磨,或挂耳咖啡随时随地享用。",
      addToCart: "加入购物车",
      vatNote: "含增值税",
      soldOut: "暂时售罄",
      fromPrice: "{price} 起",
      chooseOptions: "选择规格",
    },
    product: {
      addToCart: "加入购物车",
      quantityLabel: "数量",
      specTitle: "产品规格",
      brewingTitle: "冲煮指南",
      crossSellTitle: "您可能也会喜欢",
      farmLabel: "农场",
      regionLabel: "产区",
      altitudeLabel: "海拔",
      processLabel: "加工方式",
      roastLabel: "烘焙度",
      flavorLabel: "风味特征",
      vatNote: "含增值税",
      soldOut: "暂时售罄",
      breadcrumbShop: "商店",
      prevImageLabel: "上一张图片",
      nextImageLabel: "下一张图片",
      sizeLabel: "规格",
      grindLabel: "研磨",
    },
    cart: {
      title: "您的购物车",
      empty: "您的购物车是空的。",
      browse: "浏览咖啡",
      subtotal: "小计",
      shippingNote: "运费及税费将在结算时计算",
      checkout: "结算",
      checkoutNotice: `在线结算即将上线——请发邮件至 ${CONTACT_EMAIL} 下单。`,
      remove: "移除",
      soldOut: "库存不足——请减少数量或移除",
      quantityLabel: "数量",
      continueShopping: "继续选购",
    },
    checkout: {
      title: "结算",
      contactTitle: "收货信息",
      name: "姓名",
      phone: "电话号码",
      email: "邮箱（选填）",
      address: "收货地址",
      note: "备注",
      notePlaceholder: "送货时间、研磨度、礼品留言…",
      paymentTitle: "付款方式",
      cod: "货到付款（COD）",
      codHint: "咖啡送达时向快递员付款。",
      bank: "银行转账",
      bankHint: "下单后将显示我们的银行账户信息。",
      summaryTitle: "您的订单",
      subtotal: "小计",
      shipping: "运费",
      shippingFree: "免运费",
      freeShippingFrom: "订单满 {amount} 免运费",
      total: "合计",
      placeOrder: "提交订单",
      placing: "正在提交订单…",
      editCart: "修改购物车",
      successTitle: "谢谢——我们已收到您的订单",
      successBody: "订单 {code} 已收到。发货前我们会致电 {phone} 确认。",
      bankInstructions: "请将 {total} 转账至：",
      transferNote: "转账备注：{code}",
      backToShop: "返回商店",
      errorInvalid: "请检查姓名、电话号码和地址。",
      errorOutOfStock: "{product} 库存不足，请调整购物车中的数量。",
      errorUnavailable: "{product} 已停售，请从购物车中移除。",
      errorPriceChanged: "价格或运费刚刚有变动，请查看更新后的金额并重新提交订单。",
      errorClosed: `在线下单暂停中——请发邮件至 ${CONTACT_EMAIL} 下单。`,
      errorGeneric: `出现错误，订单未提交。请重试或发邮件至 ${CONTACT_EMAIL}。`,
    },
    contactWidget: {
      toggleLabel: "联系我们",
      closeLabel: "关闭",
      zaloLabel: "通过 Zalo 联系",
      whatsappLabel: "通过 WhatsApp 联系",
      instagramLabel: "通过 Instagram 私信",
      wechatLabel: "添加微信",
      wechatModalTitle: "扫码添加微信",
      wechatModalBody: "打开微信,点击扫一扫,对准下方二维码。",
    },
    brewingGuides: {
      heroHeading: "用你喜欢的方式冲煮 Maison 咖啡",
      heroSubhead:
        "无论你习惯哪种冲煮方式,这些都是我们推荐的方法,帮你充分展现每一批 Maison Specialty 的风味。",
      sectionHeading: "冲煮指南",
      equipmentLabel: "所需器具",
      specLabels: {
        bean: "咖啡粉量",
        grind: "研磨度",
        water: "水量",
        temp: "水温",
        time: "冲煮时间",
      },
      stepLabel: "步骤",
      otherMethodsHeading: "其他冲煮方式",
      backToGuides: "查看全部冲煮指南",
    },
    faq: [
      {
        question: "Maison Coffee 的咖啡产自哪里?",
        answer:
          "产自越南山罗省梅山——越南阿拉比卡咖啡种植面积最大的高地产区,海拔800米以上,由我们的泰族、苗族和京族农户伙伴种植。",
      },
      {
        question: "咖啡是如何加工的?",
        answer:
          "采用蜜处理法:保留果胶层,在高地阳光下的晒架上晾晒,随后在我们位于产地的烘焙工坊以中浅烘焙完成。",
      },
      {
        question: "是否为咖啡馆或出口合作伙伴供货?",
        answer:
          "是的。我们可批量供应高地阿拉比卡生豆与熟豆,提供完整的产地、产区、海拔与加工方式溯源,并提供寄往全球的样品套装。",
      },
    ],
  },
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function localeHref(locale: Locale, path: string): string {
  return `${localePrefixes[locale]}${path}`;
}

export function homeHref(locale: Locale): string {
  return localePrefixes[locale] || "/";
}
