import type { Metadata } from "next";
import { NoAccess } from "@/components/erp/NoAccess";
import { canAccess } from "@/lib/erp/session";
import { StatementView } from "@/components/erp/views/StatementView";

export const metadata: Metadata = { title: "Đối chiếu công nợ" };

export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string; id?: string }> }) {
  if (!(await canAccess("finance"))) return <NoAccess />;
  const { kind, id } = await searchParams;
  return <StatementView key={`${kind}-${id}`} kind={kind === "ap" ? "ap" : "ar"} id={id ?? ""} />;
}
