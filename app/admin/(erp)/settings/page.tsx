import type { Metadata } from "next";
import { SettingsView } from "@/components/erp/views/SettingsView";

export const metadata: Metadata = { title: "Cài đặt" };

export default function Page() {
  return <SettingsView />;
}
