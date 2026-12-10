import type { ReactNode } from "react";
import { AdminShell } from "@/components/erp/AdminShell";
import { dbConfigured } from "@/lib/erp/db";
import { requireUser } from "@/lib/erp/session";

export default async function ErpLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <AdminShell mode={dbConfigured() ? "remote" : "local"} user={{ name: user.name, email: user.email, role: user.role, legacy: user.legacy }}>
      {children}
    </AdminShell>
  );
}
