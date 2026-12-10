import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { ProductionView } from "@/components/erp/views/ProductionView";

export const metadata: Metadata = { title: "Sản xuất & QC" };

export default async function Page() {
  if (!(await canAccess("production"))) return <NoAccess />;
  return <ProductionView />;
}
