import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { InventoryView } from "@/components/erp/views/InventoryView";

export const metadata: Metadata = { title: "Kho & sản xuất" };

export default async function Page() {
  if (!(await canAccess("inventory"))) return <NoAccess />;
  return <InventoryView />;
}
