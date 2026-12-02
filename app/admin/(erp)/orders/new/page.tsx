import type { Metadata } from "next";
import { OrderFormView } from "@/components/erp/views/OrderFormView";

export const metadata: Metadata = { title: "Tạo đơn hàng" };

export default function Page() {
  return <OrderFormView />;
}
