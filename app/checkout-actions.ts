"use server";

import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { dbConfigured, executeCommand, readState } from "@/lib/erp/db";
import type { Order } from "@/lib/erp/types";
import { orderTotals, storeSettings } from "@/lib/erp/ops";
import { CATALOG_TAG } from "@/lib/storefront/catalog";
import { CONTACT_EMAIL, emailFrom } from "@/lib/site";
import { GRIND_ERP_LABELS, GRINDS, type Grind } from "@/lib/grinds";

/**
 * Website checkout → ERP order. This is a public Server Function (anyone can
 * POST to it), so it trusts nothing from the browser except the buyer's
 * details and the product slugs + quantities: prices, shipping and stock all
 * come from the ERP inside a locked transaction (lib/erp/ops.ts#placeWebOrder).
 */

const orderSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(8).max(24),
  email: z.union([z.literal(""), z.email().max(200)]),
  address: z.string().trim().min(5).max(400),
  note: z.string().trim().max(1000),
  payment: z.enum(["cod", "bank"]),
  lines: z
    .array(
      z.object({
        slug: z.string().min(1).max(80),
        qty: z.number().int().min(1).max(100),
        grind: z.enum(GRINDS as [Grind, ...Grind[]]).optional(),
      })
    )
    .min(1)
    .max(30),
  /** Honeypot: hidden from people, filled in by naive bots. */
  website: z.string().max(0),
  /** The total shown to the buyer; the order is refused if the ERP total differs. */
  expectedTotal: z.number().int().min(0),
});

export type PlaceOrderInput = z.input<typeof orderSchema>;

export type PlaceOrderError = "invalid" | "out_of_stock" | "unavailable" | "closed" | "price_changed" | "generic";

export type PlaceOrderResult =
  | {
      ok: true;
      code: string;
      subtotal: number;
      shipping: number;
      total: number;
      payment: "cod" | "bank";
      bankTransferInfo: string;
      phone: string;
    }
  | { ok: false; error: PlaceOrderError; slug?: string };

function vietnamToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

export async function placeOrder(raw: PlaceOrderInput): Promise<PlaceOrderResult> {
  const parsed = orderSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (!dbConfigured()) return { ok: false, error: "closed" };
  const input = parsed.data;

  let outcome;
  try {
    outcome = await executeCommand(
      {
        type: "placeWebOrder",
        input: {
          date: vietnamToday(),
          customer: { name: input.name, phone: input.phone, email: input.email, address: input.address },
          lines: input.lines,
          payment: input.payment,
          note: input.note,
          expectedTotal: input.expectedTotal,
        },
      },
      { name: "Website", role: "system" }
    );
  } catch (e) {
    console.error("[checkout] could not place order", e);
    return { ok: false, error: "generic" };
  }

  if (!outcome.ok) {
    // Store errors are encoded as "store:<code>[:<slug>]" (see StoreError).
    const [prefix, code, slug] = outcome.error.split(":");
    if (prefix === "store" && ["invalid", "out_of_stock", "unavailable", "closed", "price_changed"].includes(code))
      return { ok: false, error: code as PlaceOrderError, slug };
    return { ok: false, error: "generic" };
  }

  const order = (outcome.delta.upsert.orders as Order[] | undefined)?.find((o) => o.id === outcome.createdId);
  if (!order) return { ok: false, error: "generic" };
  const t = orderTotals(order);
  // Served from this instance's memory: the command above just cached the new version.
  const settings = storeSettings((await readState()).data);

  // Stock and availability changed: refresh the storefront's cached catalog.
  revalidateTag(CATALOG_TAG, "max");

  after(() => notifyShop(order.code, input, t.total, settings.notifyEmail || CONTACT_EMAIL));

  return {
    ok: true,
    code: order.code,
    subtotal: t.subtotal,
    shipping: order.shippingFee,
    total: t.total,
    payment: input.payment,
    bankTransferInfo: input.payment === "bank" ? settings.bankTransferInfo : "",
    phone: input.phone,
  };
}

async function notifyShop(code: string, input: z.output<typeof orderSchema>, total: number, to: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  try {
    const lines = input.lines.map((l) => `- ${l.slug}${l.grind ? ` (${GRIND_ERP_LABELS[l.grind]})` : ""} × ${l.qty}`).join("\n");
    const { error } = await new Resend(apiKey).emails.send({
      from: emailFrom("Maison Coffee Orders", "orders"),
      to,
      replyTo: input.email || undefined,
      subject: `Đơn website mới ${code} — ${input.name}`,
      text: [
        `Đơn hàng mới từ website: ${code}`,
        `Khách: ${input.name} · ${input.phone}${input.email ? ` · ${input.email}` : ""}`,
        `Địa chỉ: ${input.address}`,
        `Thanh toán: ${input.payment === "bank" ? "Chuyển khoản" : "COD"}`,
        `Tổng: ${total.toLocaleString("vi-VN")}đ`,
        "",
        lines,
        input.note ? `\nGhi chú: ${input.note}` : "",
        "",
        "Xác nhận đơn trong ERP: /admin/orders",
      ].join("\n"),
    });
    if (error) console.error("[checkout] notification email failed", error);
  } catch (e) {
    console.error("[checkout] notification email failed", e);
  }
}
