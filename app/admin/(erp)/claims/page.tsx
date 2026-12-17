import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { ClaimsView } from "@/components/erp/views/ClaimsView";

export const metadata: Metadata = { title: "Đề nghị thanh toán" };

export default async function Page() {
  if (!(await canAccess("claims"))) return <NoAccess />;
  return <ClaimsView />;
}
