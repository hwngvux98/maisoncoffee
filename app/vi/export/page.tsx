import type { Metadata } from "next";
import { ExportView } from "@/components/export/ExportView";
import { getExportCopy } from "@/lib/export-copy";

const copy = getExportCopy("vi");

export const metadata: Metadata = {
  title: copy.meta.title,
  description: copy.meta.description,
  alternates: {
    canonical: "/vi/export",
    languages: {
      en: "/export",
      vi: "/vi/export",
      zh: "/zh/export",
      "x-default": "/export",
    },
  },
};

export default function Page() {
  return <ExportView locale="vi" />;
}
