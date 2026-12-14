/**
 * Images on the website's pages (outside the shop's product photos), edited in
 * Admin → Website → Ảnh các trang. Each place an image appears is a slot with
 * the images it shipped with as defaults; the ERP stores only slots that were
 * changed (ErpData.siteImages). Pure: shared by the browser and the server.
 */
import { brewMethods } from "./brewing-guides";
import { getExportCopy } from "./export-copy";
import { getDictionary, type Locale } from "./i18n";

export const LOCALES: readonly Locale[] = ["vi", "en", "zh"];

export interface SiteImage {
  /** "/media/<id>.webp" (uploaded in the admin) or "/assets/…" (shipped with the site). */
  src: string;
  /** Description per language (screen readers, Google; shown as the caption where the slot says so). */
  alt: Record<Locale, string>;
}

export interface SiteImageSlot {
  id: string;
  /** Where it is, as staff know it. */
  page: string;
  title: string;
  hint?: string;
  /** Public path of the page, to open it from the admin. */
  path: string;
  min: number;
  max: number;
  /** The description is shown on the page, under or over the image. */
  caption?: boolean;
  /** Purely decorative (no description needed). */
  decorative?: boolean;
  defaults: SiteImage[];
}

const same = (text: string): Record<Locale, string> => ({ en: text, vi: text, zh: text });
const each = (pick: (l: Locale) => string): Record<Locale, string> => ({ en: pick("en"), vi: pick("vi"), zh: pick("zh") });
const dict = getDictionary;

const heroSrcs = [
  "/assets/coffee-hill.jpg",
  "/assets/Cherry_32_16.jpg",
  "/assets/cafe-nguyen-ban-minh-tien.jpg",
  "/assets/coffee-fruit.webp",
];

const eventSrcs = [
  "/assets/coffee-expo/maison-expo-1.jpg",
  "/assets/coffee-expo/maison-expo-5.jpg",
  "/assets/coffee-expo/maison-expo-8.jpg",
  "/assets/coffee-expo/maison-expo-2.jpeg",
  "/assets/coffee-expo/maison-expo-9.jpg",
  "/assets/coffee-expo/maison-expo-12.jpg",
  "/assets/coffee-expo/maison-expo-10.jpg",
  "/assets/coffee-expo/maison-ciie-shanghai.jpg",
  "/assets/coffee-expo/maison-cafe-show-hanoi-2026.jpg",
];

export const SITE_IMAGE_SLOTS: readonly SiteImageSlot[] = [
  {
    id: "home-hero",
    page: "Trang chủ",
    title: "Slideshow đầu trang",
    hint: "Ảnh ngang, tối thiểu 1920px chiều rộng. Chữ tiêu đề nằm đè lên ảnh.",
    path: "/",
    min: 1,
    max: 12,
    defaults: heroSrcs.map((src, i) => ({ src, alt: each((l) => dict(l).hero.slideAlts[i] ?? "") })),
  },
  {
    id: "home-story",
    page: "Trang chủ",
    title: "Câu chuyện (bộ ảnh)",
    path: "/#story",
    min: 1,
    max: 12,
    defaults: [
      ["/assets/whole-bean-on-honey.jpg", "Bag of Maison Specialty coffee standing among honey-processed coffee cherries drying at the farm in Sơn La, Vietnam"],
      ["/assets/drip-bag-on-honey.jpg", "Maison Specialty drip coffee bag and box standing on honey-processed cherries drying in the highland sun"],
      ["/assets/roaster-probat.webp", "Coffee beans tumbling in the roasting drum and cooling tray at Maison Coffee's roastery"],
      ["/assets/roaster.webp", "Coffee beans roasting and cooling in motion at Maison Coffee's roastery"],
      ["/assets/cafe-show-hanoi-2025.jpg", "Maison Coffee's booth at Cafe Show Hanoi, with shelves of Maison Specialty coffee and a staff member preparing a pour-over"],
    ].map(([src, alt]) => ({ src, alt: same(alt) })),
  },
  {
    id: "home-events",
    page: "Trang chủ",
    title: "Slideshow hội chợ & sự kiện",
    hint: "Mô tả ảnh hiện thành chú thích trên slideshow.",
    path: "/",
    min: 1,
    max: 20,
    caption: true,
    defaults: eventSrcs.map((src, i) => ({ src, alt: each((l) => dict(l).hero.slideAlts2[i] ?? "") })),
  },
  {
    id: "export-hero",
    page: "Xuất khẩu & Bán sỉ",
    title: "Ảnh nền đầu trang",
    path: "/export",
    min: 1,
    max: 1,
    decorative: true,
    defaults: [{ src: "/assets/coffee-hill.jpg", alt: same("") }],
  },
  ...([
    ["/assets/products/specialty-bag-front.webp", "Maison Specialty whole bean bag with its label showing farm, altitude and flavor notes"],
    ["/assets/roasted-bean.jpg", "Roasted Arabica beans from Maison Coffee's roastery in Sơn La"],
    ["/assets/drip-bag-box-english.webp", "Box of 10 Maison Specialty drip coffee bags"],
  ] as const).map(([src, alt], i) => ({
    id: `export-line-${i + 1}`,
    page: "Xuất khẩu & Bán sỉ",
    title: `Dòng sản phẩm ${i + 1}`,
    path: "/export",
    min: 1,
    max: 1,
    defaults: [{ src, alt: same(alt) }],
  })),
  {
    id: "export-roastery",
    page: "Xuất khẩu & Bán sỉ",
    title: "Xưởng rang",
    path: "/export",
    min: 1,
    max: 1,
    defaults: [{ src: "/assets/roaster-probat.webp", alt: same("PROBAT drum roaster and cooling tray at Maison Coffee's roastery in Mai Sơn, Sơn La") }],
  },
  {
    id: "export-shows",
    page: "Xuất khẩu & Bán sỉ",
    title: "Hội chợ",
    path: "/export",
    min: 1,
    max: 1,
    defaults: [{ src: "/assets/coffee-expo/maison-ciie-shanghai.jpg", alt: each((l) => getExportCopy(l).shows.imageAlt) }],
  },
  ...brewMethods.map((m) => ({
    id: `brew-${m.slug}`,
    page: "Hướng dẫn pha",
    title: m.name,
    path: `/brewing-guides/${m.slug}`,
    min: 1,
    max: 1,
    defaults: [{ src: m.image, alt: same(m.imageAlt) }],
  })),
  {
    id: "wechat-qr",
    page: "Mọi trang",
    title: "Mã QR WeChat (nút liên hệ)",
    path: "/",
    min: 1,
    max: 1,
    defaults: [{ src: "/assets/wechat-qr.jpg", alt: each((l) => dict(l).contactWidget.wechatModalTitle) }],
  },
];

export function slotById(id: string): SiteImageSlot | undefined {
  return SITE_IMAGE_SLOTS.find((s) => s.id === id);
}

/** Images of every slot: the ERP's where staff changed them, the defaults elsewhere. */
export type SiteImages = Record<string, SiteImage[]>;

export function resolveSiteImages(stored: Record<string, SiteImage[]> | undefined): SiteImages {
  const out: SiteImages = {};
  for (const s of SITE_IMAGE_SLOTS) out[s.id] = stored?.[s.id]?.length ? stored[s.id] : s.defaults;
  return out;
}

/** One language's view of a slot, ready for <Image>. */
export function slotImages(images: SiteImages, id: string, locale: Locale): { src: string; alt: string }[] {
  return (images[id] ?? slotById(id)?.defaults ?? []).map((im) => ({ src: im.src, alt: im.alt[locale] || im.alt.en || "" }));
}

export function slotImage(images: SiteImages, id: string, locale: Locale): { src: string; alt: string } {
  return slotImages(images, id, locale)[0] ?? { src: "/assets/logo-maison-green.png", alt: "" };
}
