"use client";

import { useRef, useState } from "react";
import { Download, Pencil, Plus, RotateCcw, Upload } from "lucide-react";
import { uid, upsertCashAccount } from "@/lib/erp/ops";
import { runOp, useData, useErp } from "@/lib/erp/store";
import { money, todayISO } from "@/lib/erp/format";
import { CASH_KINDS } from "@/lib/erp/labels";
import { downloadBlob } from "@/lib/erp/csv";
import type { CashAccount, CashAccountKind, CompanyInfo, ErpData } from "@/lib/erp/types";
import { Button, Card, Field, Modal, NumberInput, PageHeader, TableWrap, inputClass, report, td, tdR, th, thR, toast, toastError } from "../ui";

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

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as ErpData;
      if (!confirm("Khôi phục sẽ THAY THẾ toàn bộ dữ liệu hiện tại bằng file sao lưu. Tiếp tục?")) return;
      useErp.getState().importData(parsed);
      toast("Đã khôi phục dữ liệu.");
    } catch (e) {
      toastError(e instanceof Error ? e.message : "File không hợp lệ.");
    }
  };

  const reset = (kind: "demo" | "blank") => {
    const word = kind === "demo" ? "DEMO" : "XOA";
    const typed = prompt(`Thao tác này xóa toàn bộ dữ liệu hiện tại. Hãy sao lưu trước.\nGõ ${word} để xác nhận:`);
    if (typed !== word) return;
    if (kind === "demo") useErp.getState().loadDemo();
    else useErp.getState().loadBlank();
    toast(kind === "demo" ? "Đã nạp dữ liệu mẫu." : "Đã khởi tạo dữ liệu trống.");
  };

  return (
    <>
      <PageHeader title="Cài đặt" subtitle="Thông tin doanh nghiệp, tài khoản tiền và sao lưu dữ liệu." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Thông tin doanh nghiệp" actions={<Button size="sm" variant="primary" onClick={() => report(runOp((d) => ({ ...d, company })), "Đã lưu thông tin.")}>Lưu</Button>}>
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Tên doanh nghiệp" className="sm:col-span-2">{(id) => <input id={id} className={inputClass} value={company.name} onChange={(e) => set("name", e.target.value)} />}</Field>
            <Field label="Mã số thuế">{(id) => <input id={id} className={inputClass} value={company.taxCode} onChange={(e) => set("taxCode", e.target.value)} />}</Field>
            <Field label="Điện thoại">{(id) => <input id={id} className={inputClass} value={company.phone} onChange={(e) => set("phone", e.target.value)} />}</Field>
            <Field label="Email">{(id) => <input id={id} className={inputClass} value={company.email} onChange={(e) => set("email", e.target.value)} />}</Field>
            <Field label="Địa chỉ">{(id) => <input id={id} className={inputClass} value={company.address} onChange={(e) => set("address", e.target.value)} />}</Field>
          </div>
        </Card>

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

        <Card title="Sao lưu & khôi phục" className="xl:col-span-2">
          <div className="space-y-4 p-4 text-sm">
            <p className="rounded-lg bg-amber-50 p-3 text-amber-900">
              Dữ liệu ERP hiện được lưu trong trình duyệt của máy này (localStorage). Hãy <strong>sao lưu định kỳ</strong> và dùng
              file sao lưu để chuyển dữ liệu sang máy khác. Xóa dữ liệu trình duyệt sẽ mất dữ liệu chưa sao lưu.
            </p>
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
      </div>
      {account && <AccountModal account={account} onClose={() => setAccount(null)} />}
    </>
  );
}

function AccountModal({ account, onClose }: { account: CashAccount; onClose: () => void }) {
  const [form, setForm] = useState(account);
  const save = () => {
    if (report(runOp((d) => upsertCashAccount(d, form)), "Đã lưu tài khoản.")) onClose();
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
