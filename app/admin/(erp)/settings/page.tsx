import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { SettingsView } from "@/components/erp/views/SettingsView";

export const metadata: Metadata = { title: "Cài đặt" };

export default async function Page() {
  if (!(await canAccess("settings"))) return <NoAccess />;
  return <SettingsView />;
}
