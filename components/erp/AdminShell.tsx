"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Cloud,
  HardDrive,
  RefreshCw,
  ExternalLink,
  Factory,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserRound,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  Warehouse,
  X, Globe, ReceiptText } from "lucide-react";
import { initErp, syncErp, useErp, type ErpMode, type ErpUser } from "@/lib/erp/store";
import { canView, ROLES, type Section } from "@/lib/erp/permissions";
import { logout } from "@/app/admin/actions";
import { Toaster, cx } from "./ui";

const NAV: { href: string; label: string; icon: typeof LayoutDashboard; section: Section }[] = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard, section: "dashboard" },
  { href: "/admin/orders", label: "Đơn hàng", icon: ShoppingCart, section: "orders" },
  { href: "/admin/customers", label: "Khách hàng", icon: Users, section: "customers" },
  { href: "/admin/inventory", label: "Kho", icon: Warehouse, section: "inventory" },
  { href: "/admin/production", label: "Sản xuất & QC", icon: Factory, section: "production" },
  { href: "/admin/purchases", label: "Mua hàng", icon: Truck, section: "purchases" },
  { href: "/admin/finance", label: "Tài chính", icon: Wallet, section: "finance" },
  { href: "/admin/accounting", label: "Kế toán", icon: BookOpen, section: "accounting" },
  { href: "/admin/claims", label: "Đề nghị thanh toán", icon: ReceiptText, section: "claims" },
  { href: "/admin/website", label: "Website", icon: Globe, section: "website" },
  { href: "/admin/settings", label: "Cài đặt", icon: Settings, section: "settings" },
];

const POLL_MS = 15_000;

export function AdminShell({ children, mode, user }: { children: ReactNode; mode: ErpMode; user: ErpUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const hydrated = useErp((s) => s.hydrated);
  const hasData = useErp((s) => s.data !== null);

  const loadError = useErp((s) => s.loadError);

  useEffect(() => {
    void initErp(mode, user);
    if (mode !== "remote") return;
    // Pick up other users' changes: poll while visible, and on focus.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void syncErp();
    }, POLL_MS);
    const onFocus = () => void syncErp();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
    // The user object is rebuilt on every server render; its fields are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, user.role, user.email, user.name]);

  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  const newWebOrders = useErp((s) => s.data?.orders.filter((o) => o.channel === "website" && o.status === "draft").length ?? 0);
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 px-3 py-4">
      {NAV.filter((n) => canView(user.role, n.section)).map(({ href, label, icon: Icon }) => (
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
          {href === "/admin/orders" && newWebOrders > 0 && (
            <span className="ml-auto rounded-full bg-gold-500 px-2 py-0.5 text-[11px] font-semibold text-ink-900" title="Đơn website chờ xác nhận">
              {newWebOrders}
            </span>
          )}
        </Link>
      ))}
      <div className="mt-auto space-y-0.5 border-t border-white/10 pt-3">
        <SyncStatus />
        <Link
          href="/admin/account"
          className={cx(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
            isActive("/admin/account") ? "bg-cream-050 text-green-900" : "text-cream-100/85 hover:bg-white/10 hover:text-cream-050"
          )}
        >
          <UserRound size={18} strokeWidth={1.8} />
          <span className="min-w-0 leading-tight">
            <span className="block truncate">{user.name}</span>
            <span className="block text-[11px] opacity-70">{ROLES[user.role].label}</span>
          </span>
        </Link>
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
        {hydrated && hasData ? (
          children
        ) : loadError ? (
          <div className="mx-auto max-w-md py-24 text-center text-sm">
            <p className="mb-3 text-flag-red">{loadError}</p>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={() => void initErp(mode, user)} className="rounded-lg border border-line-strong bg-white px-4 py-2 font-medium">Thử lại</button>
              <Link href="/admin/login" className="rounded-lg bg-green-700 px-4 py-2 font-medium text-cream-050">Đăng nhập lại</Link>
            </div>
          </div>
        ) : (
          <div className="py-24 text-center text-sm text-ink-500">Đang tải dữ liệu…</div>
        )}
      </main>
      <Toaster />
    </div>
  );
}

function SyncStatus() {
  const mode = useErp((s) => s.mode);
  const saving = useErp((s) => s.saving);
  if (mode === "local") {
    return (
      <Link href="/admin/settings" className="mb-2 flex items-center gap-2 rounded-lg bg-gold-500/15 px-3 py-2 text-xs text-gold-300 hover:bg-gold-500/25">
        <HardDrive size={15} /> Chỉ lưu trên trình duyệt này
      </Link>
    );
  }
  return (
    <p className="mb-2 flex items-center gap-2 px-3 py-1 text-xs text-cream-100/70" aria-live="polite">
      {saving ? <RefreshCw size={15} className="animate-spin" /> : <Cloud size={15} />}
      {saving ? "Đang lưu…" : "Dữ liệu dùng chung · đã đồng bộ"}
    </p>
  );
}
