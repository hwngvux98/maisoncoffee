import type { Metadata } from "next";
import { LoginForm } from "@/components/erp/LoginForm";
import { dbConfigured } from "@/lib/erp/db";
import { legacyLoginAllowed } from "@/lib/erp/session";
import { hasActiveUsers } from "@/lib/erp/users";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  let accounts = false;
  let shared = true;
  try {
    accounts = dbConfigured() && (await hasActiveUsers());
    shared = await legacyLoginAllowed();
  } catch (e) {
    // Database unreachable: still render the form so the error shows on submit.
    console.error("[erp] login page could not reach the database", e);
    accounts = dbConfigured();
  }
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <LoginForm next={next ?? "/admin"} accounts={accounts} shared={shared} />
    </main>
  );
}
