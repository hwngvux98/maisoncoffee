import "server-only";
import { unstable_cache } from "next/cache";
import { dbConfigured, readState } from "@/lib/erp/db";
import { availableQty, storeSettings } from "@/lib/erp/ops";
import { vnToday } from "@/lib/erp/format";
import type { ErpData } from "@/lib/erp/types";
import { toProduct, publishedProducts } from "@/lib/erp/web";
import { optionCards, products as staticProducts, type OptionCard, type Product } from "@/lib/products";
import { resolveSiteImages, type SiteImages } from "@/lib/site-images";

/** Cache tag for everything the website reads from the ERP. Revalidated after every ERP change. */
export const CATALOG_TAG = "erp-catalog";

export interface CatalogEntry {
  price: number;
  /** "Đang kinh doanh" in the ERP. Inactive products are hidden from listings. */
  active: boolean;
  /** Units that can still be ordered online (sellable stock — QC-passed, unexpired lots — minus unconfirmed orders). */
  available: number;
}

export type { OptionCard as ProductCard } from "@/lib/products";

/** What the website shows from the ERP — plain JSON so it can be passed to client components. */
export interface StoreCatalog {
  /** By size key (Item.productSlug). */
  entries: Record<string, CatalogEntry>;
  /** Every size of every website product by key, hidden ones included (a cart may still hold them). */
  cards: Record<string, OptionCard>;
  online: boolean;
  allowBackorder: boolean;
  shippingFee: number;
  freeShippingFrom: number;
  bankTransferInfo: string;
}

export function catalogFromData(data: ErpData): StoreCatalog {
  const settings = storeSettings(data);
  const entries: Record<string, CatalogEntry> = {};
  const today = vnToday();
  for (const item of data.items) {
    if (item.kind !== "finished" || !item.productSlug) continue;
    entries[item.productSlug] = { price: item.price, active: item.active, available: availableQty(data, item.id, today) };
  }
  const cards = optionCards((data.webProducts ?? []).map((w) => ({ ...toProduct(w), published: w.published })));
  return {
    entries,
    cards,
    online: settings.acceptOnlineOrders,
    allowBackorder: settings.allowBackorder,
    shippingFee: settings.shippingFee,
    freeShippingFrom: settings.freeShippingFrom,
    bankTransferInfo: settings.bankTransferInfo,
  };
}

const cachedCatalog = unstable_cache(
  async () => catalogFromData((await readState()).data),
  ["erp-store-catalog-v2"],
  { tags: [CATALOG_TAG], revalidate: 300 }
);

/**
 * The live catalog from the shared ERP database, or null when the website
 * runs without one (no DATABASE_URL, or the database is unreachable): the
 * storefront then falls back to the static catalog in lib/products.ts and
 * online checkout is disabled.
 */
export async function getStoreCatalog(): Promise<StoreCatalog | null> {
  if (!dbConfigured()) return null;
  try {
    return await cachedCatalog();
  } catch (e) {
    console.error("[storefront] could not read the ERP catalog", e);
    return null;
  }
}

/** Uncached read for checkout, where the buyer must see exactly what they will be charged. */
export async function getFreshStoreCatalog(): Promise<StoreCatalog | null> {
  if (!dbConfigured()) return null;
  try {
    return catalogFromData((await readState()).data);
  } catch (e) {
    console.error("[storefront] could not read the ERP catalog", e);
    return null;
  }
}

/** Published website products in shop order, from the ERP dataset. */
export function productsFromData(data: ErpData): Product[] {
  return publishedProducts(data).map(toProduct);
}

const cachedProducts = unstable_cache(
  async () => productsFromData((await readState()).data),
  ["erp-web-products-v2"],
  { tags: [CATALOG_TAG], revalidate: 300 }
);

/**
 * The products on the website: those edited in Admin → Website, or the static
 * catalog (lib/products.ts) when the site runs without the ERP database.
 */
export async function getWebProducts(): Promise<Product[]> {
  if (!dbConfigured()) return staticProducts;
  try {
    return await cachedProducts();
  } catch (e) {
    console.error("[storefront] could not read the website products", e);
    return staticProducts;
  }
}

const cachedSiteImages = unstable_cache(
  async () => (await readState()).data.siteImages ?? {},
  ["erp-site-images-v1"],
  { tags: [CATALOG_TAG], revalidate: 300 }
);

/**
 * Images of the website's pages: those changed in Admin → Website → Ảnh các
 * trang, the ones the site shipped with elsewhere (and without the database).
 */
export async function getSiteImages(): Promise<SiteImages> {
  if (!dbConfigured()) return resolveSiteImages(undefined);
  try {
    return resolveSiteImages(await cachedSiteImages());
  } catch (e) {
    console.error("[storefront] could not read the site images", e);
    return resolveSiteImages(undefined);
  }
}
