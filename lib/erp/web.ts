/**
 * Website products (Admin → Website): the content of /shop and its product
 * pages. Pure rules, shared by the browser and the server like ops.ts.
 */
import { GRINDS, isGrind, type Grind } from "@/lib/grinds";
import { products as staticProducts, type Product } from "@/lib/products";
import { LOCALES, slotById, type SiteImage } from "@/lib/site-images";
import { ErpError } from "./ops";
import type { ErpData, WebProduct, WebProductImage, WebProductOption } from "./types";

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Images must be ours: uploaded media or files shipped in /public/assets. */
export const IMAGE_SRC_RE = /^\/(?:media\/[a-f0-9]{16,64}\.webp|assets\/[A-Za-z0-9._\-/]+\.(?:webp|jpe?g|png|avif))$/;

export const LIMITS = {
  slug: 80,
  name: 80,
  variant: 80,
  badge: 24,
  text: 160,
  images: 12,
  alt: 240,
  flavorNotes: 5,
  brewGuides: 12,
  guideTitle: 60,
  guideBody: 1200,
  price: 100_000_000,
  options: 10,
  optionLabel: 40,
};

/** "Cà phê Đặc biệt 250g" → "ca-phe-dac-biet-250g". */
export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, LIMITS.slug);
}

/** A product's sizes; a record without any (written before sizes existed) is sold as itself. */
export function webOptions(w: Pick<WebProduct, "slug" | "priceVnd" | "options">): WebProductOption[] {
  return w.options?.length ? w.options : [{ key: w.slug, label: "", priceVnd: w.priceVnd }];
}

export function webGrinds(w: Pick<WebProduct, "grinds">): Grind[] {
  return (w.grinds ?? []).filter(isGrind);
}

/** Every option key on the website → its product and option. */
export function optionIndex(list: readonly WebProduct[]): Map<string, { product: WebProduct; option: WebProductOption }> {
  const out = new Map<string, { product: WebProduct; option: WebProductOption }>();
  for (const product of list) for (const option of webOptions(product)) out.set(option.key, { product, option });
  return out;
}

/** "Maison Specialty · Whole Bean · 250g", for ERP lists. */
export function optionTitle(product: Pick<WebProduct, "name" | "variant">, option: Pick<WebProductOption, "label">): string {
  return [product.name, product.variant, option.label].filter(Boolean).join(" · ");
}

/** The products that shipped with the site (lib/products.ts), as editable records. */
export function defaultWebProducts(): WebProduct[] {
  return staticProducts.map((p, i) => ({
    id: `web-${p.slug}`,
    slug: p.slug,
    name: p.name,
    variant: p.variant,
    priceVnd: p.priceVnd,
    badge: p.badge,
    form: p.form,
    images: p.images.map((im) => ({ src: im.src, alt: im.alt })),
    flavorNotes: [...p.flavorNotes],
    spec: { ...p.spec },
    brewGuides: p.brewGuides.map((g) => ({ ...g })),
    options: p.options.map((o) => ({ ...o })),
    grinds: [...p.grinds],
    published: true,
    sort: (i + 1) * 10,
  }));
}

/** The storefront shape (lib/products.ts) of a website product. */
export function toProduct(w: WebProduct): Product {
  const main = w.images[0];
  const options = webOptions(w).map((o) => ({ ...o }));
  return {
    slug: w.slug,
    name: w.name,
    variant: w.variant,
    priceVnd: Math.min(...options.map((o) => o.priceVnd)),
    badge: w.badge || undefined,
    form: w.form,
    image: main?.src ?? "/assets/logo-maison-green.png",
    imageAlt: main?.alt || `${w.name} — ${w.variant}`,
    images: w.images.length ? w.images : [{ src: "/assets/logo-maison-green.png", alt: w.name }],
    flavorNotes: w.flavorNotes,
    spec: w.spec,
    brewGuides: w.brewGuides,
    options,
    grinds: webGrinds(w),
  };
}

/** Published products in shop order. */
export function publishedProducts(data: Pick<ErpData, "webProducts">): WebProduct[] {
  return [...(data.webProducts ?? [])].filter((p) => p.published).sort(bySort);
}

export function bySort(a: WebProduct, b: WebProduct): number {
  return a.sort - b.sort || a.name.localeCompare(b.name, "vi") || a.slug.localeCompare(b.slug);
}

const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

function cleanImages(list: unknown): WebProductImage[] {
  if (!Array.isArray(list)) return [];
  const out: WebProductImage[] = [];
  for (const raw of list.slice(0, LIMITS.images)) {
    const im = raw as Partial<WebProductImage>;
    const src = String(im?.src ?? "").trim();
    if (!IMAGE_SRC_RE.test(src) || src.includes("..")) throw new ErpError(`Đường dẫn ảnh không hợp lệ: ${src || "(trống)"}`);
    out.push({ src, alt: clip(im.alt, LIMITS.alt) });
  }
  return out;
}

function cleanPrice(v: unknown): number {
  const price = Math.round(Number(v));
  if (!Number.isFinite(price) || price < 0 || price > LIMITS.price) throw new ErpError("Giá bán không hợp lệ.");
  return price;
}

function cleanOptions(input: WebProduct, slug: string): WebProductOption[] {
  const raw = Array.isArray(input.options) && input.options.length ? input.options : [{ key: slug, label: "", priceVnd: input.priceVnd }];
  if (raw.length > LIMITS.options) throw new ErpError(`Tối đa ${LIMITS.options} khối lượng / quy cách cho một sản phẩm.`);
  const out = raw.map((o) => {
    const label = clip(o?.label, LIMITS.optionLabel);
    const key = clip(o?.key, LIMITS.slug).toLowerCase() || (raw.length === 1 && !label ? slug : slugify(`${slug}-${label}`));
    if (!SLUG_RE.test(key)) throw new ErpError(`Mã quy cách "${key}" chỉ gồm chữ thường không dấu, số và dấu gạch ngang.`);
    return { key, label, priceVnd: cleanPrice(o?.priceVnd) };
  });
  if (out.length > 1) {
    if (out.some((o) => !o.label)) throw new ErpError("Nhập tên cho từng khối lượng / quy cách, ví dụ: 250g.");
    if (new Set(out.map((o) => o.label.toLowerCase())).size !== out.length) throw new ErpError("Hai khối lượng / quy cách trùng tên.");
  }
  if (new Set(out.map((o) => o.key)).size !== out.length) throw new ErpError("Hai khối lượng / quy cách trùng mã.");
  return out;
}

/** Validate and normalise what the editor sends. */
export function cleanWebProduct(input: WebProduct): WebProduct {
  const slug = clip(input.slug, LIMITS.slug).toLowerCase();
  if (!SLUG_RE.test(slug)) throw new ErpError("Đường dẫn (slug) chỉ gồm chữ thường không dấu, số và dấu gạch ngang, ví dụ: premium-washed-250g.");
  const name = clip(input.name, LIMITS.name);
  if (!name) throw new ErpError("Nhập tên sản phẩm.");
  const options = cleanOptions(input, slug);
  const form = input.form === "drip" ? "drip" : "whole-bean";
  const spec = input.spec ?? ({} as WebProduct["spec"]);
  return {
    id: String(input.id || "").trim() || `web-${slug}`,
    slug,
    name,
    variant: clip(input.variant, LIMITS.variant),
    priceVnd: options[0].priceVnd,
    options,
    grinds: GRINDS.filter((g) => Array.isArray(input.grinds) && input.grinds.includes(g)),
    badge: clip(input.badge, LIMITS.badge) || undefined,
    form,
    images: cleanImages(input.images),
    flavorNotes: (Array.isArray(input.flavorNotes) ? input.flavorNotes : [])
      .map((n) => clip(n, LIMITS.text))
      .filter(Boolean)
      .slice(0, LIMITS.flavorNotes),
    spec: {
      farm: clip(spec.farm, LIMITS.text),
      region: clip(spec.region, LIMITS.text),
      altitude: clip(spec.altitude, LIMITS.text),
      process: clip(spec.process, LIMITS.text),
      roast: clip(spec.roast, LIMITS.text),
    },
    brewGuides: (Array.isArray(input.brewGuides) ? input.brewGuides : [])
      .map((g) => ({ title: clip(g?.title, LIMITS.guideTitle), body: clip(g?.body, LIMITS.guideBody) }))
      .filter((g) => g.title || g.body)
      .slice(0, LIMITS.brewGuides),
    published: Boolean(input.published),
    sort: Number.isFinite(Number(input.sort)) ? Math.round(Number(input.sort)) : 0,
    updatedAt: input.updatedAt,
    updatedBy: input.updatedBy ? clip(input.updatedBy, 80) : undefined,
  };
}

/**
 * Create or update a website product. Changing the slug moves the ERP item
 * link (Item.productSlug) with it, so price and stock keep following the page.
 */
export function upsertWebProduct(data: ErpData, input: WebProduct): [ErpData, WebProduct] {
  const p = cleanWebProduct(input);
  const list = data.webProducts ?? [];
  const prev = list.find((x) => x.id === p.id);
  const others = list.filter((x) => x.id !== p.id);
  const otherKeys = new Set(others.flatMap((x) => webOptions(x).map((o) => o.key)));
  if (others.some((x) => x.slug === p.slug) || otherKeys.has(p.slug)) throw new ErpError(`Đường dẫn /shop/${p.slug} đã được dùng cho sản phẩm khác.`);
  for (const o of p.options ?? []) {
    if (otherKeys.has(o.key) || others.some((x) => x.slug === o.key))
      throw new ErpError(`Mã quy cách "${o.key}" đã được dùng cho sản phẩm khác.`);
  }
  const record: WebProduct = {
    ...p,
    sort: prev && !input.sort ? prev.sort : p.sort || (Math.max(0, ...list.map((x) => x.sort)) + 10),
  };
  const webProducts = prev ? list.map((x) => (x.id === p.id ? record : x)) : [...list, record];
  // ERP items follow their option: a renamed key moves the link, a removed option unlinks it.
  const remap = new Map<string, string | undefined>();
  if (prev) {
    const before = webOptions(prev).map((o) => o.key);
    const after = webOptions(record).map((o) => o.key);
    before.forEach((key, i) => {
      if (after.includes(key)) return;
      const moved = after[i];
      remap.set(key, moved && !before.includes(moved) ? moved : undefined);
    });
  }
  const items = remap.size
    ? data.items.map((i) => (i.productSlug && remap.has(i.productSlug) ? { ...i, productSlug: remap.get(i.productSlug) } : i))
    : data.items;
  return [{ ...data, webProducts, items }, record];
}

/** Remove a website product; ERP items linked to it are unlinked (they stay in stock records). */
export function deleteWebProduct(data: ErpData, id: string): [ErpData, WebProduct] {
  const p = (data.webProducts ?? []).find((x) => x.id === id);
  if (!p) throw new ErpError("Không tìm thấy sản phẩm.");
  const keys = new Set(webOptions(p).map((o) => o.key));
  return [
    {
      ...data,
      webProducts: data.webProducts.filter((x) => x.id !== id),
      items: data.items.map((i) => (i.productSlug && keys.has(i.productSlug) ? { ...i, productSlug: undefined } : i)),
    },
    p,
  ];
}

/** Put products in this order (ids not listed keep their place after the listed ones). */
export function reorderWebProducts(data: ErpData, ids: string[]): ErpData {
  const list = [...(data.webProducts ?? [])].sort(bySort);
  const pos = new Map(ids.map((id, i) => [String(id), i]));
  const ordered = [
    ...list.filter((p) => pos.has(p.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!),
    ...list.filter((p) => !pos.has(p.id)),
  ];
  const sortOf = new Map(ordered.map((p, i) => [p.id, (i + 1) * 10]));
  return {
    ...data,
    webProducts: data.webProducts.map((p) => (p.sort === sortOf.get(p.id) ? p : { ...p, sort: sortOf.get(p.id)! })),
  };
}

/**
 * Sizes that used to be separate products (one page per size), merged into one
 * product with a size choice. Used once, by the database migration that
 * introduced sizes; content edited since is kept (taken from the first size).
 */
const SIZE_GROUPS = [
  { id: "web-whole-bean", slug: "whole-bean", sizes: [["whole-bean-250g", "250g"], ["whole-bean-500g", "500g"], ["whole-bean-1kg", "1kg"]] },
  { id: "web-premium-washed", slug: "premium-washed", sizes: [["premium-washed-250g", "250g"], ["premium-washed-500g", "500g"], ["premium-washed-1kg", "1kg"]] },
] as const;

export function mergeSizeProducts(list: readonly WebProduct[]): { upsert: WebProduct[]; remove: string[] } {
  const upsert: WebProduct[] = [];
  const remove: string[] = [];
  const taken = new Set(list.flatMap((w) => [w.slug, ...webOptions(w).map((o) => o.key)]));
  for (const g of SIZE_GROUPS) {
    const members = g.sizes
      .map(([key, label]) => ({ label, w: list.find((w) => w.slug === key && !w.options?.length) }))
      .filter((m): m is { label: (typeof g.sizes)[number][1]; w: WebProduct } => Boolean(m.w));
    if (members.length < 2 || taken.has(g.slug) || list.some((w) => w.id === g.id)) continue;
    const base = members[0].w;
    const strip = (s: string) => s.replace(/\s*·?\s*(250\s?g|500\s?g|1\s?kg)\s*$/i, "").trim();
    upsert.push({
      ...base,
      id: g.id,
      slug: g.slug,
      variant: strip(base.variant),
      images: base.images.map((im) => ({ ...im, alt: strip(im.alt.replace(/^(250g|500g|1kg) bag of /i, "Bag of ")) || im.alt })),
      badge: members.map((m) => m.w.badge).find(Boolean),
      options: members.map((m) => ({ key: m.w.slug, label: m.label, priceVnd: m.w.priceVnd })),
      grinds: [...GRINDS],
      priceVnd: base.priceVnd,
      published: members.some((m) => m.w.published),
      sort: Math.min(...members.map((m) => m.w.sort)),
    });
    remove.push(...members.map((m) => m.w.id));
  }
  return { upsert, remove };
}

/**
 * Set the images of a page slot (Admin → Website → Ảnh các trang), or put
 * back the ones the site shipped with (images = null).
 */
export function setSiteImages(data: ErpData, slotId: string, images: SiteImage[] | null): ErpData {
  const slot = slotById(String(slotId));
  if (!slot) throw new ErpError("Không tìm thấy vị trí ảnh.");
  const rest = { ...(data.siteImages ?? {}) };
  delete rest[slot.id];
  if (images === null) return { ...data, siteImages: rest };
  if (!Array.isArray(images)) throw new ErpError("Danh sách ảnh không hợp lệ.");
  if (images.length < slot.min) throw new ErpError(`“${slot.title}” cần ít nhất ${slot.min} ảnh.`);
  if (images.length > slot.max) throw new ErpError(`“${slot.title}” có tối đa ${slot.max} ảnh.`);
  const clean = images.map((raw) => {
    const src = String(raw?.src ?? "").trim();
    if (!IMAGE_SRC_RE.test(src) || src.includes("..")) throw new ErpError(`Đường dẫn ảnh không hợp lệ: ${src || "(trống)"}`);
    const alt = {} as SiteImage["alt"];
    for (const l of LOCALES) alt[l] = clip(raw?.alt?.[l], LIMITS.alt);
    return { src, alt };
  });
  return { ...data, siteImages: { ...rest, [slot.id]: clean } };
}
