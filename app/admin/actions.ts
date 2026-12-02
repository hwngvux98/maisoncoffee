"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  USER_COOKIE,
  adminPassword,
  cleanUserName,
  safeEqual,
  sessionToken,
} from "@/lib/erp/auth";

export interface LoginState {
  error: string | null;
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const pw = adminPassword();
  const name = cleanUserName(String(formData.get("name") ?? ""));
  if (!pw) return { error: "Máy chủ chưa cấu hình ADMIN_PASSWORD." };
  const input = String(formData.get("password") ?? "");
  // Compare HMACs so the comparison is constant-length.
  const [a, b] = await Promise.all([sessionToken(input), sessionToken(pw)]);
  if (!input || !safeEqual(a, b)) return { error: "Mật khẩu không đúng." };
  if (!name) return { error: "Vui lòng nhập tên của bạn." };

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, b, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    maxAge: SESSION_MAX_AGE,
  });
  cookieStore.set(USER_COOKIE, encodeURIComponent(name), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    maxAge: SESSION_MAX_AGE,
  });
  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", { path: "/admin", maxAge: 0 });
  cookieStore.set(USER_COOKIE, "", { path: "/admin", maxAge: 0 });
  redirect("/admin/login");
}
