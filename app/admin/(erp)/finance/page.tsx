import type { Metadata } from "next";
import { FinanceView } from "@/components/erp/views/FinanceView";

export const metadata: Metadata = { title: "Tài chính" };

export default function Page() {
  return <FinanceView />;
}
