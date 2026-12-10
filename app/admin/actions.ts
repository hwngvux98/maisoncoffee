"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  USER_COOKIE,
  USER_TOKEN_PREFIX,
  adminPassword,
  cleanUserName,
  safeEqual,
  sessionToken,
} from "@/lib/erp/auth";
import { dbConfigured, logEvent } from "@/lib/erp/db";
import { actorOf, getSessionUser, legacyLoginAllowed } from "@/lib/erp/session";
import { changeOwnPassword, endSession, login as userLogin } from "@/lib/erp/users";

export interface LoginState {
  error: string | null;
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/admin",
  maxAge: SESSION_MAX_AGE,
};

function safeNext(raw: FormDataEntryValue | null): string {
  const next = String(raw ?? "");
  return next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const mode = formData.get("mode") === "legacy" ? "legacy" : "user";
  const password = String(formData.get("password") ?? "");
  const cookieStore = await cookies();

  if (mode === "user") {
    if (!dbConfigured()) return { error: "Tài khoản riêng cần database (DATABASE_URL). Hãy dùng mật khẩu quản trị." };
    const email = String(formData.get("email") ?? "");
    if (!email || !password) return { error: "Vui lòng nhập email và mật khẩu." };
    const r = await userLogin(email, password);
    if (!r.ok) return { error: r.error };
    cookieStore.set(SESSION_COOKIE, r.token, cookieOptions);
    cookieStore.set(USER_COOKIE, "", { path: "/admin", maxAge: 0 });
    await logEvent({ id: r.user.id, name: r.user.name, role: r.user.role }, "login", "Đăng nhập");
    redirect(safeNext(formData.get("next")));
  }

  // Shared ADMIN_PASSWORD: first setup / recovery only.
  const pw = adminPassword();
  if (!pw) return { error: "Máy chủ chưa cấu hình ADMIN_PASSWORD." };
  if (!(await legacyLoginAllowed()))
    return { error: "Hệ thống đã có tài khoản Quản trị: hãy đăng nhập bằng email và mật khẩu của bạn." };
  const name = cleanUserName(String(formData.get("name") ?? ""));
  // Compare HMACs so the comparison is constant-length.
  const [a, b] = await Promise.all([sessionToken(password), sessionToken(pw)]);
  if (!password || !safeEqual(a, b)) return { error: "Mật khẩu không đúng." };
  if (!name) return { error: "Vui lòng nhập tên của bạn." };
  cookieStore.set(SESSION_COOKIE, b, cookieOptions);
  cookieStore.set(USER_COOKIE, encodeURIComponent(name), cookieOptions);
  if (dbConfigured()) await logEvent({ name: `${name} (mật khẩu chung)`, role: "admin" }, "login", "Đăng nhập bằng mật khẩu chung");
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token?.startsWith(USER_TOKEN_PREFIX) && dbConfigured()) await endSession(token);
  cookieStore.set(SESSION_COOKIE, "", { path: "/admin", maxAge: 0 });
  cookieStore.set(USER_COOKIE, "", { path: "/admin", maxAge: 0 });
  redirect("/admin/login");
}

export interface PasswordState {
  error: string | null;
  done: boolean;
}

export async function changePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const user = await getSessionUser();
  if (!user) return { error: "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.", done: false };
  if (user.legacy) return { error: "Đăng nhập bằng mật khẩu chung không có mật khẩu riêng để đổi.", done: false };
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  if (next !== String(formData.get("confirm") ?? "")) return { error: "Mật khẩu nhập lại không khớp.", done: false };
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  const error = await changeOwnPassword(user.id, current, next, token);
  if (error) return { error, done: false };
  await logEvent(actorOf(user), "password", "Đổi mật khẩu");
  return { error: null, done: true };
}
