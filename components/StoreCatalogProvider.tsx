"use client";

import { createContext, useContext, type ReactNode } from "react";
import { getProductBySlug } from "@/lib/products";
import type { StoreCatalog } from "@/lib/storefront/catalog";

const CatalogContext = createContext<StoreCatalog | null>(null);

/** Live prices/availability from the ERP, rendered by the server into every storefront page. */
export function StoreCatalogProvider({ catalog, children }: { catalog: StoreCatalog | null; children: ReactNode }) {
  return <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>;
}

export function useStoreCatalog(): StoreCatalog | null {
  return useContext(CatalogContext);
}

/** Price of a product: the ERP's when connected, otherwise the static catalog's. */
export function useLivePrice(): (slug: string) => number {
  const catalog = useStoreCatalog();
  return (slug) => catalog?.entries[slug]?.price ?? getProductBySlug(slug)?.priceVnd ?? 0;
}

/** Whether a product can be ordered right now (always true without the ERP). */
export function useCanBuy(): (slug: string, qty?: number) => boolean {
  const catalog = useStoreCatalog();
  return (slug, qty = 1) => {
    const e = catalog?.entries[slug];
    if (!catalog || !e) return true;
    return e.active && (catalog.allowBackorder || e.available >= qty);
  };
}
