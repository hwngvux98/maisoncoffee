import type { Metadata } from "next";
import { CustomersView } from "@/components/erp/views/CustomersView";

export const metadata: Metadata = { title: "Khách hàng" };

export default function Page() {
  return <CustomersView />;
}
