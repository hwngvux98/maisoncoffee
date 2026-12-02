import type { Metadata } from "next";
import { InventoryView } from "@/components/erp/views/InventoryView";

export const metadata: Metadata = { title: "Kho & sản xuất" };

export default function Page() {
  return <InventoryView />;
}
