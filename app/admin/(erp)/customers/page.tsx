import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { CustomersView } from "@/components/erp/views/CustomersView";

export const metadata: Metadata = { title: "Khách hàng" };

export default async function Page() {
  if (!(await canAccess("customers"))) return <NoAccess />;
  return <CustomersView />;
}
