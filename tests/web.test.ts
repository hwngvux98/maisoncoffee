import { describe, expect, it } from "vitest";
import { applyCommand, withDefaults } from "@/lib/erp/commands";
import { placeWebOrder } from "@/lib/erp/ops";
import { commandDenial } from "@/lib/erp/permissions";
import { defaultWebProducts, mergeSizeProducts, toProduct, webOptions } from "@/lib/erp/web";
import { catalogFromData, productsFromData } from "@/lib/storefront/catalog";
import { applyCatalog } from "@/lib/storefront/products";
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

function webOrder(data: ErpData, slug: string, more: { slug: string; qty: number; grind?: string }[] = []) {
  return placeWebOrder(data, {
    date: TODAY,
    customer: { name: "Lan", phone: "0912345678", email: "", address: "Hà Nội" },
    lines: more.length ? more : [{ slug, qty: 1 }],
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
    expect(err({ slug: "whole-bean" })).toThrow(/đã được dùng/);
    // A size key is taken too (old links to it redirect to its product).
    expect(err({ slug: "whole-bean-250g" })).toThrow(/đã được dùng/);
    expect(err({ options: [{ key: "drip-bags-5", label: "250g", priceVnd: 1 }, { key: "x-500g", label: "500g", priceVnd: 1 }] })).toThrow(/đã được dùng/);
    expect(err({ options: [{ key: "", label: "250g", priceVnd: 1 }, { key: "", label: "", priceVnd: 1 }] })).toThrow(/tên cho từng/);
    expect(err({ options: [{ key: "", label: "250g", priceVnd: 1 }, { key: "", label: "250G", priceVnd: 1 }] })).toThrow(/trùng/);
    expect(err({ name: "  " })).toThrow(/tên/);
    expect(err({ images: [{ src: "https://evil.example/x.jpg", alt: "" }] })).toThrow(/ảnh/);
    expect(err({ images: [{ src: "/assets/../secret.png", alt: "" }] })).toThrow(/ảnh/);
    expect(err({ priceVnd: -1 })).toThrow(/Giá/);
  });

  it("moves the stock item link when the slug changes, and unlinks it on delete", () => {
    let data = demo();
    // Sold in one size: the slug is the size key, so the link follows the slug.
    const drip = data.webProducts.find((p) => p.slug === "drip-bags-10")!;
    data = run(data, { type: "upsertWebProduct", product: { ...drip, slug: "drip-10", options: [{ key: "drip-10", label: "", priceVnd: 1 }] }, at: AT });
    expect(data.items.find((i) => i.id === "tp-drip10")!.productSlug).toBe("drip-10");
    expect(catalogFromData(data).entries["drip-10"]).toBeDefined();

    data = run(data, { type: "deleteWebProduct", id: drip.id });
    expect(data.webProducts.some((p) => p.id === drip.id)).toBe(false);
    expect(data.items.find((i) => i.id === "tp-drip10")!.productSlug).toBeUndefined();
    expect(data.items.find((i) => i.id === "tp-drip10")).toBeDefined();
  });

  it("sells sizes of one product: own stock item, price and key each", () => {
    let data = demo();
    const wb = data.webProducts.find((p) => p.slug === "whole-bean")!;
    expect(webOptions(wb).map((o) => [o.key, o.label])).toEqual([
      ["whole-bean-250g", "250g"],
      ["whole-bean-500g", "500g"],
      ["whole-bean-1kg", "1kg"],
    ]);
    const cards = catalogFromData(data).cards;
    expect(cards["whole-bean-500g"]).toMatchObject({ variant: "Whole Bean · 500g", pageSlug: "whole-bean", priceVnd: 370000 });
    expect(cards["whole-bean-500g"].grinds).toEqual(["whole", "filter", "cold-brew", "espresso"]);

    // A new page slug leaves the sizes (and their stock links) alone.
    data = run(data, { type: "upsertWebProduct", product: { ...wb, slug: "maison-specialty" }, at: AT });
    expect(data.items.find((i) => i.id === "tp-wb500")!.productSlug).toBe("whole-bean-500g");

    // Removing a size unlinks its item; a size added in its place takes over the link.
    const now = data.webProducts.find((p) => p.id === wb.id)!;
    const opts = webOptions(now);
    data = run(data, {
      type: "upsertWebProduct",
      product: { ...now, options: [opts[0], { key: "maison-specialty-2kg", label: "2kg", priceVnd: 1_400_000 }] },
      at: AT,
    });
    expect(data.items.find((i) => i.id === "tp-wb500")!.productSlug).toBe("maison-specialty-2kg");
    expect(data.items.find((i) => i.id === "tp-wb1k")!.productSlug).toBeUndefined();
    expect(data.items.find((i) => i.id === "tp-wb250")!.productSlug).toBe("whole-bean-250g");
  });

  it("prices each size from its own item and leaves out sizes no longer on sale", () => {
    let data = demo();
    data = { ...data, items: data.items.map((i) => (i.id === "tp-wb1k" ? { ...i, active: false } : i.id === "tp-wb500" ? { ...i, productSlug: undefined } : i)) };
    const wb = productsFromData(data).find((p) => p.slug === "whole-bean")!;
    const shown = applyCatalog(wb, catalogFromData(data));
    expect(shown.options.map((o) => [o.key, o.purchasable])).toEqual([
      ["whole-bean-250g", true],
      ["whole-bean-500g", false], // not linked: shown, not orderable
    ]);
    expect(shown.priceVnd).toBe(200000);
    expect(shown.hidden).toBe(false);
  });

  it("records the grind on web order lines; every grind comes out of the same stock", () => {
    const data = demo();
    const [, order] = webOrder(data, "", [
      { slug: "whole-bean-250g", qty: 2, grind: "espresso" },
      { slug: "whole-bean-250g", qty: 1 },
      { slug: "whole-bean-250g", qty: 1, grind: "espresso" },
      { slug: "drip-bags-5", qty: 1, grind: "espresso" },
    ]);
    expect(order.lines).toEqual([
      { itemId: "tp-wb250", qty: 3, price: 200000, option: "Xay Espresso" },
      { itemId: "tp-wb250", qty: 1, price: 200000, option: "Nguyên hạt (không xay)" },
      { itemId: "tp-drip5", qty: 1, price: 62000 },
    ]);
    // A grind the product does not offer is refused.
    const noCold = run(data, {
      type: "upsertWebProduct",
      product: { ...data.webProducts.find((p) => p.slug === "whole-bean")!, grinds: ["whole", "espresso"] },
      at: AT,
    });
    expect(() => webOrder(noCold, "", [{ slug: "whole-bean-250g", qty: 1, grind: "cold-brew" }])).toThrow(/invalid/);
    expect(() => webOrder(noCold, "", [{ slug: "whole-bean-250g", qty: 1, grind: "nonsense" }])).toThrow(/invalid/);
  });

  it("merges the old one-page-per-size products into products with sizes", () => {
    // What a database seeded before sizes holds: one record per size, without options.
    const old: WebProduct[] = defaultWebProducts().flatMap((w) =>
      webOptions(w).map((o, i) => ({
        ...w,
        id: `web-${o.key}`,
        slug: o.key,
        variant: o.label ? `${w.variant} · ${o.label}` : w.variant,
        priceVnd: o.priceVnd,
        options: undefined,
        grinds: undefined,
        badge: i === 0 ? w.badge : undefined,
        sort: w.sort + i,
      }))
    );
    // Staff had edited the 250g page and hidden the 1kg one.
    old[0] = { ...old[0], name: "Maison Specialty Honey" };
    const { upsert, remove } = mergeSizeProducts(old);
    expect(remove.sort()).toEqual(
      ["whole-bean-250g", "whole-bean-500g", "whole-bean-1kg", "premium-washed-250g", "premium-washed-500g", "premium-washed-1kg"].map((k) => `web-${k}`).sort()
    );
    const wb = upsert.find((w) => w.slug === "whole-bean")!;
    expect(wb).toMatchObject({ id: "web-whole-bean", name: "Maison Specialty Honey", variant: "Whole Bean", published: true, badge: "Bestseller" });
    expect(wb.options).toEqual([
      { key: "whole-bean-250g", label: "250g", priceVnd: 200000 },
      { key: "whole-bean-500g", label: "500g", priceVnd: 370000 },
      { key: "whole-bean-1kg", label: "1kg", priceVnd: 720000 },
    ]);
    expect(wb.grinds).toEqual(["whole", "filter", "cold-brew", "espresso"]);
    expect(upsert.find((w) => w.slug === "premium-washed")!.variant).toBe("Washed · Whole Bean");
    // Run again on the result: nothing left to merge.
    const after = [...old.filter((w) => !remove.includes(w.id)), ...upsert];
    expect(mergeSizeProducts(after)).toEqual({ upsert: [], remove: [] });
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
    const wb = data.webProducts.find((p) => p.slug === "whole-bean")!;
    data = run(data, { type: "upsertWebProduct", product: { ...wb, published: false }, at: AT });
    expect(productsFromData(data).some((p) => p.slug === "whole-bean")).toBe(false);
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
