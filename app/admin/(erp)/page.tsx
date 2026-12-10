import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { DashboardView } from "@/components/erp/views/DashboardView";

export const metadata: Metadata = { title: "Tổng quan" };

export default async function Page() {
  if (!(await canAccess("dashboard"))) return <NoAccess />;
  return <DashboardView />;
}
