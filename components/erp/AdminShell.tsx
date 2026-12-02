"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  Warehouse,
  X,
} from "lucide-react";
import { useErp } from "@/lib/erp/store";
import { logout } from "@/app/admin/actions";
import { Toaster, cx } from "./ui";

const NAV = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Đơn hàng", icon: ShoppingCart },
  { href: "/admin/customers", label: "Khách hàng", icon: Users },
  { href: "/admin/inventory", label: "Kho & sản xuất", icon: Warehouse },
  { href: "/admin/purchases", label: "Mua hàng", icon: Truck },
  { href: "/admin/finance", label: "Tài chính", icon: Wallet },
  { href: "/admin/accounting", label: "Kế toán", icon: BookOpen },
  { href: "/admin/settings", label: "Cài đặt", icon: Settings },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const hydrated = useErp((s) => s.hydrated);
  const hasData = useErp((s) => s.data !== null);

  useEffect(() => {
    const done = () => {
      const s = useErp.getState();
      if (!s.data) s.loadDemo();
      s.setHydrated();
    };
    const result = useErp.persist.rehydrate();
    if (result instanceof Promise) result.then(done);
    else done();
  }, []);

  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 px-3 py-4">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={cx(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive(href) ? "bg-cream-050 text-green-900" : "text-cream-100/85 hover:bg-white/10 hover:text-cream-050"
          )}
        >
          <Icon size={18} strokeWidth={1.8} />
          {label}
        </Link>
      ))}
      <div className="mt-auto space-y-0.5 border-t border-white/10 pt-3">
        <Link href="/" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-cream-100/70 hover:bg-white/10 hover:text-cream-050">
          <ExternalLink size={18} strokeWidth={1.8} />
          Xem website
        </Link>
        <form action={logout}>
          <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-cream-100/70 hover:bg-white/10 hover:text-cream-050">
            <LogOut size={18} strokeWidth={1.8} />
            Đăng xuất
          </button>
        </form>
      </div>
    </nav>
  );

  const brand = (
    <Link href="/admin" className="flex items-center gap-2.5 px-5 py-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream-050">
        <Image src="/assets/logo-maison-green.png" alt="" width={28} height={28} className="h-7 w-7 object-contain" />
      </span>
      <span className="leading-tight">
        <span className="block font-display text-[17px] text-cream-050">Maison Coffee</span>
        <span className="block text-[11px] uppercase tracking-[0.14em] text-gold-300">ERP vận hành</span>
      </span>
    </Link>
  );

  return (
    <div className="min-h-screen lg:pl-60 print:pl-0">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 print:hidden! flex-col bg-green-900 lg:flex">
        {brand}
        {nav}
      </aside>

      <header className="sticky top-0 z-30 print:hidden flex items-center justify-between border-b border-line bg-green-900 px-4 py-2 lg:hidden">
        <Link href="/admin" className="font-display text-lg text-cream-050">
          Maison ERP
        </Link>
        <button type="button" onClick={() => setOpen(true)} className="rounded-md p-2 text-cream-050" aria-label="Mở menu">
          <Menu size={22} />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-green-900" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pr-3">
              {brand}
              <button type="button" onClick={() => setOpen(false)} className="p-2 text-cream-050" aria-label="Đóng menu">
                <X size={20} />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        {hydrated && hasData ? children : <div className="py-24 text-center text-sm text-ink-500">Đang tải dữ liệu…</div>}
      </main>
      <Toaster />
    </div>
  );
}
