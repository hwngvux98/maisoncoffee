"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import { login, type LoginState } from "@/app/admin/actions";
import { inputClass } from "./ui";

/**
 * `accounts`: staff accounts exist, sign in with email + password.
 * `shared`: the shared ADMIN_PASSWORD still works (first setup, recovery or no database).
 */
export function LoginForm({ next, accounts, shared }: { next: string; accounts: boolean; shared: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { error: null });
  const [mode, setMode] = useState<"user" | "legacy">(accounts ? "user" : "legacy");
  // Controlled so React's post-action form reset doesn't wipe them after a wrong password.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const label = "mb-1 block text-[13px] font-medium text-ink-700";
  return (
    <form action={action} className="w-full max-w-sm rounded-2xl border border-line bg-white p-7 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <Image src="/assets/logo-maison-green.png" alt="" width={40} height={40} className="h-10 w-10 object-contain" />
        <div>
          <h1 className="font-display text-xl text-green-900">Maison ERP</h1>
          <p className="text-sm text-ink-500">Hệ thống quản trị vận hành</p>
        </div>
      </div>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="mode" value={mode} />
      {mode === "user" ? (
        <>
          <label htmlFor="email" className={label}>Email</label>
          <input id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus className={`${inputClass} mb-3`} />
          <label htmlFor="password" className={label}>Mật khẩu</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
        </>
      ) : (
        <>
          {accounts && <p className="mb-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">Chế độ khôi phục: đăng nhập với quyền Quản trị bằng mật khẩu chung.</p>}
          {!accounts && shared && (
            <p className="mb-3 rounded-lg bg-cream-050 p-2.5 text-xs text-ink-700">
              Lần đầu sử dụng: đăng nhập bằng mật khẩu quản trị, rồi vào <strong>Cài đặt → Người dùng</strong> tạo tài khoản riêng cho từng người.
            </p>
          )}
          <label htmlFor="name" className={label}>Tên của bạn</label>
          <input id="name" name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required autoFocus maxLength={60} placeholder="VD: Hưng – quản lý" className={`${inputClass} mb-3`} />
          <label htmlFor="password" className={label}>Mật khẩu quản trị</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
        </>
      )}
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-flag-red">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="mt-5 h-10 w-full rounded-lg bg-green-700 text-sm font-medium text-cream-050 hover:bg-green-800 disabled:opacity-60"
      >
        {pending ? "Đang đăng nhập…" : "Đăng nhập"}
      </button>
      {accounts && shared && (
        <button type="button" onClick={() => setMode(mode === "user" ? "legacy" : "user")} className="mt-3 w-full text-center text-xs text-ink-500 underline">
          {mode === "user" ? "Dùng mật khẩu quản trị chung" : "Đăng nhập bằng email"}
        </button>
      )}
      {mode === "user" && <p className="mt-4 text-center text-xs text-ink-500">Quên mật khẩu? Nhờ Quản trị đặt lại trong Cài đặt → Người dùng.</p>}
    </form>
  );
}
