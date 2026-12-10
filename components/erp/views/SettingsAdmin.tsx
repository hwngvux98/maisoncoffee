"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Pencil, Plus, Unlock } from "lucide-react";
import { logout } from "@/app/admin/actions";
import { usersList, userSave } from "@/app/admin/erp-actions";
import { addDays, dateVN, endOfMonth, todayISO } from "@/lib/erp/format";
import { ROLE_LIST, ROLES, type Role } from "@/lib/erp/permissions";
import { useData, useErp, useRole } from "@/lib/erp/store";
import type { UserInfo } from "@/lib/erp/users";
import { Badge, Button, Card, Field, Modal, TableWrap, act, inputClass, td, th, toast, toastError } from "../ui";

/* ------------------------------------------------------------ period lock */

/** Close the books up to a date (accountant or admin; only admin can reopen). */
export function PeriodLockCard() {
  const data = useData();
  const role = useRole();
  const today = todayISO();
  // Default suggestion: the end of last month.
  const lastMonthEnd = addDays(`${today.slice(0, 8)}01`, -1);
  const [date, setDate] = useState(data.lockedThrough && data.lockedThrough > lastMonthEnd ? data.lockedThrough : lastMonthEnd);

  const lock = async () => {
    if (!confirm(`Khóa sổ đến hết ngày ${dateVN(date)}? Sau khi khóa, không ai tạo, sửa hay hủy được chứng từ có ngày từ ${dateVN(date)} trở về trước.`)) return;
    await act({ type: "setPeriodLock", date, today }, `Đã khóa sổ đến hết ${dateVN(date)}.`);
  };
  const unlock = async () => {
    if (!confirm("Mở khóa sổ toàn bộ? Mọi kỳ đã khóa sẽ sửa được trở lại.")) return;
    await act({ type: "setPeriodLock", date: null, today }, "Đã mở khóa sổ.");
  };

  return (
    <Card title="Khóa sổ kế toán">
      <div className="space-y-3 p-4 text-sm">
        <p className="flex items-center gap-2">
          {data.lockedThrough ? (
            <>
              <Lock size={16} className="text-green-700" /> Sổ đã khóa đến hết <strong>{dateVN(data.lockedThrough)}</strong>.
            </>
          ) : (
            <>
              <Unlock size={16} className="text-ink-500" /> Chưa khóa kỳ nào.
            </>
          )}
        </p>
        <p className="text-ink-500">
          Khóa sau khi đã đối chiếu và báo cáo xong một tháng. Chứng từ trong kỳ đã khóa không thể tạo, sửa hay hủy; sai sót được điều
          chỉnh bằng chứng từ trong kỳ đang mở (VD: hủy phiếu bằng phiếu đảo ghi ngày hôm nay).
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Khóa đến hết ngày">
            {(id) => <input id={id} type="date" className={inputClass} value={date} max={addDays(today, -1)} onChange={(e) => setDate(e.target.value)} />}
          </Field>
          <Button variant="primary" onClick={lock} disabled={!date || date >= today}>
            <Lock size={15} /> Khóa sổ
          </Button>
          {data.lockedThrough && role === "admin" && (
            <Button onClick={unlock}>
              <Unlock size={15} /> Mở khóa
            </Button>
          )}
        </div>
        {date !== endOfMonth(date) && <p className="text-xs text-amber-800">Lưu ý: ngày đã chọn không phải ngày cuối tháng.</p>}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ users */

interface Draft {
  id?: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  password: string;
}

/** Staff accounts and roles (admin only, shared database only). */
export function UsersCard() {
  const [users, setUsers] = useState<UserInfo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    usersList()
      .then((u) => alive && (setUsers(u), setFailed(false)))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [tick]);

  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" }) : "Chưa đăng nhập";

  return (
    <Card
      title="Người dùng & phân quyền"
      className="xl:col-span-2"
      actions={
        <Button size="sm" onClick={() => setEditing({ email: "", name: "", role: "sales", active: true, password: "" })}>
          <Plus size={14} /> Thêm người dùng
        </Button>
      }
    >
      <div className="border-b border-line px-4 py-3 text-xs text-ink-500">
        Mỗi người một tài khoản (email + mật khẩu riêng); nhật ký ghi đúng người thao tác. Khi đã có ít nhất một tài khoản Quản trị,
        mật khẩu quản trị chung (ADMIN_PASSWORD) ngừng hoạt động. Vai trò:{" "}
        {ROLE_LIST.map((r) => `${ROLES[r].label} — ${ROLES[r].description}`).join(" · ")}
      </div>
      {failed ? (
        <p className="p-4 text-sm text-flag-red">Không tải được danh sách người dùng.</p>
      ) : !users ? (
        <p className="p-4 text-sm text-ink-500">Đang tải…</p>
      ) : users.length === 0 ? (
        <p className="p-4 text-sm text-ink-700">
          Chưa có tài khoản nào. Hãy tạo <strong>tài khoản Quản trị cho chính bạn trước</strong>. Ngay sau đó mật khẩu chung ngừng hoạt động:
          bạn sẽ được chuyển sang đăng nhập bằng email vừa tạo, rồi tạo tiếp tài khoản cho Sale, Kế toán, Kho/QC.
        </p>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Họ tên</th>
              <th className={th}>Email</th>
              <th className={th}>Vai trò</th>
              <th className={th}>Đăng nhập gần nhất</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                <td className={td}>
                  {u.name} {!u.active && <Badge tone="bad">Đã khóa</Badge>}
                </td>
                <td className={td}>{u.email}</td>
                <td className={td}>{ROLES[u.role].label}</td>
                <td className={td}>{fmt(u.lastLoginAt)}</td>
                <td className={`${td} text-right`}>
                  <Button size="sm" variant="ghost" aria-label={`Sửa ${u.name}`} onClick={() => setEditing({ ...u, password: "" })}>
                    <Pencil size={15} />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      {editing && (
        <UserModal
          draft={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setTick((t) => t + 1);
          }}
        />
      )}
    </Card>
  );
}

function UserModal({ draft, onClose, onSaved }: { draft: Draft; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(draft);
  const [saving, setSaving] = useState(false);
  const legacy = useErp((s) => s.user?.legacy ?? false);
  const router = useRouter();
  const isNew = !draft.id;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      const r = await userSave({ ...form, password: form.password || undefined });
      if (!r.ok) return toastError(r.error);
      if (legacy && r.user.role === "admin" && r.user.active) {
        // The shared password stops working once an admin account exists: sign in with the new account.
        alert(`Đã tạo tài khoản Quản trị ${r.user.email}.\n\nMật khẩu quản trị chung đã ngừng hoạt động. Hãy đăng nhập lại bằng email và mật khẩu vừa đặt.`);
        try {
          await logout();
        } finally {
          router.replace("/admin/login");
        }
        return;
      }
      toast(isNew ? `Đã tạo tài khoản ${r.user.email}. Hãy gửi mật khẩu ban đầu cho người dùng qua kênh riêng.` : "Đã lưu người dùng.");
      onSaved();
    } catch {
      toastError("Không lưu được, vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "Thêm người dùng" : `Sửa ${draft.name}`}
      footer={
        <>
          <Button onClick={onClose}>Hủy</Button>
          <Button variant="primary" onClick={save} disabled={saving}>{saving ? "Đang lưu…" : "Lưu"}</Button>
        </>
      }
    >
      <div className="grid gap-3 text-sm">
        <Field label="Họ tên *">{(id) => <input id={id} className={inputClass} value={form.name} onChange={(e) => set("name", e.target.value)} />}</Field>
        <Field label="Email đăng nhập *">
          {(id) => <input id={id} type="email" className={inputClass} value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="ten@maisoncoffeevn.com" />}
        </Field>
        <Field label="Vai trò" hint={ROLES[form.role].description}>
          {(id) => (
            <select id={id} className={inputClass} value={form.role} onChange={(e) => set("role", e.target.value as Role)}>
              {ROLE_LIST.map((r) => (
                <option key={r} value={r}>{ROLES[r].label}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label={isNew ? "Mật khẩu ban đầu * (ít nhất 8 ký tự)" : "Đặt lại mật khẩu"} hint={isNew ? "Người dùng nên tự đổi sau lần đăng nhập đầu (Tài khoản của tôi)." : "Để trống nếu không đổi. Đặt lại sẽ đăng xuất người này trên mọi thiết bị."}>
          {(id) => <input id={id} type="text" autoComplete="new-password" className={inputClass} value={form.password} onChange={(e) => set("password", e.target.value)} />}
        </Field>
        {!isNew && (
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.active} onChange={(e) => set("active", e.target.checked)} />
            Đang hoạt động (bỏ chọn để khóa tài khoản, ví dụ khi nhân viên nghỉ việc)
          </label>
        )}
      </div>
    </Modal>
  );
}
