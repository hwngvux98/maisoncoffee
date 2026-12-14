import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Grind } from "./grinds";
import { staticOptionCard } from "./products";

export interface CartLine {
  /** The size's key (one bag size of a product). */
  slug: string;
  quantity: number;
  /** Chosen grind, for products that offer one. */
  grind?: Grind;
}

/** A line is one size in one grind. */
export function lineId(line: Pick<CartLine, "slug" | "grind">): string {
  return line.grind ? `${line.slug}|${line.grind}` : line.slug;
}

interface CartState {
  items: CartLine[];
  isDrawerOpen: boolean;
  addItem: (slug: string, quantity?: number, grind?: Grind) => void;
  /** By lineId. */
  removeItem: (id: string) => void;
  /** By lineId. */
  setQuantity: (id: string, quantity: number) => void;
  clear: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isDrawerOpen: false,
      addItem: (slug, quantity = 1, grind) =>
        set((state) => {
          const id = lineId({ slug, grind });
          const existing = state.items.find((line) => lineId(line) === id);
          if (existing) {
            return {
              items: state.items.map((line) =>
                lineId(line) === id ? { ...line, quantity: line.quantity + quantity } : line
              ),
              isDrawerOpen: true,
            };
          }
          return { items: [...state.items, grind ? { slug, quantity, grind } : { slug, quantity }], isDrawerOpen: true };
        }),
      removeItem: (id) =>
        set((state) => ({ items: state.items.filter((line) => lineId(line) !== id) })),
      setQuantity: (id, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((line) => lineId(line) !== id)
              : state.items.map((line) => (lineId(line) === id ? { ...line, quantity } : line)),
        })),
      clear: () => set({ items: [] }),
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
    }),
    {
      name: "maison-coffee-cart",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({ items: state.items }),
    }
  )
);

export function cartSubtotal(
  items: CartLine[],
  priceOf: (slug: string) => number = (slug) => staticOptionCard(slug)?.priceVnd ?? 0
): number {
  return items.reduce((total, line) => total + priceOf(line.slug) * line.quantity, 0);
}

export function cartCount(items: CartLine[]): number {
  return items.reduce((total, line) => total + line.quantity, 0);
}

/** Units of a size across its lines (every grind comes out of the same stock). */
export function quantityOf(items: CartLine[], slug: string): number {
  return items.reduce((total, line) => total + (line.slug === slug ? line.quantity : 0), 0);
}
