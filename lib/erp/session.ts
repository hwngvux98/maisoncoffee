import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, USER_COOKIE, USER_TOKEN_PREFIX, adminPassword, isValidSession } from "./auth";
import { dbConfigured, type Actor } from "./db";
import { canView, type Role, type Section } from "./permissions";
import { countActiveAdmins, sessionUser } from "./users";

/**
 * Data access layer for "who is signed in". Every ERP page and server action
 * calls into this; the Proxy only does an optimistic cookie check.
 */

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Signed in with the shared ADMIN_PASSWORD (bootstrap / recovery). */
  legacy: boolean;
}

/**
 * The shared ADMIN_PASSWORD signs in as an administrator only while there is
 * no active administrator account (first setup), when the ERP runs without a
 * database, or when ADMIN_RECOVERY=1 is set to recover a lost admin account.
 */
export const legacyLoginAllowed = cache(async (): Promise<boolean> => {
  if (!adminPassword()) return false;
  if (!dbConfigured()) return true;
  if (process.env.ADMIN_RECOVERY === "1") return true;
  return (await countActiveAdmins()) === 0;
});

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  if (token.startsWith(USER_TOKEN_PREFIX)) {
    if (!dbConfigured()) return null;
    const u = await sessionUser(token);
    return u ? { id: u.id, name: u.name, email: u.email, role: u.role, legacy: false } : null;
  }
  if (!(await isValidSession(token)) || !(await legacyLoginAllowed())) return null;
  let name = "";
  try {
    name = decodeURIComponent(store.get(USER_COOKIE)?.value ?? "");
  } catch {
    name = "";
  }
  return { id: "legacy", name: name || "Quản trị", email: "", role: "admin", legacy: true };
});

/** For pages and layouts: the signed-in user, or a redirect to the login page. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  return user;
}

/** For pages: whether the signed-in user may open this section (redirects to login if nobody is). */
export async function canAccess(section: Section): Promise<boolean> {
  return canView((await requireUser()).role, section);
}

export function actorOf(user: SessionUser): Actor {
  return {
    id: user.legacy ? undefined : user.id,
    name: user.legacy ? `${user.name} (mật khẩu chung)` : user.name,
    role: user.role,
  };
}
