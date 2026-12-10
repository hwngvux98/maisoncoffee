import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { ensureSchema, sql } from "./db";
import { hashPassword, passwordProblem, verifyPassword } from "./password";
import { isRole, type Role } from "./permissions";

/**
 * Staff accounts and their sign-in sessions (PostgreSQL). A session cookie
 * holds a random token; only its SHA-256 is stored, so a database leak does
 * not hand out live sessions.
 */

export const SESSION_DAYS = 7;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export interface UserInfo {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  active: boolean;
  password_hash: string;
  failed_logins: number;
  locked_until: Date | null;
  created_at: Date;
  last_login_at: Date | null;
}

function toInfo(r: UserRow): UserInfo {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    role: isRole(r.role) ? r.role : "sales",
    active: r.active,
    createdAt: r.created_at.toISOString(),
    lastLoginAt: r.last_login_at ? r.last_login_at.toISOString() : null,
  };
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function listUsers(): Promise<UserInfo[]> {
  await ensureSchema();
  const rows = await sql()<UserRow[]>`select * from erp_users order by active desc, created_at`;
  return rows.map(toInfo);
}

export async function countActiveAdmins(): Promise<number> {
  await ensureSchema();
  const [r] = await sql()<{ n: number }[]>`select count(*)::int as n from erp_users where active and role = 'admin'`;
  return r.n;
}

export async function hasActiveUsers(): Promise<boolean> {
  await ensureSchema();
  const [r] = await sql()<{ n: number }[]>`select count(*)::int as n from erp_users where active`;
  return r.n > 0;
}

export interface UserInput {
  id?: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  /** Required for a new user; for an existing one, set to change it. */
  password?: string;
}

export type SaveResult = { ok: true; user: UserInfo } | { ok: false; error: string };

export async function saveUser(input: UserInput, actingUserId: string | null): Promise<SaveResult> {
  await ensureSchema();
  const email = normalizeEmail(input.email);
  const name = input.name.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80);
  if (!name) return { ok: false, error: "Vui lòng nhập họ tên." };
  if (!EMAIL_RE.test(email) || email.length > 200) return { ok: false, error: "Email không hợp lệ." };
  if (!isRole(input.role)) return { ok: false, error: "Vai trò không hợp lệ." };
  if (input.password !== undefined && input.password !== "") {
    const problem = passwordProblem(input.password);
    if (problem) return { ok: false, error: problem };
  }

  return sql().begin(async (tx) => {
    // Serialize user changes so the "keep one admin" check cannot race.
    await tx`select pg_advisory_xact_lock(7240012)`;
    const [dup] = await tx<{ id: string }[]>`select id from erp_users where email = ${email}`;
    if (dup && dup.id !== input.id) return { ok: false as const, error: "Email này đã có tài khoản." };

    if (!input.id) {
      if (!input.password) return { ok: false as const, error: "Vui lòng đặt mật khẩu ban đầu." };
      const id = `usr_${randomBytes(8).toString("hex")}`;
      const hash = await hashPassword(input.password);
      const [row] = await tx<UserRow[]>`
        insert into erp_users (id, email, name, role, password_hash, active)
        values (${id}, ${email}, ${name}, ${input.role}, ${hash}, ${input.active})
        returning *`;
      return { ok: true as const, user: toInfo(row) };
    }

    const [existing] = await tx<UserRow[]>`select * from erp_users where id = ${input.id} for update`;
    if (!existing) return { ok: false as const, error: "Không tìm thấy người dùng." };
    const losesAdmin = existing.role === "admin" && existing.active && (input.role !== "admin" || !input.active);
    if (losesAdmin) {
      const [r] = await tx<{ n: number }[]>`select count(*)::int as n from erp_users where active and role = 'admin' and id <> ${input.id}`;
      if (r.n === 0) return { ok: false as const, error: "Phải luôn còn ít nhất một Quản trị đang hoạt động." };
    }
    if (input.id === actingUserId && !input.active) return { ok: false as const, error: "Không thể tự khóa tài khoản của chính mình." };
    const hash = input.password ? await hashPassword(input.password) : existing.password_hash;
    const [row] = await tx<UserRow[]>`
      update erp_users
      set email = ${email}, name = ${name}, role = ${input.role}, active = ${input.active}, password_hash = ${hash},
          failed_logins = case when ${Boolean(input.password)} then 0 else failed_logins end,
          locked_until  = case when ${Boolean(input.password)} then null else locked_until end
      where id = ${input.id}
      returning *`;
    // Deactivating, changing the role or resetting the password signs the user out everywhere.
    if (!input.active || input.password || input.role !== existing.role)
      await tx`delete from erp_sessions where user_id = ${input.id}`;
    return { ok: true as const, user: toInfo(row) };
  });
}

export type LoginResult = { ok: true; user: UserInfo; token: string } | { ok: false; error: string };

const BAD_LOGIN = "Email hoặc mật khẩu không đúng.";

export async function login(emailRaw: string, password: string): Promise<LoginResult> {
  await ensureSchema();
  const email = normalizeEmail(emailRaw);
  const [row] = await sql()<UserRow[]>`select * from erp_users where email = ${email}`;
  if (!row || !row.active) {
    // Same work as a real check, so timing does not reveal which emails exist.
    await verifyPassword(password, "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
    return { ok: false, error: BAD_LOGIN };
  }
  if (row.locked_until && row.locked_until > new Date())
    return { ok: false, error: `Tài khoản tạm khóa do nhập sai nhiều lần. Thử lại sau ${LOCK_MINUTES} phút hoặc nhờ Quản trị đặt lại mật khẩu.` };
  if (!(await verifyPassword(password, row.password_hash))) {
    await sql()`
      update erp_users
      set failed_logins = failed_logins + 1,
          locked_until = case when failed_logins + 1 >= ${MAX_FAILED} then now() + make_interval(mins => ${LOCK_MINUTES}) else locked_until end
      where id = ${row.id}`;
    return { ok: false, error: BAD_LOGIN };
  }
  const token = `u.${randomBytes(32).toString("base64url")}`;
  await sql().begin(async (tx) => {
    await tx`update erp_users set failed_logins = 0, locked_until = null, last_login_at = now() where id = ${row.id}`;
    await tx`delete from erp_sessions where expires_at < now()`;
    await tx`insert into erp_sessions (token_hash, user_id, expires_at)
             values (${hashToken(token)}, ${row.id}, now() + make_interval(days => ${SESSION_DAYS}))`;
  });
  return { ok: true, user: toInfo(row), token };
}

export async function sessionUser(token: string): Promise<UserInfo | null> {
  await ensureSchema();
  const [row] = await sql()<UserRow[]>`
    select u.* from erp_sessions s join erp_users u on u.id = s.user_id
    where s.token_hash = ${hashToken(token)} and s.expires_at > now() and u.active`;
  return row ? toInfo(row) : null;
}

export async function endSession(token: string): Promise<void> {
  await ensureSchema();
  await sql()`delete from erp_sessions where token_hash = ${hashToken(token)}`;
}

export async function changeOwnPassword(userId: string, current: string, next: string, keepToken: string): Promise<string | null> {
  await ensureSchema();
  const problem = passwordProblem(next);
  if (problem) return problem;
  const [row] = await sql()<UserRow[]>`select * from erp_users where id = ${userId} and active`;
  if (!row || !(await verifyPassword(current, row.password_hash))) return "Mật khẩu hiện tại không đúng.";
  const hash = await hashPassword(next);
  await sql().begin(async (tx) => {
    await tx`update erp_users set password_hash = ${hash} where id = ${userId}`;
    // Sign out every other device.
    await tx`delete from erp_sessions where user_id = ${userId} and token_hash <> ${hashToken(keepToken)}`;
  });
  return null;
}
