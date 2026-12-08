export const SITE_NAME = "Maison Coffee";
export const CONTACT_EMAIL = "hungvu@maisoncoffeevn.com";
export const INSTAGRAM_URL = "https://www.instagram.com/maisoncoffeevn";
export const INSTAGRAM_DM_URL = "https://ig.me/m/maisoncoffeevn";

export const ZALO_URL = "https://zalo.me/84354279988";
export const WHATSAPP_URL = "https://wa.me/84354279988";
export const WECHAT_QR_IMAGE = "/assets/wechat-qr.jpg";

// Overridable via NEXT_PUBLIC_SITE_URL (see deployment notes).
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://maisoncoffeevn.com";

// Domain the site's emails are sent from. It must be verified in Resend
// (resend.com/domains) or every send fails. Override with RESEND_FROM_DOMAIN.
export const EMAIL_FROM_DOMAIN =
  process.env.RESEND_FROM_DOMAIN ?? "maisoncoffeevn.com";

export function emailFrom(name: string, localPart: string): string {
  return `${name} <${localPart}@${EMAIL_FROM_DOMAIN}>`;
}
