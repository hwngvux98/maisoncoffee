import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { OrdersView } from "@/components/erp/views/OrdersView";

export const metadata: Metadata = { title: "Đơn hàng" };

export default async function Page() {
  if (!(await canAccess("orders"))) return <NoAccess />;
  return <OrdersView />;
}
