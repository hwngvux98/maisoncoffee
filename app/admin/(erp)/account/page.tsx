import type { Metadata } from "next";
import { AccountView } from "@/components/erp/views/AccountView";
import { dbConfigured } from "@/lib/erp/db";
import { requireUser } from "@/lib/erp/session";

export const metadata: Metadata = { title: "Tài khoản của tôi" };

export default async function Page() {
  const user = await requireUser();
  return <AccountView name={user.name} email={user.email} role={user.role} legacy={user.legacy} database={dbConfigured()} />;
}
