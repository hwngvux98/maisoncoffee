import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { WebProductEditor } from "@/components/erp/views/WebsiteView";

export const metadata: Metadata = { title: "Sửa sản phẩm website" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  if (!(await canAccess("website"))) return <NoAccess />;
  const { id } = await params;
  const { from } = await searchParams;
  return <WebProductEditor key={`${id}:${from ?? ""}`} id={id} copyFrom={typeof from === "string" ? from : undefined} />;
}
