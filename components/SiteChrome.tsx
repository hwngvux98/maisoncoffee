import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CartDrawer } from "@/components/CartDrawer";
import { ContactWidget } from "@/components/ContactWidget";
import { StoreCatalogProvider } from "@/components/StoreCatalogProvider";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getSiteImages, getStoreCatalog } from "@/lib/storefront/catalog";
import { slotImage } from "@/lib/site-images";

export async function SiteChrome({ locale, children }: { locale: Locale; children: ReactNode }) {
  const dict = getDictionary(locale);
  const [catalog, images] = await Promise.all([getStoreCatalog(), getSiteImages()]);
  return (
    <StoreCatalogProvider catalog={catalog}>
      <Header locale={locale} dict={dict.nav} />
      <main>{children}</main>
      <Footer locale={locale} dict={dict.footer} />
      <CartDrawer locale={locale} dict={dict.cart} />
      <ContactWidget dict={dict.contactWidget} wechatQr={slotImage(images, "wechat-qr", locale).src} />
    </StoreCatalogProvider>
  );
}
