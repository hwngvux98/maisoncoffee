/**
 * Grind levels a whole bean product can be ordered in. The bag is the same
 * stock item whatever the grind: it is ground when the order is packed, so a
 * grind is recorded on the order line (OrderLine.option) and never on stock.
 */
export type Grind = "whole" | "filter" | "cold-brew" | "espresso";

export const GRINDS: readonly Grind[] = ["whole", "filter", "cold-brew", "espresso"];

export function isGrind(v: unknown): v is Grind {
  return typeof v === "string" && (GRINDS as readonly string[]).includes(v);
}

/** What the shop shows, per language. */
export const GRIND_LABELS: Record<"en" | "vi" | "zh", Record<Grind, string>> = {
  en: { whole: "Whole bean", filter: "Filter", "cold-brew": "Cold brew", espresso: "Espresso" },
  vi: { whole: "Nguyên hạt", filter: "Filter", "cold-brew": "Cold brew", espresso: "Espresso" },
  zh: { whole: "咖啡豆（不研磨）", filter: "手冲研磨", "cold-brew": "冷萃研磨", espresso: "意式研磨" },
};

/** What staff see on the order (ERP, Vietnamese). */
export const GRIND_ERP_LABELS: Record<Grind, string> = {
  whole: "Nguyên hạt (không xay)",
  filter: "Xay Filter",
  "cold-brew": "Xay Cold brew",
  espresso: "Xay Espresso",
};

/** The grind used when a buyer did not pick one: whole beans if offered, else the first offered. */
export function defaultGrind(offered: readonly Grind[]): Grind | undefined {
  if (offered.length === 0) return undefined;
  return offered.includes("whole") ? "whole" : offered[0];
}
