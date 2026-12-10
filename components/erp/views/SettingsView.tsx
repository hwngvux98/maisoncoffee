"use client";

import { useEffect, useRef, useState } from "react";
import { Cloud, Download, HardDrive, Pencil, Plus, RotateCcw, Upload } from "lucide-react";
import { storeSettings, uid } from "@/lib/erp/ops";
import { applyServerResult, readLocalCopy, useData, useErp, useRole } from "@/lib/erp/store";
import { PeriodLockCard, UsersCard } from "./SettingsAdmin";
import { validateImport } from "@/lib/erp/commands";
import { activityLog, restoreSnapshot, snapshots } from "@/app/admin/erp-actions";
import type { LogEntry, SnapshotInfo } from "@/lib/erp/db";
import { money, todayISO } from "@/lib/erp/format";
import { CASH_KINDS } from "@/lib/erp/labels";
import { ROLES, type Role } from "@/lib/erp/permissions";
import { downloadBlob } from "@/lib/erp/csv";
import type { CashAccount, CashAccountKind, CompanyInfo, ErpData, StoreSettings } from "@/lib/erp/types";
import { Button, Card, Field, Modal, NumberInput, PageHeader, TableWrap, act, inputClass, td, tdR, th, thR, toast, toastError } from "../ui";

export function SettingsView() {
  const data = useData();
  const [company, setCompany] = useState<CompanyInfo>(data.company);
  const [account, setAccount] = useState<CashAccount | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof CompanyInfo, v: string) => setCompany((c) => ({ ...c, [k]: v }));

  const exportJson = () => {
    downloadBlob(`maison-erp-${todayISO()}.json`, new Blob([JSON.stringify(data)], { type: "application/json" }));
    toast("Đã tải file sao lưu.");
  };

  const mode = useErp((s) => s.mode);
  const role = useRole();
  const isAdmin = role === "admin";
  const everyone = mode === "remote" ? " của TẤT CẢ người dùng" : "";

  const importJson = async (file: File) => {
    let parsed: ErpData;
    try {
      parsed = validateImport(JSON.parse(await file.text()));
    } catch (e) {
      return toastError(e instanceof Error && e.message.includes("sao lưu") ? e.message : "File không hợp lệ.");
    }
    if (!confirm(`Khôi phục sẽ THAY THẾ toàn bộ dữ liệu hiện tại${everyone} bằng file sao lưu. Tiếp tục?`)) return;
    await act({ type: "import", data: parsed }, "Đã khôi phục dữ liệu.");
  };

  const reset = async (kind: "demo" | "blank") => {
    const word = kind === "demo" ? "DEMO" : "XOA";
    const typed = prompt(`Thao tác này xóa toàn bộ dữ liệu hiện tại${everyone}. Hãy sao lưu trước.\nGõ ${word} để xác nhận:`);
    if (typed !== word) return;
    await act({ type: "reset", kind, today: todayISO() }, kind === "demo" ? "Đã nạp dữ liệu mẫu." : "Đã khởi tạo dữ liệu trống.");
  };

  return (
    <>
      <PageHeader title="Cài đặt" subtitle="Thông tin doanh nghiệp, người dùng, tài khoản tiền, khóa sổ và sao lưu dữ liệu." />
      <div className="grid gap-4 xl:grid-cols-2">
        {isAdmin && mode === "remote" && <UsersCard />}
        {isAdmin && (
        <Card title="Thông tin doanh nghiệp" actions={<Button size="sm" variant="primary" onClick={() => act({ type: "updateCompany", company }, "Đã lưu thông tin.")}>Lưu</Button>}>
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Tên doanh nghiệp" className="sm:col-span-2">{(id) => <input id={id} className={inputClass} value={company.name} onChange={(e) => set("name", e.target.value)} />}</Field>
            <Field label="Mã số thuế">{(id) => <input id={id} className={inputClass} value={company.taxCode} onChange={(e) => set("taxCode", e.target.value)} />}</Field>
            <Field label="Điện thoại">{(id) => <input id={id} className={inputClass} value={company.phone} onChange={(e) => set("phone", e.target.value)} />}</Field>
            <Field label="Email">{(id) => <input id={id} className={inputClass} value={company.email} onChange={(e) => set("email", e.target.value)} />}</Field>
            <Field label="Địa chỉ">{(id) => <input id={id} className={inputClass} value={company.address} onChange={(e) => set("address", e.target.value)} />}</Field>
          </div>
        </Card>
        )}

        <PeriodLockCard />

        {isAdmin && <StoreCard />}

        <Card
          title="Tài khoản tiền"
          actions={<Button size="sm" onClick={() => setAccount({ id: uid("acc"), name: "", kind: "bank", openingBalance: 0 })}><Plus size={14} /> Thêm</Button>}
        >
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Tên</th>
                <th className={th}>Loại</th>
                <th className={thR}>Số dư đầu kỳ</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {data.cashAccounts.map((a) => (
                <tr key={a.id}>
                  <td className={td}>{a.name}</td>
                  <td className={td}>{CASH_KINDS[a.kind]} ({a.kind === "cash" ? "TK 111" : "TK 112"})</td>
                  <td className={tdR}>{money(a.openingBalance)}</td>
                  <td className={`${td} text-right`}><Button size="sm" variant="ghost" aria-label={`Sửa ${a.name}`} onClick={() => setAccount(a)}><Pencil size={15} /></Button></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Card>

        {isAdmin && (
        <Card title="Sao lưu & khôi phục" className="xl:col-span-2">
          <div className="space-y-4 p-4 text-sm">
            <StorageNotice />
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={exportJson}><Download size={16} /> Tải file sao lưu (.json)</Button>
              <Button onClick={() => fileRef.current?.click()}><Upload size={16} /> Khôi phục từ file</Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) importJson(f);
                  e.target.value = "";
                }}
              />
            </div>
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <Button variant="danger" onClick={() => reset("demo")}><RotateCcw size={16} /> Nạp lại dữ liệu mẫu</Button>
              <Button variant="danger" onClick={() => reset("blank")}>Bắt đầu với dữ liệu trống</Button>
            </div>
            <p className="text-xs text-ink-500">
              Quy mô hiện tại: {data.orders.length} đơn hàng · {data.customers.length} khách hàng · {data.vouchers.length} phiếu thu/chi · {data.stockMoves.length} dòng nhập xuất kho.
            </p>
          </div>
        </Card>
        )}
      </div>
      {mode === "remote" && <RemoteHistory admin={isAdmin} />}
      {account && <AccountModal account={account} onClose={() => setAccount(null)} />}
    </>
  );
}

function AccountModal({ account, onClose }: { account: CashAccount; onClose: () => void }) {
  const [form, setForm] = useState(account);
  const save = async () => {
    if (await act({ type: "upsertCashAccount", account: form }, "Đã lưu tài khoản.")) onClose();
  };
  return (
    <Modal open onClose={onClose} title={account.name ? `Sửa ${account.name}` : "Thêm tài khoản tiền"} footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu</Button></>}>
      <div className="grid gap-3">
        <Field label="Tên tài khoản">{(id) => <input id={id} className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Techcombank 1903…" />}</Field>
        <Field label="Loại">
          {(id) => (
            <select id={id} className={inputClass} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as CashAccountKind })}>
              {Object.entries(CASH_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          )}
        </Field>
        <Field label="Số dư đầu kỳ" hint="Số dư tại ngày bắt đầu sử dụng hệ thống, ghi đối ứng vốn chủ sở hữu (411).">
          {(id) => <NumberInput id={id} value={form.openingBalance} min={0} step={1000} onChange={(n) => setForm({ ...form, openingBalance: n })} />}
        </Field>
      </div>
    </Modal>
  );
}

function StorageNotice() {
  const mode = useErp((s) => s.mode);
  // Rendered only after the shell has hydrated on the client, so localStorage is available.
  const [local, setLocal] = useState<ErpData | null>(() => (mode === "remote" ? readLocalCopy() : null));

  if (mode === "local") {
    return (
      <div className="flex gap-3 rounded-lg bg-amber-50 p-3 text-amber-900">
        <HardDrive size={18} className="mt-0.5 shrink-0" />
        <p>
          Chưa kết nối database: dữ liệu đang lưu <strong>trong trình duyệt của máy này</strong>, mỗi máy một bản riêng. Để dùng chung
          cho cả nhóm, đặt biến môi trường <code className="rounded bg-white/60 px-1">DATABASE_URL</code> (PostgreSQL) trên máy chủ rồi
          deploy lại — sau đó vào đây để đưa dữ liệu của trình duyệt này lên database. Trong lúc chờ, hãy <strong>sao lưu định kỳ</strong>.
        </p>
      </div>
    );
  }

  const migrate = async () => {
    if (!local) return;
    if (!confirm(`Đưa dữ liệu trong trình duyệt này (${local.orders.length} đơn, ${local.customers.length} khách) lên database? Dữ liệu hiện có trên database sẽ được thay thế (bản cũ vẫn được lưu để khôi phục).`)) return;
    if (await act({ type: "import", data: local }, "Đã đưa dữ liệu lên database.")) {
      try {
        localStorage.removeItem("maison-erp-v1");
      } catch {}
      setLocal(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-3 rounded-lg bg-green-100 p-3 text-green-900">
        <Cloud size={18} className="mt-0.5 shrink-0" />
        <p>
          Dữ liệu được lưu trong <strong>database dùng chung (PostgreSQL)</strong>: mọi người dùng thấy cùng một số liệu, thay đổi của người
          khác tự cập nhật sau vài giây. Mỗi thao tác được ghi vào nhật ký bên dưới. Vẫn nên tải file sao lưu định kỳ.
        </p>
      </div>
      {local && local.orders.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-500/50 bg-cream-050 p-3">
          <p>
            Trình duyệt này còn dữ liệu cũ (lưu cục bộ): <strong>{local.orders.length} đơn hàng</strong>, {local.customers.length} khách hàng.
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => { try { localStorage.removeItem("maison-erp-v1"); } catch {} setLocal(null); toast("Đã xóa bản cục bộ."); }}>Bỏ qua & xóa</Button>
            <Button size="sm" variant="primary" onClick={migrate}>Đưa lên database</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function RemoteHistory({ admin }: { admin: boolean }) {
  const version = useErp((s) => s.version);
  const [log, setLog] = useState<LogEntry[] | null>(null);
  const [snaps, setSnaps] = useState<SnapshotInfo[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all([activityLog(), admin ? snapshots() : Promise.resolve([])])
      .then(([l, s]) => {
        if (!alive) return;
        setLog(l);
        setSnaps(s);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [version, admin]);

  const fmt = (iso: string) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });

  const restore = async (s: SnapshotInfo) => {
    if (!confirm(`Khôi phục toàn bộ dữ liệu về bản lưu lúc ${fmt(s.at)} (trước thao tác “${s.reason}”)? Dữ liệu hiện tại cũng sẽ được lưu lại thành một bản.`)) return;
    try {
      const r = await restoreSnapshot(s.id);
      if (!r.ok) return toastError(r.error);
      applyServerResult(r.version, r.delta);
      toast("Đã khôi phục bản lưu.");
    } catch {
      toastError("Không khôi phục được, vui lòng thử lại.");
    }
  };

  return (
    <div className="mt-4 grid gap-4 xl:grid-cols-3">
      <Card title="Nhật ký thao tác" className={admin ? "xl:col-span-2" : "xl:col-span-3"}>
        {failed ? (
          <p className="p-4 text-sm text-flag-red">Không tải được nhật ký.</p>
        ) : !log ? (
          <p className="p-4 text-sm text-ink-500">Đang tải…</p>
        ) : log.length === 0 ? (
          <p className="p-4 text-sm text-ink-500">Chưa có thao tác nào.</p>
        ) : (
          <div className="max-h-[480px] overflow-y-auto">
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Thời gian</th>
                  <th className={th}>Người thao tác</th>
                  <th className={th}>Vai trò</th>
                  <th className={th}>Nội dung</th>
                </tr>
              </thead>
              <tbody>
                {log.map((e) => (
                  <tr key={e.id}>
                    <td className={`${td} whitespace-nowrap`}>{fmt(e.at)}</td>
                    <td className={td}>{e.actor}</td>
                    <td className={td}>{e.role && e.role in ROLES ? ROLES[e.role as Role].label : e.role === "system" ? "Website" : "—"}</td>
                    <td className={td}>{e.summary}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        )}
      </Card>
      {admin && <Card title="Bản lưu tự động">
        <div className="p-4 text-sm">
          <p className="mb-3 text-ink-500">Tự lưu toàn bộ dữ liệu trước mỗi lần khôi phục / nạp lại / xóa trắng.</p>
          {snaps.length === 0 ? (
            <p className="text-ink-500">Chưa có bản lưu.</p>
          ) : (
            <ul className="divide-y divide-line">
              {snaps.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                  <span>
                    {fmt(s.at)}
                    <span className="block text-xs text-ink-500">trước “{s.reason}” · {s.actor}</span>
                  </span>
                  <Button size="sm" onClick={() => restore(s)}>Khôi phục</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>}
    </div>
  );
}

function StoreCard() {
  const data = useData();
  const mode = useErp((s) => s.mode);
  const [form, setForm] = useState<StoreSettings>(() => storeSettings(data));
  const set = <K extends keyof StoreSettings>(k: K, v: StoreSettings[K]) => setForm((f) => ({ ...f, [k]: v }));
  const webOrders = data.orders.filter((o) => o.channel === "website" && o.status === "draft").length;
  return (
    <Card
      title="Cửa hàng online (website)"
      className="xl:col-span-2"
      actions={<Button size="sm" variant="primary" onClick={() => act({ type: "updateStoreSettings", store: form }, "Đã lưu cài đặt cửa hàng.")}>Lưu</Button>}
    >
      <div className="space-y-4 p-4 text-sm">
        <p className={mode === "remote" ? "text-ink-500" : "rounded-lg bg-amber-50 p-3 text-amber-900"}>
          {mode === "remote"
            ? "Website maisoncoffeevn đọc giá bán, trạng thái kinh doanh và tồn kho từ ERP (cập nhật trong vài giây sau mỗi thay đổi). Đơn đặt trên website vào mục Đơn hàng ở trạng thái Nháp, kênh Website; người mua tự động được thêm vào Khách hàng."
            : "Website chỉ kết nối được với ERP khi dùng database dùng chung (DATABASE_URL). Ở chế độ lưu trên trình duyệt, website dùng giá cố định và không nhận đơn online."}
          {webOrders > 0 && <strong className="ml-1 text-ink-900">Đang có {webOrders} đơn website chờ xác nhận.</strong>}
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex items-center gap-2 sm:col-span-2">
            <input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.acceptOnlineOrders} onChange={(e) => set("acceptOnlineOrders", e.target.checked)} />
            Nhận đơn đặt hàng trên website
          </label>
          <label className="flex items-center gap-2 sm:col-span-2">
            <input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.allowBackorder} onChange={(e) => set("allowBackorder", e.target.checked)} />
            Cho đặt cả khi hết hàng (đặt trước)
          </label>
          <Field label="Phí vận chuyển (đ)">{(id) => <NumberInput id={id} value={form.shippingFee} min={0} step={1000} onChange={(n) => set("shippingFee", n)} />}</Field>
          <Field label="Miễn phí ship cho đơn từ (đ)" hint="0 = không miễn phí">
            {(id) => <NumberInput id={id} value={form.freeShippingFrom} min={0} step={10000} onChange={(n) => set("freeShippingFrom", n)} />}
          </Field>
          <Field label="Email nhận thông báo đơn mới" className="sm:col-span-2" hint="Cần RESEND_API_KEY; để trống = email liên hệ của website">
            {(id) => <input id={id} type="email" className={inputClass} value={form.notifyEmail} onChange={(e) => set("notifyEmail", e.target.value)} />}
          </Field>
          <Field label="Thông tin chuyển khoản (hiện cho khách chọn chuyển khoản)" className="sm:col-span-2 lg:col-span-4">
            {(id) => (
              <textarea
                id={id}
                rows={3}
                className={`${inputClass} h-auto py-2`}
                placeholder={"Ngân hàng Vietcombank – CN Sơn La\nSố TK: 0123456789\nChủ TK: CONG TY TNHH MAISON COFFEE"}
                value={form.bankTransferInfo}
                onChange={(e) => set("bankTransferInfo", e.target.value)}
              />
            )}
          </Field>
        </div>
        <p className="text-xs text-ink-500">
          Gắn mặt hàng với trang sản phẩm trên website ở Kho &amp; sản xuất → sửa mặt hàng → “Sản phẩm trên website”. Hình ảnh và mô tả sản phẩm vẫn quản lý trong mã nguồn website.
        </p>
      </div>
    </Card>
  );
}
