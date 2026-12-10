import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { PurchasesView } from "@/components/erp/views/PurchasesView";

export const metadata: Metadata = { title: "Mua hàng" };

export default async function Page() {
  if (!(await canAccess("purchases"))) return <NoAccess />;
  return <PurchasesView />;
}
