import "server-only";
import type { Product, ProductOption } from "@/lib/products";
import { getStoreCatalog, getWebProducts, type StoreCatalog } from "./catalog";

export interface StoreOption extends ProductOption {
  /** False when out of stock (and backorders are off) or not linked to an ERP item. */
  purchasable: boolean;
}

/** A catalog product with live prices and availability from the ERP. */
export interface StoreProduct extends Product {
  /** Sizes on sale (those whose ERP item is no longer on sale are left out). */
  options: StoreOption[];
  /** At least one size can be ordered. */
  purchasable: boolean;
  /** Hidden from listings: no size is on sale in the ERP any more. */
  hidden: boolean;
}

export function applyCatalog(product: Product, catalog: StoreCatalog | null): StoreProduct {
  if (!catalog)
    return { ...product, options: product.options.map((o) => ({ ...o, purchasable: true })), purchasable: true, hidden: false };
  const options: StoreOption[] = [];
  for (const o of product.options) {
    const entry = catalog.entries[o.key];
    // With the ERP, only sizes linked to an active stock item can be ordered.
    if (!entry) options.push({ ...o, purchasable: false });
    else if (entry.active)
      options.push({ ...o, priceVnd: entry.price, purchasable: catalog.allowBackorder || entry.available > 0 });
  }
  if (options.length === 0) return { ...product, options: [], purchasable: false, hidden: true };
  return {
    ...product,
    options,
    priceVnd: Math.min(...options.map((o) => o.priceVnd)),
    purchasable: options.some((o) => o.purchasable),
    hidden: false,
  };
}

export async function getStoreProducts(): Promise<StoreProduct[]> {
  const [catalog, products] = await Promise.all([getStoreCatalog(), getWebProducts()]);
  return products.map((p) => applyCatalog(p, catalog)).filter((p) => !p.hidden);
}

export async function getStoreProduct(slug: string): Promise<StoreProduct | undefined> {
  const [catalog, products] = await Promise.all([getStoreCatalog(), getWebProducts()]);
  const product = products.find((p) => p.slug === slug);
  if (!product) return undefined;
  return applyCatalog(product, catalog);
}

/**
 * The product page a size key belongs to, for old links: each size used to be
 * a page of its own (/shop/whole-bean-250g is now /shop/whole-bean?size=whole-bean-250g).
 */
export async function getPageForOption(key: string): Promise<string | undefined> {
  const products = await getWebProducts();
  return products.find((p) => p.slug !== key && p.options.some((o) => o.key === key))?.slug;
}
