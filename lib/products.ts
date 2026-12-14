export type ProductForm = "whole-bean" | "drip";

export interface ProductSpec {
  farm: string;
  region: string;
  altitude: string;
  process: string;
  roast: string;
}

export interface BrewGuide {
  title: string;
  body: string;
}

export interface ProductImage {
  src: string;
  alt: string;
}

export interface Product {
  slug: string;
  name: string;
  variant: string;
  priceVnd: number;
  badge?: string;
  form: ProductForm;
  image: string;
  imageAlt: string;
  images: readonly ProductImage[];
  flavorNotes: readonly [string, string, string];
  spec: ProductSpec;
  brewGuides: readonly BrewGuide[];
}

const sharedSpec: ProductSpec = {
  farm: "Thái, H'Mông & Kinh farmer partners",
  region: "Mai Sơn, Sơn La, Vietnam",
  altitude: "800m+",
  process: "Honey processed",
  roast: "Medium-light",
};

const flavorNotes = ["Caramel", "Dark chocolate", "Black tea"] as const;

const wholeBeanBrewGuides: readonly BrewGuide[] = [
  {
    title: "Espresso",
    body: "Grind fine. 18g coffee in, 36g out in 25–30 seconds at 9 bars. Grind finer if it runs fast, coarser if it stalls.",
  },
  {
    title: "Pour-over",
    body: "Grind medium-fine. 15g coffee to 250ml water at 92–94°C. Bloom 30 seconds, then pour in slow circles over 3 minutes.",
  },
  {
    title: "French press",
    body: "Grind coarse. 18g coffee to 300ml water at 96°C. Steep 4 minutes, break the crust, then plunge slowly.",
  },
  {
    title: "Moka pot",
    body: "Grind fine, level the basket without tamping. Brew on low-medium heat and pull off as soon as it sputters.",
  },
  {
    title: "Storage",
    body: "Keep the bag sealed and out of direct light. Best within 4 weeks of the roast date printed on the label.",
  },
];

const dripBrewGuides: readonly BrewGuide[] = [
  {
    title: "How to brew",
    body: "Tear along the notch, unfold the paper wings and hook them over your cup. Pour a small amount of hot water to bloom, wait 20 seconds, then pour the rest in two or three passes.",
  },
  {
    title: "Water",
    body: "Use about 160ml of water just off the boil (92–94°C) per drip bag for a balanced cup, or less for something stronger.",
  },
  {
    title: "On the go",
    body: "Each sachet is pre-ground and sealed fresh, so it travels well — no grinder or scale needed.",
  },
];

const premiumSpec: ProductSpec = {
  farm: "Bích Thảo farm",
  region: "Mai Sơn, Sơn La, Vietnam",
  altitude: "800–1,100m",
  process: "Washed",
  roast: "Medium-dark",
};

const premiumFlavorNotes = [
  "Roasted nut",
  "Dark chocolate",
  "Black tea",
] as const;

const premiumBrewGuides: readonly BrewGuide[] = [
  {
    title: "Espresso",
    body: "Grind fine. 18g coffee in, 36g out in 25–30 seconds with water at 92–93°C. Grind finer if it runs fast, coarser if it stalls.",
  },
  {
    title: "Latte & cappuccino",
    body: "Pull a double shot (36g) and add 150–180ml of milk steamed to 60–65°C. The body and chocolate notes stay clear through the milk.",
  },
  {
    title: "Phin with condensed milk",
    body: "Grind medium-fine. 20–25g coffee, bloom with a splash of 92–95°C water for 30 seconds, then add 60–80ml. Stir in condensed milk to taste.",
  },
  {
    title: "Cold brew with milk",
    body: "Grind coarse. 1 part coffee to 8 parts cold water, steep in the fridge for 14–16 hours, then strain. Serve over ice with fresh milk.",
  },
  {
    title: "Storage",
    body: "Keep the bag sealed, cool and out of direct light. Best within 4–6 weeks of the roast date printed on the label.",
  },
];

/** Gallery shared by every Maison Specialty whole bean size. */
function specialtyWholeBeanImages(size: string): readonly ProductImage[] {
  return [
    {
      src: "/assets/products/specialty-bag-front.webp",
      alt: `${size} bag of Maison Specialty honey-processed Arabica from Sơn La, Vietnam, front view`,
    },
    {
      src: "/assets/whole-bean-on-honey.jpg",
      alt: "Bag of Maison Specialty coffee standing among honey-processed coffee cherries drying at the farm in Sơn La, Vietnam",
    },
    {
      src: "/assets/products/specialty-bag-angle.webp",
      alt: "Maison Specialty whole bean bag from an angle, showing the label with farm, altitude and flavor notes",
    },
    {
      src: "/assets/pour-over-maison.jpg",
      alt: "Pour-over brewing of Maison Specialty coffee beside the whole bean bag",
    },
    {
      src: "/assets/roasted-bean.jpg",
      alt: "Roasted Maison Specialty coffee beans in a cupping bowl",
    },
  ];
}

/** Gallery shared by every Maison Premium Washed size. */
function premiumImages(size: string): readonly ProductImage[] {
  return [
    {
      src: "/assets/products/premium-bag-front.webp",
      alt: `${size} bag of Maison Premium washed Arabica from Sơn La, Vietnam, front view`,
    },
    {
      src: "/assets/products/premium-bag-angle.webp",
      alt: "Maison Premium whole bean bag from an angle, showing the label with farm, altitude and flavor notes",
    },
    {
      src: "/assets/products/premium-flavor-profile.webp",
      alt: "Maison Premium flavor profile: roasted nut, dark chocolate and black tea, with full body and low acidity",
    },
    {
      src: "/assets/products/premium-brew-milk.webp",
      alt: "Brewing suggestions for Maison Premium: espresso, latte and cappuccino, phin with milk and cold brew with milk",
    },
  ];
}

export const products: Product[] = [
  {
    slug: "whole-bean-250g",
    name: "Maison Specialty",
    variant: "Whole Bean · 250g",
    priceVnd: 200000,
    badge: "Bestseller",
    form: "whole-bean",
    image: "/assets/products/specialty-bag-front.webp",
    imageAlt:
      "250g bag of Maison Specialty whole bean coffee from Sơn La, Vietnam",
    images: specialtyWholeBeanImages("250g"),
    flavorNotes,
    spec: sharedSpec,
    brewGuides: wholeBeanBrewGuides,
  },
  {
    slug: "drip-bags-10",
    name: "Maison Specialty",
    variant: "Drip · 10 bags × 8g",
    priceVnd: 125000,
    form: "drip",
    image: "/assets/drip-bag-box-english.webp",
    imageAlt:
      "Box of 10 Maison Specialty drip coffee bags from Sơn La, Vietnam",
    images: [
      {
        src: "/assets/drip-bag-box-english.webp",
        alt: "Box of 10 Maison Specialty drip coffee bags from Sơn La, Vietnam",
      },
      {
        src: "/assets/drip-bag-on-honey.jpg",
        alt: "Maison Specialty drip coffee bag and box standing on honey-processed cherries drying in the highland sun",
      },
      {
        src: "/assets/drip_real_image.jpg",
        alt: "Maison Specialty drip coffee bag brewing into a cup",
      },
    ],
    flavorNotes,
    spec: sharedSpec,
    brewGuides: dripBrewGuides,
  },
  {
    slug: "premium-washed-250g",
    name: "Maison Premium",
    variant: "Washed · Whole Bean · 250g",
    priceVnd: 150000,
    badge: "Mới",
    form: "whole-bean",
    image: "/assets/products/premium-bag-front.webp",
    imageAlt:
      "250g bag of Maison Premium washed Arabica whole bean coffee from Sơn La, Vietnam",
    images: premiumImages("250g"),
    flavorNotes: premiumFlavorNotes,
    spec: premiumSpec,
    brewGuides: premiumBrewGuides,
  },
  {
    slug: "whole-bean-500g",
    name: "Maison Specialty",
    variant: "Whole Bean · 500g",
    priceVnd: 370000,
    form: "whole-bean",
    image: "/assets/products/specialty-bag-front.webp",
    imageAlt:
      "500g bag of Maison Specialty whole bean coffee from Sơn La, Vietnam",
    images: specialtyWholeBeanImages("500g"),
    flavorNotes,
    spec: sharedSpec,
    brewGuides: wholeBeanBrewGuides,
  },
  {
    slug: "drip-bags-5",
    name: "Maison Specialty",
    variant: "Drip · 5 bags × 8g",
    priceVnd: 62000,
    badge: "Dùng thử",
    form: "drip",
    image: "/assets/drip-bag-box-english.webp",
    imageAlt: "Box of 5 Maison Specialty drip coffee bags from Sơn La, Vietnam",
    images: [
      {
        src: "/assets/drip-bag-box-english.webp",
        alt: "Box of 5 Maison Specialty drip coffee bags from Sơn La, Vietnam",
      },
      {
        src: "/assets/drip-bag-on-honey.jpg",
        alt: "Maison Specialty drip coffee bag and box standing on honey-processed cherries drying in the highland sun",
      },
      {
        src: "/assets/drip_real_image.jpg",
        alt: "Maison Specialty drip coffee bag brewing into a cup",
      },
    ],
    flavorNotes,
    spec: sharedSpec,
    brewGuides: dripBrewGuides,
  },
  {
    slug: "premium-washed-500g",
    name: "Maison Premium",
    variant: "Washed · Whole Bean · 500g",
    priceVnd: 290000,
    form: "whole-bean",
    image: "/assets/products/premium-bag-front.webp",
    imageAlt:
      "500g bag of Maison Premium washed Arabica whole bean coffee from Sơn La, Vietnam",
    images: premiumImages("500g"),
    flavorNotes: premiumFlavorNotes,
    spec: premiumSpec,
    brewGuides: premiumBrewGuides,
  },
  {
    slug: "whole-bean-1kg",
    name: "Maison Specialty",
    variant: "Whole Bean · 1 kg",
    priceVnd: 720000,
    badge: "Tiết kiệm nhất",
    form: "whole-bean",
    image: "/assets/products/specialty-bag-front.webp",
    imageAlt:
      "1kg bag of Maison Specialty whole bean coffee from Sơn La, Vietnam",
    images: specialtyWholeBeanImages("1kg"),
    flavorNotes,
    spec: sharedSpec,
    brewGuides: wholeBeanBrewGuides,
  },
  {
    slug: "premium-washed-1kg",
    name: "Maison Premium",
    variant: "Washed · Whole Bean · 1 kg",
    priceVnd: 570000,
    form: "whole-bean",
    image: "/assets/products/premium-bag-front.webp",
    imageAlt:
      "1kg bag of Maison Premium washed Arabica whole bean coffee from Sơn La, Vietnam",
    images: premiumImages("1kg"),
    flavorNotes: premiumFlavorNotes,
    spec: premiumSpec,
    brewGuides: premiumBrewGuides,
  },
];

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getOtherProducts(slug: string, limit = 3): Product[] {
  return products.filter((p) => p.slug !== slug).slice(0, limit);
}
