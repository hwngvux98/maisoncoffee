import type { Grind } from "./grinds";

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

/**
 * One way to buy a product: a size (250g, 500g, 1kg…) or, for a product sold in
 * one size only, the product itself (empty label). The key is what the cart,
 * checkout and ERP item link (Item.productSlug) use.
 */
export interface ProductOption {
  key: string;
  label: string;
  priceVnd: number;
}

export interface Product {
  /** URL: /shop/<slug>. */
  slug: string;
  name: string;
  variant: string;
  /** The lowest option price ("from …" when there are several). */
  priceVnd: number;
  badge?: string;
  form: ProductForm;
  image: string;
  imageAlt: string;
  images: readonly ProductImage[];
  flavorNotes: readonly string[];
  spec: ProductSpec;
  brewGuides: readonly BrewGuide[];
  /** At least one. */
  options: readonly ProductOption[];
  /** Grind levels the buyer picks from; empty when there is no choice. */
  grinds: readonly Grind[];
}

const ALL_GRINDS: readonly Grind[] = ["whole", "filter", "cold-brew", "espresso"];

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

/** Gallery of Maison Specialty whole bean (every size). */
const specialtyWholeBeanImages: readonly ProductImage[] = [
  {
    src: "/assets/products/specialty-bag-front.webp",
    alt: "Bag of Maison Specialty honey-processed Arabica from Sơn La, Vietnam, front view",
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

/** Gallery of Maison Premium Washed (every size). */
const premiumImages: readonly ProductImage[] = [
  {
    src: "/assets/products/premium-bag-front.webp",
    alt: "Bag of Maison Premium washed Arabica from Sơn La, Vietnam, front view",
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

const dripImages = (count: number): readonly ProductImage[] => [
  {
    src: "/assets/drip-bag-box-english.webp",
    alt: `Box of ${count} Maison Specialty drip coffee bags from Sơn La, Vietnam`,
  },
  {
    src: "/assets/drip-bag-on-honey.jpg",
    alt: "Maison Specialty drip coffee bag and box standing on honey-processed cherries drying in the highland sun",
  },
  {
    src: "/assets/drip_real_image.jpg",
    alt: "Maison Specialty drip coffee bag brewing into a cup",
  },
];

/** A product sold in one size only: its single option is the product itself. */
const single = (slug: string, priceVnd: number): readonly ProductOption[] => [{ key: slug, label: "", priceVnd }];

export const products: Product[] = [
  {
    slug: "whole-bean",
    name: "Maison Specialty",
    variant: "Whole Bean",
    priceVnd: 200000,
    badge: "Bestseller",
    form: "whole-bean",
    image: specialtyWholeBeanImages[0].src,
    imageAlt: specialtyWholeBeanImages[0].alt,
    images: specialtyWholeBeanImages,
    flavorNotes,
    spec: sharedSpec,
    brewGuides: wholeBeanBrewGuides,
    options: [
      { key: "whole-bean-250g", label: "250g", priceVnd: 200000 },
      { key: "whole-bean-500g", label: "500g", priceVnd: 370000 },
      { key: "whole-bean-1kg", label: "1kg", priceVnd: 720000 },
    ],
    grinds: ALL_GRINDS,
  },
  {
    slug: "drip-bags-10",
    name: "Maison Specialty",
    variant: "Drip · 10 bags × 8g",
    priceVnd: 125000,
    form: "drip",
    image: dripImages(10)[0].src,
    imageAlt: dripImages(10)[0].alt,
    images: dripImages(10),
    flavorNotes,
    spec: sharedSpec,
    brewGuides: dripBrewGuides,
    options: single("drip-bags-10", 125000),
    grinds: [],
  },
  {
    slug: "premium-washed",
    name: "Maison Premium",
    variant: "Washed · Whole Bean",
    priceVnd: 150000,
    badge: "Mới",
    form: "whole-bean",
    image: premiumImages[0].src,
    imageAlt: premiumImages[0].alt,
    images: premiumImages,
    flavorNotes: premiumFlavorNotes,
    spec: premiumSpec,
    brewGuides: premiumBrewGuides,
    options: [
      { key: "premium-washed-250g", label: "250g", priceVnd: 150000 },
      { key: "premium-washed-500g", label: "500g", priceVnd: 290000 },
      { key: "premium-washed-1kg", label: "1kg", priceVnd: 570000 },
    ],
    grinds: ALL_GRINDS,
  },
  {
    slug: "drip-bags-5",
    name: "Maison Specialty",
    variant: "Drip · 5 bags × 8g",
    priceVnd: 62000,
    badge: "Dùng thử",
    form: "drip",
    image: dripImages(5)[0].src,
    imageAlt: dripImages(5)[0].alt,
    images: dripImages(5),
    flavorNotes,
    spec: sharedSpec,
    brewGuides: dripBrewGuides,
    options: single("drip-bags-5", 62000),
    grinds: [],
  },
];

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

/** The product and option an option key (cart line, ERP link) belongs to. */
export function findOption(list: readonly Product[], key: string): { product: Product; option: ProductOption } | undefined {
  for (const product of list) {
    const option = product.options.find((o) => o.key === key);
    if (option) return { product, option };
  }
  return undefined;
}

/** "Whole Bean · 250g": the product's variant line plus the option label. */
export function optionVariant(product: Pick<Product, "variant">, option: Pick<ProductOption, "label">): string {
  return [product.variant, option.label].filter(Boolean).join(" · ");
}

/** What the cart and checkout show for a size (option key). */
export interface OptionCard {
  name: string;
  /** "Whole Bean · 250g". */
  variant: string;
  image: string;
  imageAlt: string;
  priceVnd: number;
  /** Listed on the website (Admin → Website). */
  published: boolean;
  /** The product page. */
  pageSlug: string;
  grinds: readonly Grind[];
}

export function optionCards(list: readonly (Product & { published?: boolean })[]): Record<string, OptionCard> {
  const out: Record<string, OptionCard> = {};
  for (const p of list)
    for (const o of p.options)
      out[o.key] = {
        name: p.name,
        variant: optionVariant(p, o),
        image: p.image,
        imageAlt: p.imageAlt,
        priceVnd: o.priceVnd,
        published: p.published ?? true,
        pageSlug: p.slug,
        grinds: p.grinds,
      };
  return out;
}

let staticCards: Record<string, OptionCard> | undefined;
/** Cards of the built-in catalog (the website without the ERP database). */
export function staticOptionCard(key: string): OptionCard | undefined {
  staticCards ??= optionCards(products);
  return staticCards[key];
}
