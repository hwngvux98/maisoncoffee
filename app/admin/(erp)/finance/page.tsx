import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { FinanceView } from "@/components/erp/views/FinanceView";

export const metadata: Metadata = { title: "Tài chính" };

export default async function Page() {
  if (!(await canAccess("finance"))) return <NoAccess />;
  return <FinanceView />;
}
