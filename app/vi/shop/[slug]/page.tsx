import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ProductView } from "@/components/shop/ProductView";
import { getWebProducts } from "@/lib/storefront/catalog";
import { getPageForOption, getStoreProduct } from "@/lib/storefront/products";
import { breadcrumbJsonLd, productJsonLd } from "@/lib/json-ld";
import { formatVnd } from "@/lib/format";

// Products added in Admin → Website after the build are rendered on first visit.
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getWebProducts()).map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getStoreProduct(slug);
  if (!product) return {};

  const title = `${product.name} — ${product.variant}`;
  const description = `${product.flavorNotes.join(", ")}. Chế biến ${product.spec.process.toLowerCase()}, rang ${product.spec.roast.toLowerCase()}, ${formatVnd(product.priceVnd)} — trồng ở độ cao ${product.spec.altitude} tại ${product.spec.region}.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/vi/shop/${slug}`,
      languages: {
        en: `/shop/${slug}`,
        vi: `/vi/shop/${slug}`,
        zh: `/zh/shop/${slug}`,
        "x-default": `/shop/${slug}`,
      },
    },
    openGraph: {
      title,
      description,
      images: [{ url: product.image, alt: product.imageAlt }],
    },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getStoreProduct(slug);
  if (!product) {
    // Old per-size pages (/shop/whole-bean-250g) now live on their product's page.
    const page = await getPageForOption(slug);
    if (page) permanentRedirect(`/vi/shop/${page}?size=${encodeURIComponent(slug)}`);
    notFound();
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product, "vi")) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Trang chủ", path: "/vi" },
              { name: "Cửa hàng", path: "/vi/shop" },
              { name: product.name, path: `/vi/shop/${product.slug}` },
            ])
          ),
        }}
      />
      <ProductView product={product} locale="vi" />
    </>
  );
}
