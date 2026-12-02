import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { getDictionary } from "@/lib/i18n";
import { getFreshStoreCatalog } from "@/lib/storefront/catalog";

// Always render with live ERP prices and stock.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thanh Toán",
  robots: { index: false, follow: false },
  alternates: {
    canonical: "/vi/checkout",
    languages: {
      en: "/checkout",
      vi: "/vi/checkout",
      zh: "/zh/checkout",
      "x-default": "/checkout",
    },
  },
};

export default async function Page() {
  const dict = getDictionary("vi");
  const catalog = await getFreshStoreCatalog();
  return <CheckoutView catalog={catalog} locale="vi" dict={dict.checkout} cartDict={dict.cart} />;
}
