import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Maison ERP", template: "%s · Maison ERP" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <div lang="vi" className="min-h-screen bg-[#f7f5ee] text-ink-900">{children}</div>;
}
