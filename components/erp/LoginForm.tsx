"use client";

import { useActionState } from "react";
import Image from "next/image";
import { login, type LoginState } from "@/app/admin/actions";
import { inputClass } from "./ui";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { error: null });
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
      <label htmlFor="password" className="mb-1 block text-[13px] font-medium text-ink-700">
        Mật khẩu quản trị
      </label>
      <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus className={inputClass} />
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
    </form>
  );
}
