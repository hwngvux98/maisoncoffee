import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { WebsiteView } from "@/components/erp/views/WebsiteView";

export const metadata: Metadata = { title: "Sản phẩm trên website" };

export default async function Page() {
  if (!(await canAccess("website"))) return <NoAccess />;
  return <WebsiteView />;
}
