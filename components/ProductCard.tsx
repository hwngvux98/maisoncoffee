import Image from "next/image";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import type { Product } from "@/lib/products";
import type { Locale } from "@/lib/i18n";
import { formatVnd } from "@/lib/format";
import { localeHref } from "@/lib/i18n";
import { AddToCartButton } from "@/components/AddToCartButton";

export function ProductCard({
  product,
  locale,
  addToCartLabel,
  vatNote,
  soldOutLabel,
  fromPriceLabel,
  chooseOptionsLabel,
}: {
  product: Product & { purchasable?: boolean; options: readonly (Product["options"][number] & { purchasable?: boolean })[] };
  locale: Locale;
  addToCartLabel: string;
  vatNote: string;
  soldOutLabel?: string;
  /** "From {price}". */
  fromPriceLabel: string;
  chooseOptionsLabel: string;
}) {
  const purchasable = product.purchasable ?? true;
  const href = localeHref(locale, `/shop/${product.slug}`);
  // A size or grind must be picked on the product page first.
  const needsChoice = product.options.length > 1 || product.grinds.length > 0;
  const sizes = product.options.map((o) => o.label).filter(Boolean);
  const price = formatVnd(product.priceVnd);
  return (
    <div className="flex flex-col overflow-hidden rounded-md bg-white shadow-md">
      <Link
        href={href}
        className="relative block aspect-square bg-cream-200"
      >
        {product.badge && (
          <span className="eyebrow absolute left-4 top-4 z-10 rounded-pill bg-gold-500 px-3 py-1 text-ink-900">
            {product.badge}
          </span>
        )}
        <Image
          src={product.image}
          alt={product.imageAlt}
          fill
          sizes="(min-width: 1024px) 280px, (min-width: 640px) 45vw, 90vw"
          className="object-contain p-8"
        />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-6">
        <p className="eyebrow text-ink-500">{[product.variant, ...sizes].join(" · ")}</p>
        <Link href={href}>
          <h3 className="font-display text-heading-md text-green-700">{product.name}</h3>
        </Link>
        <p className="text-body-sm text-ink-500">{product.flavorNotes.join(" · ")}</p>
        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            <p className="text-body-lg font-medium text-ink-900">
              {product.options.length > 1 ? fromPriceLabel.replace("{price}", price) : price}
            </p>
            <p className="text-body-sm text-ink-500">{vatNote}</p>
          </div>
          {purchasable && needsChoice ? (
            <Link
              href={href}
              aria-label={`${chooseOptionsLabel}: ${product.name}`}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-green-700 text-cream-050 shadow-sm transition-transform duration-150 ease-brand hover:-translate-y-0.5 hover:bg-green-800"
            >
              <SlidersHorizontal size={18} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          ) : purchasable ? (
            <AddToCartButton slug={product.options[0]?.key ?? product.slug} compact label={addToCartLabel} />
          ) : (
            <span className="rounded-pill bg-cream-200 px-3 py-1.5 text-body-sm font-medium text-ink-500">{soldOutLabel}</span>
          )}
        </div>
      </div>
    </div>
  );
}
