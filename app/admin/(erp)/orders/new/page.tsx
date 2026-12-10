import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { OrderFormView } from "@/components/erp/views/OrderFormView";

export const metadata: Metadata = { title: "Tạo đơn hàng" };

export default async function Page() {
  if (!(await canAccess("orders"))) return <NoAccess />;
  return <OrderFormView />;
}
