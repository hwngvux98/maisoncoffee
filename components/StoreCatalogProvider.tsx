"use client";

import { createContext, useContext, type ReactNode } from "react";
import { getProductBySlug } from "@/lib/products";
import type { ProductCard, StoreCatalog } from "@/lib/storefront/catalog";

const CatalogContext = createContext<StoreCatalog | null>(null);

/** Live prices/availability from the ERP, rendered by the server into every storefront page. */
export function StoreCatalogProvider({ catalog, children }: { catalog: StoreCatalog | null; children: ReactNode }) {
  return <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>;
}

export function useStoreCatalog(): StoreCatalog | null {
  return useContext(CatalogContext);
}

/** Name, variant and image of a product for cart lines: from Admin → Website when connected, otherwise the static catalog. */
export function useProductCard(): (slug: string) => ProductCard | undefined {
  const catalog = useStoreCatalog();
  return (slug) => {
    if (catalog) return catalog.cards[slug];
    const p = getProductBySlug(slug);
    return p && { name: p.name, variant: p.variant, image: p.image, imageAlt: p.imageAlt, priceVnd: p.priceVnd, published: true };
  };
}

/** Price of a product: the ERP's when connected, otherwise the static catalog's. */
export function useLivePrice(): (slug: string) => number {
  const catalog = useStoreCatalog();
  return (slug) => catalog?.entries[slug]?.price ?? (catalog ? catalog.cards[slug]?.priceVnd : getProductBySlug(slug)?.priceVnd) ?? 0;
}

/** Whether a product can be ordered right now (always true without the ERP). */
export function useCanBuy(): (slug: string, qty?: number) => boolean {
  const catalog = useStoreCatalog();
  return (slug, qty = 1) => {
    if (!catalog) return true;
    const e = catalog.entries[slug];
    // Orderable only when listed on the website and linked to an active ERP stock item.
    if (!e || !catalog.cards[slug]?.published) return false;
    return e.active && (catalog.allowBackorder || e.available >= qty);
  };
}
