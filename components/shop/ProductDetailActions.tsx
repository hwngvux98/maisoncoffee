"use client";

import { useEffect, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { useCartStore } from "@/lib/cart-store";
import { QuantityStepper } from "@/components/QuantityStepper";
import { formatVnd } from "@/lib/format";
import { defaultGrind, GRIND_LABELS, type Grind } from "@/lib/grinds";
import type { Locale } from "@/lib/i18n";

export interface PurchaseOption {
  key: string;
  label: string;
  priceVnd: number;
  purchasable: boolean;
}

/**
 * Price, size and grind pickers, quantity and "Add to cart" on a product page.
 * A link to a size (/shop/whole-bean?size=whole-bean-500g, which old per-size
 * URLs redirect to) opens with that size selected.
 */
export function ProductDetailActions({
  options,
  grinds,
  locale,
  labels,
}: {
  options: PurchaseOption[];
  grinds: readonly Grind[];
  locale: Locale;
  labels: {
    vatNote: string;
    quantity: string;
    addToCart: string;
    soldOut: string;
    size: string;
    grind: string;
  };
}) {
  const first = options.find((o) => o.purchasable) ?? options[0];
  const [selected, setSelected] = useState(first?.key);
  const [grind, setGrind] = useState<Grind | undefined>(defaultGrind(grinds));
  const [quantity, setQuantity] = useState(1);
  const addItem = useCartStore((state) => state.addItem);

  // The page is static, so the size in the URL is read after it loads.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("size");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the URL
    if (wanted && options.some((o) => o.key === wanted)) setSelected(wanted);
  }, [options]);

  const option = options.find((o) => o.key === selected) ?? first;
  const pill = (active: boolean, disabled = false) =>
    `inline-flex h-11 min-w-16 items-center justify-center rounded-pill border px-5 text-body-sm font-medium transition-colors duration-150 ease-brand ${
      active
        ? "border-green-700 bg-green-700 text-cream-050"
        : "border-line-strong bg-white text-ink-900 hover:border-green-700"
    } ${disabled ? "opacity-50 line-through decoration-ink-500" : ""}`;

  return (
    <div>
      <div className="mt-6">
        <p className="text-heading-md font-medium text-ink-900" aria-live="polite">
          {option ? formatVnd(option.priceVnd) : ""}
        </p>
        <p className="text-body-sm text-ink-500">{labels.vatNote}</p>
      </div>

      {options.length > 1 && (
        <fieldset className="mt-6">
          <legend className="eyebrow mb-3 text-ink-500">{labels.size}</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={o.key === option?.key}
                onClick={() => setSelected(o.key)}
                className={pill(o.key === option?.key, !o.purchasable)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {grinds.length > 0 && (
        <fieldset className="mt-6">
          <legend className="eyebrow mb-3 text-ink-500">{labels.grind}</legend>
          <div className="flex flex-wrap gap-2">
            {grinds.map((g) => (
              <button key={g} type="button" aria-pressed={g === grind} onClick={() => setGrind(g)} className={pill(g === grind)}>
                {GRIND_LABELS[locale][g]}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-8">
        {!option?.purchasable ? (
          <p className="inline-flex h-12 items-center rounded-pill bg-cream-200 px-8 text-body-md font-medium text-ink-500">
            {labels.soldOut}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <QuantityStepper quantity={quantity} onChange={setQuantity} label={labels.quantity} />
            <button
              type="button"
              onClick={() => addItem(option.key, quantity, grind)}
              className="inline-flex h-12 min-w-48 items-center justify-center gap-2 rounded-pill bg-gold-500 px-8 text-body-md font-medium text-ink-900 shadow-sm transition-all duration-150 ease-brand hover:-translate-y-0.5 hover:bg-gold-600"
            >
              <ShoppingBag size={18} strokeWidth={1.5} aria-hidden="true" />
              {labels.addToCart}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
