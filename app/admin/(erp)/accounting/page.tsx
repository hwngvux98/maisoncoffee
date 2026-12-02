import type { Metadata } from "next";
import { AccountingView } from "@/components/erp/views/AccountingView";

export const metadata: Metadata = { title: "Kế toán" };

export default function Page() {
  return <AccountingView />;
}
