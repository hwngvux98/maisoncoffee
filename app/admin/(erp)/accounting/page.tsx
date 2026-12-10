import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { AccountingView } from "@/components/erp/views/AccountingView";

export const metadata: Metadata = { title: "Kế toán" };

export default async function Page() {
  if (!(await canAccess("accounting"))) return <NoAccess />;
  return <AccountingView />;
}
