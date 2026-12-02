import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, isValidSession } from "@/lib/erp/auth";
import { AdminShell } from "@/components/erp/AdminShell";
import { dbConfigured } from "@/lib/erp/db";

export default async function ErpLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  if (!(await isValidSession(cookieStore.get(SESSION_COOKIE)?.value))) redirect("/admin/login");
  return <AdminShell mode={dbConfigured() ? "remote" : "local"}>{children}</AdminShell>;
}
