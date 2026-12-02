import type { Metadata } from "next";
import { CustomerDetailView } from "@/components/erp/views/CustomersView";

export const metadata: Metadata = { title: "Chi tiết khách hàng" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomerDetailView id={id} />;
}
