import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { CONTACT_EMAIL, emailFrom } from "@/lib/site";

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

// The home page form sends only businessName + workEmail; the /export inquiry
// form sends the rest as well.
const wholesaleSchema = z.object({
  businessName: z.string().trim().min(1).max(200),
  workEmail: z.string().trim().email().max(200),
  contactName: optionalText(200),
  country: optionalText(100),
  businessType: optionalText(100),
  interests: z.array(z.string().trim().max(100)).max(10).optional().default([]),
  volume: optionalText(100),
  messenger: optionalText(200),
  message: optionalText(3000),
  locale: optionalText(5),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = wholesaleSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid submission." }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not configured");
    return NextResponse.json({ error: "Email service is not configured." }, { status: 500 });
  }

  const data = parsed.data;
  const isInquiry = Boolean(
    data.contactName || data.country || data.businessType || data.interests.length || data.volume || data.message,
  );
  const rows: [string, string][] = [
    ["Business name", data.businessName],
    ["Contact", data.contactName],
    ["Work email", data.workEmail],
    ["Country / market", data.country],
    ["Business type", data.businessType],
    ["Interested in", data.interests.join(", ")],
    ["Volume per order", data.volume],
    ["WeChat / WhatsApp / Zalo", data.messenger],
    ["Page language", data.locale],
  ];
  const text = [
    isInquiry ? "New export / wholesale inquiry" : "New wholesale sample kit request",
    "",
    ...rows.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`),
    data.message ? `\nMessage:\n${data.message}` : "",
  ].join("\n");
  const resend = new Resend(apiKey);

  const { error } = await resend.emails.send({
    from: emailFrom("Maison Coffee Wholesale", "wholesale"),
    to: CONTACT_EMAIL,
    replyTo: data.workEmail,
    subject: isInquiry
      ? `Export inquiry — ${data.businessName}${data.country ? ` (${data.country})` : ""}`
      : `Sample kit request — ${data.businessName}`,
    text,
  });

  if (error) {
    console.error("Resend error", error);
    return NextResponse.json({ error: "Could not send your request." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
