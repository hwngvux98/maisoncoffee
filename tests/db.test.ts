/**
 * Integration tests against a real PostgreSQL. Set TEST_DATABASE_URL to a
 * throwaway database (every table in it is dropped); skipped otherwise.
 */
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import postgres from "postgres";
import { applyCommand } from "@/lib/erp/commands";
import { applyDelta } from "@/lib/erp/delta";
import { onHand } from "@/lib/erp/ops";
import type { ErpData } from "@/lib/erp/types";
import { demo } from "./helpers";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;

type Db = typeof import("@/lib/erp/db");
type Users = typeof import("@/lib/erp/users");
let db: Db;
let users: Users;
let admin: postgres.Sql;

const ADMIN = { name: "Chủ", role: "admin" as const };

async function dropAll() {
  await admin.unsafe(`drop schema public cascade; create schema public;`);
  db.resetProcessCache();
}

/** Read what a brand-new server instance would see. */
async function fresh(): Promise<{ version: number; data: ErpData }> {
  db.resetProcessCache();
  return db.readState();
}

/** Drop ids and other volatile bits so two datasets can be compared by content. */
const strip = (x: ErpData) => JSON.parse(JSON.stringify(x));

beforeAll(async () => {
  if (!url) return;
  process.env.DATABASE_URL = url;
  admin = postgres(url, { onnotice: () => {} });
  db = await import("@/lib/erp/db");
  users = await import("@/lib/erp/users");
});

d("database storage", () => {
  beforeEach(async () => {
    await dropAll();
  });

  it("migrates an existing single-document database without losing anything", async () => {
    const legacy = demo();
    await admin.unsafe(`create table erp_state (id smallint primary key default 1, version integer not null, data jsonb not null,
                         updated_at timestamptz not null default now(), updated_by text not null default '')`);
    await admin`insert into erp_state (id, version, data) values (1, 42, ${admin.json(legacy as never)})`;

    const { version, data } = await fresh();
    expect(version).toBe(42);
    expect(strip(data)).toEqual(strip(legacy));
    const [{ n }] = await admin<{ n: number }[]>`select count(*)::int as n from erp_orders`;
    expect(n).toBe(legacy.orders.length);
    const log = await db.readLog();
    expect(log[0].type).toBe("migrate");
    // The old table is left as a backup.
    const [{ v }] = await admin<{ v: number }[]>`select version as v from erp_state`;
    expect(v).toBe(42);
  });

  it("starts a new database blank, at version 0", async () => {
    const { version, data } = await fresh();
    expect(version).toBe(0);
    expect(data.orders).toEqual([]);
    expect(data.items.length).toBeGreaterThan(0);
  });

  it("writes only changed rows, and a new instance reads back exactly the same data", async () => {
    await db.executeCommand({ type: "reset", kind: "demo", today: "2026-12-10" }, ADMIN);
    const before = await fresh();
    const order = before.data.orders.find((o) => o.status === "confirmed")!;
    const r = await db.executeCommand({ type: "setOrderStatus", id: order.id, status: "shipping" }, ADMIN);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.delta.upsert.orders).toHaveLength(1);
    expect(r.delta.full).toBeUndefined();
    const rows = await admin<{ n: number }[]>`select count(*)::int as n from erp_orders where version = ${r.version}`;
    expect(rows[0].n).toBe(1);

    const expected = applyCommand(before.data, { type: "setOrderStatus", id: order.id, status: "shipping" }).data;
    expect(strip((await fresh()).data)).toEqual(strip(expected));
  });

  it("stores the website's page images with the settings, and reads them back", async () => {
    await db.executeCommand({ type: "reset", kind: "demo", today: "2026-12-10" }, ADMIN);
    const images = [{ src: "/media/0123456789abcdef0123456789abcdef.webp", alt: { vi: "Đồi cà phê", en: "Coffee hill", zh: "" } }];
    const r = await db.executeCommand({ type: "setSiteImages", slot: "home-hero", images }, ADMIN);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.delta.meta?.siteImages?.["home-hero"]).toEqual(images);
    expect((await fresh()).data.siteImages).toEqual({ "home-hero": images });
  });

  it("serves the rows changed since a version, including removals", async () => {
    await db.executeCommand({ type: "reset", kind: "demo", today: "2026-12-10" }, ADMIN);
    const base = await fresh();
    const draft = base.data.orders.find((o) => o.status === "draft")!;
    await db.executeCommand({ type: "deleteOrder", id: draft.id }, ADMIN);
    await db.executeCommand({ type: "createAdjustment", input: { date: "2026-12-10", itemId: "nvl-green", qty: -1, reason: "Mẫu QC" } }, ADMIN);

    const changes = await db.readChanges(base.version);
    expect(changes).not.toBeNull();
    expect(changes!.delta.full).toBeUndefined();
    expect(changes!.delta.remove.orders).toEqual([draft.id]);
    const merged = applyDelta(base.data, changes!.delta);
    expect(strip(merged)).toEqual(strip((await fresh()).data));
    expect(await db.readChanges(changes!.version)).toBeNull();
  });

  it("sends the full dataset to browsers that held a version from before a reset", async () => {
    const base = await fresh();
    await db.executeCommand({ type: "reset", kind: "demo", today: "2026-12-10" }, ADMIN);
    const changes = await db.readChanges(base.version);
    expect(changes!.delta.full?.orders.length).toBeGreaterThan(0);
    const snaps = await db.readSnapshots();
    expect(snaps).toHaveLength(1);
  });

  it("adds the lot tables to a database created before them, and stores lots and QC as rows", async () => {
    await db.executeCommand({ type: "reset", kind: "blank", today: "2026-12-10" }, ADMIN);
    // Pretend this database predates migration 004.
    await admin.unsafe(`drop table erp_lots; drop table erp_qc_checks; delete from erp_migrations where id = '004_lots_qc'`);
    const before = await fresh();
    expect(before.data.lots).toEqual([]);

    const r = await db.executeCommand({ type: "createAdjustment", input: { date: "2026-12-09", itemId: "nvl-green", qty: 30, reason: "Kiểm kê thừa" } }, ADMIN);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.delta.upsert.lots).toHaveLength(1);
    const lotId = r.delta.upsert.lots![0].id;
    const q = await db.executeCommand(
      { type: "recordQc", input: { date: "2026-12-10", lotId, inspector: "Mai", metrics: { moisture: 11.2 }, result: "passed", note: "" } },
      { name: "Sơn", role: "production" }
    );
    expect(q.ok).toBe(true);
    const [{ status }] = await admin<{ status: string }[]>`select qc_status as status from erp_lots where id = ${lotId}`;
    expect(status).toBe("passed");
    const changes = await db.readChanges(before.version);
    const merged = applyDelta(before.data, changes!.delta);
    expect(strip(merged)).toEqual(strip((await fresh()).data));
    expect(merged.qcChecks.map((c) => c.lotId)).toEqual([lotId]);
  });

  it("adds website products to a database created before them, and stores uploaded images", async () => {
    await db.executeCommand({ type: "reset", kind: "blank", today: "2026-12-10" }, ADMIN);
    // Pretend this database predates migration 005.
    await admin.unsafe(`drop table erp_web_products; drop table erp_media; delete from erp_migrations where id = '005_web_products'`);
    const before = await fresh();
    expect(before.data.webProducts.map((p) => p.slug)).toContain("whole-bean");
    const [{ n }] = await admin<{ n: number }[]>`select count(*)::int as n from erp_web_products where slug = 'premium-washed'`;
    expect(n).toBe(1);

    const wb = before.data.webProducts.find((p) => p.slug === "whole-bean")!;
    const r = await db.executeCommand(
      { type: "upsertWebProduct", product: { ...wb, name: "Maison Specialty Honey" }, at: "2026-12-14T03:00:00Z" },
      { name: "Lan", role: "sales" }
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.delta.upsert.webProducts).toHaveLength(1);
    const denied = await db.executeCommand({ type: "deleteWebProduct", id: wb.id }, { name: "Hà", role: "accountant" });
    expect(denied.ok).toBe(false);
    expect((await fresh()).data.webProducts.find((p) => p.id === wb.id)!.name).toBe("Maison Specialty Honey");

    const media = await import("@/lib/erp/media");
    const sharp = (await import("sharp")).default;
    const png = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: "#2f6b3a" } }).png().toBuffer();
    const saved = await media.saveMedia(new Blob([new Uint8Array(png)], { type: "image/png" }), "bag.png", "Lan");
    expect(saved.src).toMatch(/^\/media\/[a-f0-9]{32}\.webp$/);
    expect([saved.width, saved.height]).toEqual([2000, 1000]);
    const again = await media.saveMedia(new Blob([new Uint8Array(png)], { type: "image/png" }), "bag.png", "Lan");
    expect(again.id).toBe(saved.id);
    const read = await media.readMedia(saved.id);
    expect(read?.mime).toBe("image/webp");
    expect(read!.bytes.subarray(8, 12).toString()).toBe("WEBP");
    expect(await media.readMedia("../../etc/passwd")).toBeNull();
    await expect(media.saveMedia(new Blob(["not an image"], { type: "image/png" }), "x.png", "Lan")).rejects.toThrow(/Không đọc được/);
  });

  it("merges the per-size product pages of a database written before sizes", async () => {
    await db.executeCommand({ type: "reset", kind: "blank", today: "2026-12-10" }, ADMIN);
    const { version: v0, data } = await fresh();
    // What production held after migration 005: one record per size, the 250g page edited.
    const old = data.webProducts.flatMap((w) =>
      (w.options ?? []).map((o) => ({
        ...w,
        id: `web-${o.key}`,
        slug: o.key,
        variant: o.label ? `${w.variant} · ${o.label}` : w.variant,
        priceVnd: o.priceVnd,
        options: undefined,
        grinds: undefined,
        name: o.key === "whole-bean-250g" ? "Maison Specialty Honey" : w.name,
      }))
    );
    await admin.unsafe(`delete from erp_web_products; delete from erp_migrations where id = '006_web_product_sizes'`);
    for (const w of old) await admin`insert into erp_web_products (id, version, data) values (${w.id}, ${v0}, ${admin.json(JSON.parse(JSON.stringify(w)))})`;

    const { version, data: after } = await fresh();
    expect(version).toBe(v0 + 1);
    expect(after.webProducts.map((w) => w.slug).sort()).toEqual(["drip-bags-10", "drip-bags-5", "premium-washed", "whole-bean"]);
    const wb = after.webProducts.find((w) => w.slug === "whole-bean")!;
    expect(wb.name).toBe("Maison Specialty Honey");
    expect(wb.options!.map((o) => o.key)).toEqual(["whole-bean-250g", "whole-bean-500g", "whole-bean-1kg"]);
    // Browsers holding the previous version receive the change.
    const [{ n }] = await admin<{ n: number }[]>`select count(*)::int as n from erp_web_products where deleted and version = ${v0 + 1}`;
    expect(n).toBe(6);
  });

  it("never oversells under concurrent changes", async () => {
    await db.executeCommand({ type: "createAdjustment", input: { date: "2026-12-10", itemId: "tp-wb250", qty: 10, reason: "Tồn đầu" } }, ADMIN);
    const results = await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        db.executeCommand({ type: "createAdjustment", input: { date: "2026-12-10", itemId: "tp-wb250", qty: -1, reason: `Xuất ${i}` } }, ADMIN)
      )
    );
    expect(results.filter((r) => r.ok)).toHaveLength(10);
    const { data, version } = await fresh();
    expect(onHand(data, "tp-wb250")).toBe(0);
    expect(version).toBe(11);
  });

  it("enforces roles on the server", async () => {
    await db.executeCommand({ type: "reset", kind: "demo", today: "2026-12-10" }, ADMIN);
    const { data } = await fresh();
    const v = data.vouchers.find((x) => x.category === "sale_receipt")!;
    const sales = await db.executeCommand({ type: "voidVoucher", id: v.id, date: "2026-12-10", reason: "x" }, { name: "Lan", role: "sales" });
    expect(sales).toEqual({ ok: false, error: expect.stringMatching(/quyền/) });
    const site = await db.executeCommand({ type: "reset", kind: "blank", today: "2026-12-10" }, { name: "Website", role: "system" });
    expect(site.ok).toBe(false);
    const accountant = await db.executeCommand({ type: "voidVoucher", id: v.id, date: "2026-12-10", reason: "Thu trùng" }, { id: "u1", name: "Hoa", role: "accountant" });
    expect(accountant.ok).toBe(true);
    const log = await db.readLog();
    expect(log[0]).toMatchObject({ actor: "Hoa", role: "accountant", type: "voidVoucher" });
  });

  it("stores journal vouchers as rows and signs them with the session user, not the browser", async () => {
    await db.executeCommand({ type: "reset", kind: "blank", today: "2026-12-10" }, ADMIN);
    const hoa = { id: "u1", name: "Hoa", role: "accountant" as const };
    const lines = [{ account: "6422", debit: 1_000_000, credit: 0 }, { account: "334", debit: 0, credit: 1_000_000 }];
    const created = await db.executeCommand(
      { type: "createJournal", input: { date: "2026-12-09", description: "Trích lương", lines }, by: { id: "u2", name: "Giả mạo" } },
      hoa
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const id = created.createdId!;
    const self = await db.executeCommand({ type: "approveJournal", id }, hoa);
    expect(self).toEqual({ ok: false, error: expect.stringMatching(/tự duyệt/) });
    const approved = await db.executeCommand({ type: "approveJournal", id }, { id: "u9", name: "Chủ", role: "admin" });
    expect(approved.ok).toBe(true);
    const [{ n }] = await admin<{ n: number }[]>`select count(*)::int as n from erp_journal_vouchers where status = 'approved'`;
    expect(n).toBe(1);
    const { data } = await fresh();
    expect(data.journalVouchers[0]).toMatchObject({ preparedBy: "Hoa", preparedById: "u1", approvedBy: "Chủ", status: "approved" });
  });
});

d("users and sessions", () => {
  beforeEach(async () => {
    await dropAll();
  });

  it("signs in, locks after repeated failures, and signs out deactivated users", async () => {
    const created = await users.saveUser({ email: "Lan@Maison.vn", name: "Lan", role: "sales", active: true, password: "mat-khau-1" }, null);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.user.email).toBe("lan@maison.vn");

    const ok = await users.login("lan@maison.vn", "mat-khau-1");
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect((await users.sessionUser(ok.token))?.role).toBe("sales");
    // Only a hash of the token is stored.
    const [{ n }] = await admin<{ n: number }[]>`select count(*)::int as n from erp_sessions where token_hash = ${ok.token}`;
    expect(n).toBe(0);

    for (let i = 0; i < 5; i++) expect((await users.login("lan@maison.vn", "sai")).ok).toBe(false);
    const locked = await users.login("lan@maison.vn", "mat-khau-1");
    expect(locked).toEqual({ ok: false, error: expect.stringMatching(/tạm khóa/) });

    await users.saveUser({ id: created.user.id, email: "lan@maison.vn", name: "Lan", role: "sales", active: false }, null);
    expect(await users.sessionUser(ok.token)).toBeNull();
  });

  it("always keeps one active admin, and refuses duplicate emails", async () => {
    const a = await users.saveUser({ email: "chu@maison.vn", name: "Chủ", role: "admin", active: true, password: "12345678" }, null);
    if (!a.ok) throw new Error(a.error);
    expect(await users.countActiveAdmins()).toBe(1);
    const demote = await users.saveUser({ id: a.user.id, email: "chu@maison.vn", name: "Chủ", role: "sales", active: true }, null);
    expect(demote).toEqual({ ok: false, error: expect.stringMatching(/ít nhất một Quản trị/) });
    const dup = await users.saveUser({ email: "CHU@maison.vn", name: "Khác", role: "sales", active: true, password: "12345678" }, null);
    expect(dup).toEqual({ ok: false, error: expect.stringMatching(/đã có tài khoản/) });
    const short = await users.saveUser({ email: "x@maison.vn", name: "X", role: "sales", active: true, password: "123" }, null);
    expect(short.ok).toBe(false);
  });

  it("changes a password and signs out other devices", async () => {
    const a = await users.saveUser({ email: "kt@maison.vn", name: "Kế toán", role: "accountant", active: true, password: "ban-dau-1" }, null);
    if (!a.ok) throw new Error(a.error);
    const s1 = await users.login("kt@maison.vn", "ban-dau-1");
    const s2 = await users.login("kt@maison.vn", "ban-dau-1");
    if (!s1.ok || !s2.ok) throw new Error("login failed");
    expect(await users.changeOwnPassword(a.user.id, "sai", "moi-12345", s1.token)).toMatch(/không đúng/);
    expect(await users.changeOwnPassword(a.user.id, "ban-dau-1", "moi-12345", s1.token)).toBeNull();
    expect(await users.sessionUser(s1.token)).not.toBeNull();
    expect(await users.sessionUser(s2.token)).toBeNull();
    expect((await users.login("kt@maison.vn", "moi-12345")).ok).toBe(true);
  });
});
