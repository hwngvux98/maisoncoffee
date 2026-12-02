import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { getDictionary } from "@/lib/i18n";
import { getFreshStoreCatalog } from "@/lib/storefront/catalog";

// Always render with live ERP prices and stock.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
  alternates: {
    canonical: "/checkout",
    languages: {
      en: "/checkout",
      vi: "/vi/checkout",
      zh: "/zh/checkout",
      "x-default": "/checkout",
    },
  },
};

export default async function Page() {
  const dict = getDictionary("en");
  const catalog = await getFreshStoreCatalog();
  return <CheckoutView catalog={catalog} locale="en" dict={dict.checkout} cartDict={dict.cart} />;
}
