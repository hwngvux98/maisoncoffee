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
  const description = `${product.flavorNotes.join("、")}。${product.spec.process}加工,${product.spec.roast}烘焙,${formatVnd(product.priceVnd)} — 产自${product.spec.region},海拔${product.spec.altitude}。`;

  return {
    title,
    description,
    alternates: {
      canonical: `/zh/shop/${slug}`,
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
    if (page) permanentRedirect(`/zh/shop/${page}?size=${encodeURIComponent(slug)}`);
    notFound();
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product, "zh")) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "首页", path: "/zh" },
              { name: "商店", path: "/zh/shop" },
              { name: product.name, path: `/zh/shop/${product.slug}` },
            ])
          ),
        }}
      />
      <ProductView product={product} locale="zh" />
    </>
  );
}
