import { describe, expect, it } from "vitest";
import { applyCommand } from "@/lib/erp/commands";
import { commandDenial } from "@/lib/erp/permissions";
import { resolveSiteImages, SITE_IMAGE_SLOTS, slotById, slotImage, slotImages } from "@/lib/site-images";
import { brewMethods } from "@/lib/brewing-guides";
import type { ErpData } from "@/lib/erp/types";
import { demo } from "./helpers";

const UPLOAD = "/media/0123456789abcdef0123456789abcdef.webp";
const alt = (vi: string, en = "", zh = "") => ({ vi, en, zh });
const run = (data: ErpData, cmd: Parameters<typeof applyCommand>[1]) => applyCommand(data, cmd);

describe("site images", () => {
  it("show the images the site shipped with until staff change them", () => {
    const images = resolveSiteImages(undefined);
    for (const s of SITE_IMAGE_SLOTS) {
      expect(images[s.id]).toEqual(s.defaults);
      expect(s.defaults.length).toBeGreaterThanOrEqual(s.min);
      expect(s.defaults.length).toBeLessThanOrEqual(s.max);
    }
    expect(new Set(SITE_IMAGE_SLOTS.map((s) => s.id)).size).toBe(SITE_IMAGE_SLOTS.length);
    for (const m of brewMethods) expect(slotImage(images, `brew-${m.slug}`, "en")).toEqual({ src: m.image, alt: m.imageAlt });
    expect(slotImages(images, "home-hero", "vi")[0].alt).not.toBe("");
  });

  it("replaces, reorders and removes the images of a slot; one language falls back to English", () => {
    const data = demo();
    const hero = slotById("home-hero")!.defaults;
    const r = run(data, { type: "setSiteImages", slot: "home-hero", images: [{ src: UPLOAD, alt: alt("", "Farm at dawn") }, hero[2]] });
    expect(r.summary).toContain("Slideshow đầu trang");
    const images = resolveSiteImages(r.data.siteImages);
    expect(images["home-hero"].map((i) => i.src)).toEqual([UPLOAD, hero[2].src]);
    expect(slotImages(images, "home-hero", "vi")[0].alt).toBe("Farm at dawn");
    // Other slots keep their defaults.
    expect(images["home-events"]).toEqual(slotById("home-events")!.defaults);
  });

  it("puts back the original images", () => {
    const changed = run(demo(), { type: "setSiteImages", slot: "wechat-qr", images: [{ src: UPLOAD, alt: alt("QR") }] }).data;
    const r = run(changed, { type: "setSiteImages", slot: "wechat-qr", images: null });
    expect(r.summary).toContain("Khôi phục");
    expect(r.data.siteImages?.["wechat-qr"]).toBeUndefined();
    expect(resolveSiteImages(r.data.siteImages)["wechat-qr"]).toEqual(slotById("wechat-qr")!.defaults);
  });

  it("refuses unknown slots, too few or too many images, and images from elsewhere", () => {
    const data = demo();
    const bad = (slot: string, images: { src: string; alt: ReturnType<typeof alt> }[]) =>
      expect(() => run(data, { type: "setSiteImages", slot, images })).toThrow();
    bad("nope", [{ src: UPLOAD, alt: alt("x") }]);
    bad("home-hero", []);
    bad("export-roastery", [{ src: UPLOAD, alt: alt("a") }, { src: UPLOAD, alt: alt("b") }]);
    bad("home-hero", [{ src: "https://evil.example/x.jpg", alt: alt("x") }]);
    bad("home-hero", [{ src: "/assets/../../etc/passwd", alt: alt("x") }]);
    const long = run(data, { type: "setSiteImages", slot: "export-roastery", images: [{ src: UPLOAD, alt: alt("x".repeat(2000)) }] }).data;
    expect(long.siteImages!["export-roastery"][0].alt.vi.length).toBeLessThan(2000);
  });

  it("lets admins and sales change them, nobody else", () => {
    const cmd = { type: "setSiteImages", slot: "home-hero", images: null } as const;
    expect(commandDenial("admin", cmd)).toBeNull();
    expect(commandDenial("sales", cmd)).toBeNull();
    expect(commandDenial("accountant", cmd)).not.toBeNull();
    expect(commandDenial("production", cmd)).not.toBeNull();
  });
});
