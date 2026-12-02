import type { Metadata } from "next";
import { OrderDetailView } from "@/components/erp/views/OrderDetailView";

export const metadata: Metadata = { title: "Chi tiết đơn hàng" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const [{ id }, { edit }] = await Promise.all([params, searchParams]);
  return <OrderDetailView key={`${id}-${edit ?? ""}`} id={id} edit={edit === "1"} />;
}
