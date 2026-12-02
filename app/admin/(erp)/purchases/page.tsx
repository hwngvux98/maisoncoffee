import type { Metadata } from "next";
import { PurchasesView } from "@/components/erp/views/PurchasesView";

export const metadata: Metadata = { title: "Mua hàng" };

export default function Page() {
  return <PurchasesView />;
}
