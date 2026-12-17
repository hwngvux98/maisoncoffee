"use client";

import { useActionState } from "react";
import Link from "next/link";
import { changePassword, type PasswordState } from "@/app/admin/actions";
import { canView, ROLES, type Role, type Section } from "@/lib/erp/permissions";
import { Button, Card, PageHeader, inputClass } from "../ui";

const SECTION_LABELS: Record<Exclude<Section, "account">, string> = {
  dashboard: "Tổng quan",
  orders: "Đơn hàng",
  customers: "Khách hàng",
  inventory: "Kho",
  production: "Sản xuất & QC",
  purchases: "Mua hàng",
  finance: "Tài chính",
  accounting: "Kế toán",
  claims: "Đề nghị thanh toán",
  settings: "Cài đặt",
  website: "Website",
};

export function AccountView({ name, email, role, legacy, database }: { name: string; email: string; role: Role; legacy: boolean; database: boolean }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, { error: null, done: false });
  return (
    <>
      <PageHeader title="Tài khoản của tôi" subtitle="Thông tin đăng nhập, vai trò và mật khẩu." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Thông tin">
          <dl className="grid grid-cols-[120px_1fr] gap-y-2 p-4 text-sm">
            <dt className="text-ink-500">Họ tên</dt>
            <dd>{name}</dd>
            <dt className="text-ink-500">Email</dt>
            <dd>{email || "—"}</dd>
            <dt className="text-ink-500">Vai trò</dt>
            <dd>
              <strong>{ROLES[role].label}</strong>
              <span className="block text-ink-500">{ROLES[role].description}</span>
            </dd>
            <dt className="text-ink-500">Được xem</dt>
            <dd>{Object.entries(SECTION_LABELS).filter(([s]) => canView(role, s as Section)).map(([, l]) => l).join(" · ")}</dd>
          </dl>
          {legacy && (
            <p className="mx-4 mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Bạn đang đăng nhập bằng <strong>mật khẩu quản trị chung</strong>.{" "}
              {database ? (
                <>
                  Hãy vào <Link href="/admin/settings" className="underline">Cài đặt → Người dùng</Link> tạo tài khoản Quản trị cho chính
                  mình và cho từng nhân viên. Khi đã có tài khoản Quản trị, mật khẩu chung sẽ tự ngừng hoạt động.
                </>
              ) : (
                "Tài khoản riêng cho từng người cần database dùng chung (DATABASE_URL)."
              )}
            </p>
          )}
        </Card>
        {!legacy && (
          <Card title="Đổi mật khẩu">
            <form action={action} className="grid gap-3 p-4 text-sm">
              <label className="grid gap-1">
                <span className="text-[13px] font-medium text-ink-700">Mật khẩu hiện tại</span>
                <input name="current" type="password" autoComplete="current-password" required className={inputClass} />
              </label>
              <label className="grid gap-1">
                <span className="text-[13px] font-medium text-ink-700">Mật khẩu mới (ít nhất 8 ký tự)</span>
                <input name="next" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
              </label>
              <label className="grid gap-1">
                <span className="text-[13px] font-medium text-ink-700">Nhập lại mật khẩu mới</span>
                <input name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
              </label>
              {state.error && <p role="alert" className="text-flag-red">{state.error}</p>}
              {state.done && <p role="status" className="text-green-700">Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.</p>}
              <div>
                <Button type="submit" variant="primary" disabled={pending}>{pending ? "Đang lưu…" : "Đổi mật khẩu"}</Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
