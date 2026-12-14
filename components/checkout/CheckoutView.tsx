"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Container } from "@/components/Container";
import { StoreCatalogProvider, useCanBuy, useLivePrice, useProductCard, useStoreCatalog } from "@/components/StoreCatalogProvider";
import { useRouter } from "next/navigation";
import type { StoreCatalog } from "@/lib/storefront/catalog";
import { cartSubtotal, lineId, quantityOf, useCartStore } from "@/lib/cart-store";
import { defaultGrind, GRIND_LABELS } from "@/lib/grinds";
import { formatVnd } from "@/lib/format";
import { localeHref, type Dictionary, type Locale } from "@/lib/i18n";
import { placeOrder, type PlaceOrderResult } from "@/app/checkout-actions";

const inputClass =
  "h-12 w-full rounded-sm border border-line-strong bg-white px-4 text-body-md text-ink-900 outline-none transition-colors focus-visible:border-green-600";

function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");
}

const subscribeHydration = (cb: () => void) => useCartStore.persist.onFinishHydration(cb);

type Props = { locale: Locale; dict: Dictionary["checkout"]; cartDict: Dictionary["cart"] };

/** `catalog` is read fresh from the ERP for this request, so the buyer sees exactly what they'll pay. */
export function CheckoutView({ catalog, ...props }: Props & { catalog: StoreCatalog | null }) {
  return (
    <StoreCatalogProvider catalog={catalog}>
      <Checkout {...props} />
    </StoreCatalogProvider>
  );
}

function Checkout({ locale, dict, cartDict }: Props) {
  const router = useRouter();
  // The cart lives in localStorage: wait for it before deciding the cart is empty.
  const hydrated = useSyncExternalStore(subscribeHydration, () => useCartStore.persist.hasHydrated(), () => false);
  const items = useCartStore((s) => s.items);
  const clear = useCartStore((s) => s.clear);
  const catalog = useStoreCatalog();
  const priceOf = useLivePrice();
  const productCard = useProductCard();
  const canBuy = useCanBuy();

  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", note: "", website: "" });
  const [payment, setPayment] = useState<"cod" | "bank">("cod");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Extract<PlaceOrderResult, { ok: true }> | null>(null);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const productName = (slug?: string) => {
    const p = slug ? productCard(slug) : undefined;
    return p ? `${p.name} · ${p.variant}` : "";
  };

  if (done) {
    return (
      <section className="py-20 md:py-28">
        <Container className="max-w-2xl">
          <div className="rounded-md bg-cream-050 p-8 shadow-sm" role="status">
            <CheckCircle2 size={40} strokeWidth={1.5} className="text-green-600" aria-hidden="true" />
            <h1 className="mt-4 font-display text-display-md text-green-700">{dict.successTitle}</h1>
            <p className="mt-4 text-body-lg text-ink-700">{fill(dict.successBody, { code: done.code, phone: done.phone })}</p>
            <dl className="mt-6 space-y-1 border-t border-line pt-4 text-body-md">
              <div className="flex justify-between"><dt className="text-ink-500">{dict.subtotal}</dt><dd>{formatVnd(done.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-500">{dict.shipping}</dt><dd>{done.shipping ? formatVnd(done.shipping) : dict.shippingFree}</dd></div>
              <div className="flex justify-between font-medium text-ink-900"><dt>{dict.total}</dt><dd>{formatVnd(done.total)}</dd></div>
            </dl>
            {done.payment === "bank" && (
              <div className="mt-6 rounded-sm border border-gold-500/60 bg-white p-4 text-body-md">
                <p className="font-medium text-ink-900">{fill(dict.bankInstructions, { total: formatVnd(done.total) })}</p>
                {done.bankTransferInfo && <p className="mt-2 whitespace-pre-line text-ink-700">{done.bankTransferInfo}</p>}
                <p className="mt-2 font-medium text-green-700">{fill(dict.transferNote, { code: done.code })}</p>
              </div>
            )}
            <Link
              href={localeHref(locale, "/shop")}
              className="mt-8 inline-flex h-12 items-center justify-center rounded-pill bg-gold-500 px-8 text-body-md font-medium text-ink-900 hover:bg-gold-600"
            >
              {dict.backToShop}
            </Link>
          </div>
        </Container>
      </section>
    );
  }

  if (!hydrated) return <section className="py-32" aria-busy="true" />;

  if (items.length === 0 || !catalog?.online) {
    return (
      <section className="py-24 md:py-32">
        <Container className="flex flex-col items-center gap-6 text-center">
          <h1 className="font-display text-display-md text-ink-900">{dict.title}</h1>
          <p className="max-w-xl text-body-lg text-ink-500">{items.length === 0 ? cartDict.empty : cartDict.checkoutNotice}</p>
          <Link
            href={localeHref(locale, items.length === 0 ? "/shop" : "/cart")}
            className="inline-flex h-12 items-center justify-center rounded-pill bg-gold-500 px-8 text-body-md font-medium text-ink-900 hover:bg-gold-600"
          >
            {items.length === 0 ? cartDict.browse : dict.editCart}
          </Link>
        </Container>
      </section>
    );
  }

  const subtotal = cartSubtotal(items, priceOf);
  const shipping = catalog.freeShippingFrom > 0 && subtotal >= catalog.freeShippingFrom ? 0 : catalog.shippingFee;
  const blocked = items.some((l) => !canBuy(l.slug, quantityOf(items, l.slug)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await placeOrder({
        ...form,
        payment,
        lines: items.map((l) => {
          const grind = l.grind ?? defaultGrind(productCard(l.slug)?.grinds ?? []);
          return grind ? { slug: l.slug, qty: l.quantity, grind } : { slug: l.slug, qty: l.quantity };
        }),
        expectedTotal: subtotal + shipping,
      });
      if (result.ok) {
        clear();
        setDone(result);
        window.scrollTo({ top: 0 });
        return;
      }
      const messages = {
        invalid: dict.errorInvalid,
        out_of_stock: dict.errorOutOfStock,
        unavailable: dict.errorUnavailable,
        closed: dict.errorClosed,
        price_changed: dict.errorPriceChanged,
        generic: dict.errorGeneric,
      };
      // Show the buyer the current prices / stock before they try again.
      if (result.error !== "invalid") router.refresh();
      setError(fill(messages[result.error], { product: productName(result.slug) }));
    } catch {
      setError(dict.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-16 md:py-24">
      <Container>
        <h1 className="font-display text-display-md text-ink-900">{dict.title}</h1>
        <form onSubmit={submit} className="mt-10 grid gap-12 lg:grid-cols-[1fr_400px]">
          <div className="flex flex-col gap-8">
            <fieldset className="flex flex-col gap-4">
              <legend className="mb-2 font-display text-heading-md text-green-700">{dict.contactTitle}</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-body-sm text-ink-700">
                  {dict.name}
                  <input required maxLength={120} autoComplete="name" className={inputClass} value={form.name} onChange={set("name")} />
                </label>
                <label className="flex flex-col gap-1 text-body-sm text-ink-700">
                  {dict.phone}
                  <input required type="tel" minLength={8} maxLength={24} autoComplete="tel" inputMode="tel" className={inputClass} value={form.phone} onChange={set("phone")} />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-body-sm text-ink-700">
                {dict.email}
                <input type="email" maxLength={200} autoComplete="email" className={inputClass} value={form.email} onChange={set("email")} />
              </label>
              <label className="flex flex-col gap-1 text-body-sm text-ink-700">
                {dict.address}
                <input required minLength={5} maxLength={400} autoComplete="street-address" className={inputClass} value={form.address} onChange={set("address")} />
              </label>
              <label className="flex flex-col gap-1 text-body-sm text-ink-700">
                {dict.note}
                <textarea rows={3} maxLength={1000} placeholder={dict.notePlaceholder} className={`${inputClass} h-auto py-3`} value={form.note} onChange={set("note")} />
              </label>
              {/* Honeypot: invisible to people, bots fill it. */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={set("website")} />
            </fieldset>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 font-display text-heading-md text-green-700">{dict.paymentTitle}</legend>
              {(["cod", "bank"] as const).map((m) => (
                <label
                  key={m}
                  className={`flex cursor-pointer gap-3 rounded-sm border p-4 ${payment === m ? "border-green-600 bg-green-100/40" : "border-line-strong bg-white"}`}
                >
                  <input type="radio" name="payment" value={m} checked={payment === m} onChange={() => setPayment(m)} className="mt-1 h-4 w-4 accent-green-700" />
                  <span>
                    <span className="block text-body-md font-medium text-ink-900">{m === "cod" ? dict.cod : dict.bank}</span>
                    <span className="block text-body-sm text-ink-500">{m === "cod" ? dict.codHint : dict.bankHint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </div>

          <div className="h-fit rounded-md bg-cream-050 p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-heading-md text-green-700">{dict.summaryTitle}</h2>
              <Link href={localeHref(locale, "/cart")} className="text-body-sm text-ink-500 underline underline-offset-2 hover:text-green-700">
                {dict.editCart}
              </Link>
            </div>
            <ul className="mt-4 divide-y divide-line">
              {items.map((line) => {
                const product = productCard(line.slug);
                if (!product) return null;
                const grind = line.grind ?? defaultGrind(product.grinds);
                return (
                  <li key={lineId(line)} className="flex items-center gap-3 py-3">
                    <div className="relative h-14 w-14 shrink-0 rounded-sm bg-cream-200">
                      <Image src={product.image} alt="" fill sizes="56px" className="object-contain p-1.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body-sm font-medium text-ink-900">{product.name}</p>
                      <p className="text-body-sm text-ink-500">
                        {product.variant}
                        {grind ? ` · ${GRIND_LABELS[locale][grind]}` : ""} × {line.quantity}
                      </p>
                      {!canBuy(line.slug, quantityOf(items, line.slug)) && <p className="text-body-sm text-flag-red">{cartDict.soldOut}</p>}
                    </div>
                    <p className="text-body-sm font-medium tabular-nums">{formatVnd(priceOf(line.slug) * line.quantity)}</p>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-2 space-y-1 border-t border-line pt-4 text-body-md">
              <div className="flex justify-between"><dt className="text-ink-500">{dict.subtotal}</dt><dd className="tabular-nums">{formatVnd(subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-500">{dict.shipping}</dt><dd className="tabular-nums">{shipping ? formatVnd(shipping) : dict.shippingFree}</dd></div>
              <div className="flex justify-between pt-2 text-body-lg font-medium text-ink-900"><dt>{dict.total}</dt><dd className="tabular-nums">{formatVnd(subtotal + shipping)}</dd></div>
            </dl>
            {catalog.freeShippingFrom > 0 && shipping > 0 && (
              <p className="mt-2 text-body-sm text-ink-500">{fill(dict.freeShippingFrom, { amount: formatVnd(catalog.freeShippingFrom) })}</p>
            )}
            {error && (
              <p role="alert" className="mt-4 rounded-sm bg-flag-red/10 p-3 text-body-sm text-flag-red">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting || blocked}
              className="mt-6 flex h-12 w-full items-center justify-center rounded-pill bg-gold-500 text-body-md font-medium text-ink-900 transition-colors duration-150 ease-brand hover:bg-gold-600 disabled:opacity-60"
            >
              {submitting ? dict.placing : dict.placeOrder}
            </button>
          </div>
        </form>
      </Container>
    </section>
  );
}
