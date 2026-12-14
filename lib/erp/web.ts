/**
 * Website products (Admin → Website): the content of /shop and its product
 * pages. Pure rules, shared by the browser and the server like ops.ts.
 */
import { products as staticProducts, type Product } from "@/lib/products";
import { ErpError } from "./ops";
import type { ErpData, WebProduct, WebProductImage } from "./types";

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
};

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
    published: true,
    sort: (i + 1) * 10,
  }));
}

/** The storefront shape (lib/products.ts) of a website product. */
export function toProduct(w: WebProduct): Product {
  const main = w.images[0];
  return {
    slug: w.slug,
    name: w.name,
    variant: w.variant,
    priceVnd: w.priceVnd,
    badge: w.badge || undefined,
    form: w.form,
    image: main?.src ?? "/assets/logo-maison-green.png",
    imageAlt: main?.alt || `${w.name} — ${w.variant}`,
    images: w.images.length ? w.images : [{ src: "/assets/logo-maison-green.png", alt: w.name }],
    flavorNotes: w.flavorNotes,
    spec: w.spec,
    brewGuides: w.brewGuides,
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

/** Validate and normalise what the editor sends. */
export function cleanWebProduct(input: WebProduct): WebProduct {
  const slug = clip(input.slug, LIMITS.slug).toLowerCase();
  if (!SLUG_RE.test(slug)) throw new ErpError("Đường dẫn (slug) chỉ gồm chữ thường không dấu, số và dấu gạch ngang, ví dụ: premium-washed-250g.");
  const name = clip(input.name, LIMITS.name);
  if (!name) throw new ErpError("Nhập tên sản phẩm.");
  const price = Math.round(Number(input.priceVnd));
  if (!Number.isFinite(price) || price < 0 || price > LIMITS.price) throw new ErpError("Giá bán không hợp lệ.");
  const form = input.form === "drip" ? "drip" : "whole-bean";
  const spec = input.spec ?? ({} as WebProduct["spec"]);
  return {
    id: String(input.id || "").trim() || `web-${slug}`,
    slug,
    name,
    variant: clip(input.variant, LIMITS.variant),
    priceVnd: price,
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
  if (list.some((x) => x.slug === p.slug && x.id !== p.id)) throw new ErpError(`Đường dẫn /shop/${p.slug} đã được dùng cho sản phẩm khác.`);
  const record: WebProduct = {
    ...p,
    sort: prev && !input.sort ? prev.sort : p.sort || (Math.max(0, ...list.map((x) => x.sort)) + 10),
  };
  const webProducts = prev ? list.map((x) => (x.id === p.id ? record : x)) : [...list, record];
  let items = data.items;
  if (prev && prev.slug !== record.slug)
    items = items.map((i) => (i.productSlug === prev.slug ? { ...i, productSlug: record.slug } : i));
  return [{ ...data, webProducts, items }, record];
}

/** Remove a website product; ERP items linked to it are unlinked (they stay in stock records). */
export function deleteWebProduct(data: ErpData, id: string): [ErpData, WebProduct] {
  const p = (data.webProducts ?? []).find((x) => x.id === id);
  if (!p) throw new ErpError("Không tìm thấy sản phẩm.");
  return [
    {
      ...data,
      webProducts: data.webProducts.filter((x) => x.id !== id),
      items: data.items.map((i) => (i.productSlug === p.slug ? { ...i, productSlug: undefined } : i)),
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
