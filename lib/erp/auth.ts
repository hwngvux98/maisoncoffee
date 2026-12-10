/**
 * Session cookie basics, safe for Proxy and Node.
 *
 * Staff sign in with their own account (lib/erp/users.ts): the cookie then
 * holds "u.<random token>", checked against erp_sessions on the server.
 *
 * The shared ADMIN_PASSWORD is only a bootstrap/recovery door (see
 * lib/erp/session.ts#legacyLoginAllowed): its cookie holds an HMAC derived
 * from the password, so changing the password signs those sessions out.
 */
export const SESSION_COOKIE = "maison_erp_session";

/** Prefix of per-user session tokens (as opposed to the shared-password HMAC). */
export const USER_TOKEN_PREFIX = "u.";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

/** Dev-only fallback so `npm run dev` works without setup. Never used in production. */
const DEV_FALLBACK_PASSWORD = "maison-admin";

export function adminPassword(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (pw) return pw;
  return process.env.NODE_ENV === "production" ? null : DEV_FALLBACK_PASSWORD;
}

export async function sessionToken(password: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("maison-erp-session-v1"));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function isValidSession(cookieValue: string | undefined): Promise<boolean> {
  const pw = adminPassword();
  if (!pw || !cookieValue) return false;
  return safeEqual(cookieValue, await sessionToken(pw));
}

/** Display name typed at a shared-password login, used to attribute changes in the activity log. */
export const USER_COOKIE = "maison_erp_user";

export function cleanUserName(raw: string): string {
  return raw.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60);
}
