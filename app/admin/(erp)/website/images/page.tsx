import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { SiteImagesView } from "@/components/erp/views/SiteImagesView";

export const metadata: Metadata = { title: "Ảnh các trang" };

export default async function Page() {
  if (!(await canAccess("website"))) return <NoAccess />;
  return <SiteImagesView />;
}
