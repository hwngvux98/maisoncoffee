import { describe, expect, it } from "vitest";
import { applyCommand, withDefaults } from "@/lib/erp/commands";
import { placeWebOrder } from "@/lib/erp/ops";
import { commandDenial } from "@/lib/erp/permissions";
import { defaultWebProducts, toProduct } from "@/lib/erp/web";
import { catalogFromData, productsFromData } from "@/lib/storefront/catalog";
import { products as staticProducts } from "@/lib/products";
import type { ErpData, WebProduct } from "@/lib/erp/types";
import { demo, TODAY } from "./helpers";

const AT = "2026-12-14T03:00:00.000Z";

function draft(over: Partial<WebProduct> = {}): WebProduct {
  return {
    id: "web-test",
    slug: "maison-reserve-250g",
    name: "Maison Reserve",
    variant: "Natural · 250g",
    priceVnd: 260000,
    form: "whole-bean",
    images: [{ src: "/media/0123456789abcdef0123456789abcdef.webp", alt: "Bag" }],
    flavorNotes: ["Berry", " ", "Cocoa"],
    spec: { farm: "A", region: "Mai Sơn", altitude: "1,000m", process: "Natural", roast: "Light" },
    brewGuides: [{ title: "Pour-over", body: "15g to 250ml" }, { title: "", body: "" }],
    published: true,
    sort: 0,
    ...over,
  };
}

const run = (data: ErpData, cmd: Parameters<typeof applyCommand>[1]) => applyCommand(data, cmd).data;

function webOrder(data: ErpData, slug: string) {
  return placeWebOrder(data, {
    date: TODAY,
    customer: { name: "Lan", phone: "0912345678", email: "", address: "Hà Nội" },
    lines: [{ slug, qty: 1 }],
    payment: "cod",
    note: "",
  });
}

describe("website products", () => {
  it("start as the products that shipped with the site, in the same order and content", () => {
    const data = demo();
    expect(data.webProducts.map((p) => p.slug)).toEqual(staticProducts.map((p) => p.slug));
    // The main image's description now doubles as the card's (one place to edit it).
    const noAlt = ({ imageAlt: _a, ...rest }: { imageAlt: string }) => (void _a, rest);
    expect(productsFromData(data).map(noAlt)).toEqual(staticProducts.map(noAlt));
    // Backups from before the feature get them too.
    const { webProducts: _drop, ...old } = data;
    void _drop;
    expect(withDefaults(old as ErpData).webProducts).toHaveLength(staticProducts.length);
  });

  it("adds a product: cleaned up, placed last, listed on the website", () => {
    const data = run(demo(), { type: "upsertWebProduct", product: draft(), at: AT });
    const p = data.webProducts.find((x) => x.id === "web-test")!;
    expect(p.flavorNotes).toEqual(["Berry", "Cocoa"]);
    expect(p.brewGuides).toHaveLength(1);
    expect(p.updatedAt).toBe(AT);
    expect(p.sort).toBeGreaterThan(Math.max(...demo().webProducts.map((x) => x.sort)));
    const shop = productsFromData(data);
    expect(shop[shop.length - 1].slug).toBe("maison-reserve-250g");
    expect(catalogFromData(data).cards["maison-reserve-250g"]).toMatchObject({ name: "Maison Reserve", published: true });
  });

  it("rejects bad slugs, duplicate slugs and images from elsewhere", () => {
    const data = demo();
    const err = (p: Partial<WebProduct>) => () => applyCommand(data, { type: "upsertWebProduct", product: draft(p), at: AT });
    expect(err({ slug: "Có Dấu" })).toThrow(/Đường dẫn/);
    expect(err({ slug: "whole-bean-250g" })).toThrow(/đã được dùng/);
    expect(err({ name: "  " })).toThrow(/tên/);
    expect(err({ images: [{ src: "https://evil.example/x.jpg", alt: "" }] })).toThrow(/ảnh/);
    expect(err({ images: [{ src: "/assets/../secret.png", alt: "" }] })).toThrow(/ảnh/);
    expect(err({ priceVnd: -1 })).toThrow(/Giá/);
  });

  it("moves the stock item link when the slug changes, and unlinks it on delete", () => {
    let data = demo();
    const wb = data.webProducts.find((p) => p.slug === "whole-bean-250g")!;
    data = run(data, { type: "upsertWebProduct", product: { ...wb, slug: "specialty-250g" }, at: AT });
    expect(data.items.find((i) => i.id === "tp-wb250")!.productSlug).toBe("specialty-250g");
    expect(catalogFromData(data).entries["specialty-250g"]).toBeDefined();

    data = run(data, { type: "deleteWebProduct", id: wb.id });
    expect(data.webProducts.some((p) => p.id === wb.id)).toBe(false);
    expect(data.items.find((i) => i.id === "tp-wb250")!.productSlug).toBeUndefined();
    expect(data.items.find((i) => i.id === "tp-wb250")).toBeDefined();
  });

  it("reorders the shop", () => {
    const data = demo();
    const ids = data.webProducts.map((p) => p.id).reverse();
    const next = run(data, { type: "reorderWebProducts", ids });
    expect(productsFromData(next).map((p) => p.slug)).toEqual([...staticProducts].reverse().map((p) => p.slug));
  });

  it("hides unpublished products from the shop and refuses web orders for them", () => {
    let data = demo();
    expect(() => webOrder(data, "whole-bean-250g")).not.toThrow();
    const wb = data.webProducts.find((p) => p.slug === "whole-bean-250g")!;
    data = run(data, { type: "upsertWebProduct", product: { ...wb, published: false }, at: AT });
    expect(productsFromData(data).some((p) => p.slug === "whole-bean-250g")).toBe(false);
    expect(catalogFromData(data).cards["whole-bean-250g"].published).toBe(false);
    expect(() => webOrder(data, "whole-bean-250g")).toThrow(/unavailable/);
  });

  it("uses a placeholder when a product has no image yet", () => {
    const p = toProduct({ ...defaultWebProducts()[0], images: [] });
    expect(p.image).toMatch(/^\/assets\//);
    expect(p.images).toHaveLength(1);
  });

  it("lets admins and sales edit website products, nobody else", () => {
    const cmd = { type: "upsertWebProduct", product: draft(), at: AT } as const;
    expect(commandDenial("admin", cmd)).toBeNull();
    expect(commandDenial("sales", cmd)).toBeNull();
    expect(commandDenial("accountant", cmd)).not.toBeNull();
    expect(commandDenial("production", { type: "deleteWebProduct", id: "x" })).not.toBeNull();
  });
});
