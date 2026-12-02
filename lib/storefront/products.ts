import "server-only";
import { getProductBySlug, products, type Product } from "@/lib/products";
import { getStoreCatalog, type StoreCatalog } from "./catalog";

/** A catalog product with live price and availability from the ERP. */
export interface StoreProduct extends Product {
  /** False when the ERP marks it out of stock (and backorders are off) or not on sale. */
  purchasable: boolean;
  /** Hidden from listings: no longer on sale in the ERP. */
  hidden: boolean;
}

export function applyCatalog(product: Product, catalog: StoreCatalog | null): StoreProduct {
  const entry = catalog?.entries[product.slug];
  if (!catalog || !entry) return { ...product, purchasable: true, hidden: false };
  return {
    ...product,
    priceVnd: entry.price,
    hidden: !entry.active,
    purchasable: entry.active && (catalog.allowBackorder || entry.available > 0),
  };
}

export async function getStoreProducts(): Promise<StoreProduct[]> {
  const catalog = await getStoreCatalog();
  return products.map((p) => applyCatalog(p, catalog)).filter((p) => !p.hidden);
}

export async function getStoreProduct(slug: string): Promise<StoreProduct | undefined> {
  const product = getProductBySlug(slug);
  if (!product) return undefined;
  return applyCatalog(product, await getStoreCatalog());
}
