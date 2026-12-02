import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { getDictionary } from "@/lib/i18n";
import { getFreshStoreCatalog } from "@/lib/storefront/catalog";

// Always render with live ERP prices and stock.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "结算",
  robots: { index: false, follow: false },
  alternates: {
    canonical: "/zh/checkout",
    languages: {
      en: "/checkout",
      vi: "/vi/checkout",
      zh: "/zh/checkout",
      "x-default": "/checkout",
    },
  },
};

export default async function Page() {
  const dict = getDictionary("zh");
  const catalog = await getFreshStoreCatalog();
  return <CheckoutView catalog={catalog} locale="zh" dict={dict.checkout} cartDict={dict.cart} />;
}
