import type { Metadata } from "next";
import { HomeView } from "@/components/home/HomeView";
import { faqJsonLd } from "@/lib/json-ld";
import { getDictionary } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Maison Coffee — Cà Phê Arabica Đặc Sản Rang Tại Sơn La, Việt Nam",
  description:
    "Maison Coffee rang 100% cà phê Arabica ngay tại vùng trồng Mai Sơn, Sơn La, Tây Bắc Việt Nam — hợp tác trực tiếp với các hộ nông dân Thái, H'Mông và Kinh ở độ cao 800–1.100 m. Nguyên hạt và túi lọc drip, giao hàng toàn cầu.",
  alternates: {
    canonical: "/vi",
    languages: {
      en: "/",
      vi: "/vi",
      zh: "/zh",
      "x-default": "/",
    },
  },
};

export default function Page() {
  const dict = getDictionary("vi");
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(dict.faq)) }}
      />
      <HomeView locale="vi" />
    </>
  );
}
