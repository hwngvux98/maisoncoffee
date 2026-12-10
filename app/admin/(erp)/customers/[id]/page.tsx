import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { CustomerDetailView } from "@/components/erp/views/CustomersView";

export const metadata: Metadata = { title: "Chi tiết khách hàng" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!(await canAccess("customers"))) return <NoAccess />;
  const { id } = await params;
  return <CustomerDetailView id={id} />;
}
