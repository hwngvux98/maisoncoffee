import type { Metadata } from "next";
import { OrdersView } from "@/components/erp/views/OrdersView";

export const metadata: Metadata = { title: "Đơn hàng" };

export default function Page() {
  return <OrdersView />;
}
