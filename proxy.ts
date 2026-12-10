import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, USER_TOKEN_PREFIX, isValidSession } from "@/lib/erp/auth";

/**
 * Optimistic gate for the ERP: no session cookie, no ERP pages. Per-user
 * tokens are verified against the database by the pages and server actions
 * themselves (lib/erp/session.ts); shared-password cookies are checked here.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/admin/login")) return NextResponse.next();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const ok = token ? token.startsWith(USER_TOKEN_PREFIX) || (await isValidSession(token)) : false;
  if (!ok) {
    const url = new URL("/admin/login", request.url);
    if (pathname !== "/admin") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
