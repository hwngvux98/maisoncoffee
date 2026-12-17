"use client";

import { useState } from "react";
import { useData, useErp } from "@/lib/erp/store";
import { CASH_KINDS, CUSTOMER_TYPES } from "@/lib/erp/labels";
import { money, todayISO } from "@/lib/erp/format";
import { cashBalances } from "@/lib/erp/selectors";
import { DEFAULT_CUSTOMER_TERMS } from "@/lib/erp/debts";
import type { Customer, CustomerType, Supplier, SupplierKind } from "@/lib/erp/types";
import { Button, Field, Modal, NumberInput, act, inputClass } from "./ui";

/* ------------------------------------------------------------ Customer */

const emptyCustomer: Omit<Customer, "id" | "code" | "createdAt"> & Partial<Pick<Customer, "id" | "code" | "createdAt">> = {
  name: "", type: "retail", phone: "", email: "", address: "", taxCode: "", note: "",
};

export function CustomerModal({
  open,
  onClose,
  customer,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  customer?: Customer;
  onSaved?: (c: Customer) => void;
}) {
  const [form, setForm] = useState(customer ?? emptyCustomer);
  const [key, setKey] = useState(customer?.id);
  if (customer?.id !== key) {
    setKey(customer?.id);
    setForm(customer ?? emptyCustomer);
  }
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    const r = await act({ type: "upsertCustomer", input: form, today: todayISO() }, customer ? "Đã cập nhật khách hàng." : "Đã thêm khách hàng.");
    const saved = r?.createdId ? useErp.getState().data?.customers.find((c) => c.id === r.createdId) : undefined;
    if (r) {
      if (saved) onSaved?.(saved);
      if (!customer) setForm(emptyCustomer);
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? `Sửa khách hàng ${customer.code}` : "Thêm khách hàng"}
      footer={
        <>
          <Button onClick={onClose}>Hủy</Button>
          <Button variant="primary" onClick={save}>Lưu</Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tên khách hàng / doanh nghiệp *" className="sm:col-span-2">
          {(id) => <input id={id} className={inputClass} value={form.name} onChange={(e) => set("name", e.target.value)} autoFocus />}
        </Field>
        <Field label="Phân loại">
          {(id) => (
            <select id={id} className={inputClass} value={form.type} onChange={(e) => set("type", e.target.value as CustomerType)}>
              {Object.entries(CUSTOMER_TYPES).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Số điện thoại">
          {(id) => <input id={id} className={inputClass} value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
        </Field>
        <Field label="Email">
          {(id) => <input id={id} type="email" className={inputClass} value={form.email} onChange={(e) => set("email", e.target.value)} />}
        </Field>
        <Field label="Mã số thuế">
          {(id) => <input id={id} className={inputClass} value={form.taxCode} onChange={(e) => set("taxCode", e.target.value)} />}
        </Field>
        <Field label="Địa chỉ" className="sm:col-span-2">
          {(id) => <input id={id} className={inputClass} value={form.address} onChange={(e) => set("address", e.target.value)} />}
        </Field>
        <Field label="Hạn thanh toán (ngày)" hint={`Để trống = mặc định theo phân loại (${DEFAULT_CUSTOMER_TERMS[form.type]} ngày).`}>
          {(id) => <OptionalNumber id={id} value={form.paymentTerms} onChange={(v) => set("paymentTerms", v)} placeholder={String(DEFAULT_CUSTOMER_TERMS[form.type])} />}
        </Field>
        <Field label="Hạn mức công nợ (đ)" hint="Để trống = không giới hạn. Vượt hạn mức thì chỉ Quản trị xác nhận được đơn.">
          {(id) => <OptionalNumber id={id} value={form.creditLimit || undefined} onChange={(v) => set("creditLimit", v)} placeholder="Không giới hạn" />}
        </Field>
        <Field label="Ghi chú (điều khoản công nợ, lịch giao…)" className="sm:col-span-2">
          {(id) => <textarea id={id} rows={2} className={`${inputClass} h-auto py-2`} value={form.note} onChange={(e) => set("note", e.target.value)} />}
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ Supplier */

const emptySupplier: Omit<Supplier, "id" | "code"> & Partial<Pick<Supplier, "id" | "code">> = {
  name: "", phone: "", address: "", note: "", kind: "company", taxCode: "", idNumber: "", bankAccount: "",
};

export function SupplierModal({ open, onClose, supplier }: { open: boolean; onClose: () => void; supplier?: Supplier }) {
  const [form, setForm] = useState(supplier ?? emptySupplier);
  const [key, setKey] = useState(supplier?.id);
  if (supplier?.id !== key) {
    setKey(supplier?.id);
    setForm(supplier ?? emptySupplier);
  }
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const farmer = form.kind === "farmer";
  const save = async () => {
    if (await act({ type: "upsertSupplier", input: form }, "Đã lưu nhà cung cấp.")) {
      if (!supplier) setForm(emptySupplier);
      onClose();
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={supplier ? `Sửa nhà cung cấp ${supplier.code}` : "Thêm nhà cung cấp"}
      footer={
        <>
          <Button onClick={onClose}>Hủy</Button>
          <Button variant="primary" onClick={save}>Lưu</Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Field
          label="Loại"
          hint={farmer ? "Hộ tự trồng, bán không có hóa đơn: phiếu mua vào bảng kê thu mua 01/TNDN. Từ 5 triệu đ/hộ/ngày phải chuyển khoản." : "Doanh nghiệp, hộ kinh doanh có xuất hóa đơn."}
        >
          {(id) => (
            <select id={id} className={inputClass} value={form.kind ?? "company"} onChange={(e) => set("kind", e.target.value as SupplierKind)}>
              <option value="company">Doanh nghiệp / có hóa đơn</option>
              <option value="farmer">Nông hộ (mua trực tiếp, không hóa đơn)</option>
            </select>
          )}
        </Field>
        <Field label={farmer ? "Họ tên chủ hộ *" : "Tên nhà cung cấp *"}>
          {(id) => <input id={id} className={inputClass} value={form.name} onChange={(e) => set("name", e.target.value)} autoFocus />}
        </Field>
        {farmer ? (
          <Field label="Số CCCD" hint="Bắt buộc trên bảng kê thu mua.">
            {(id) => <input id={id} className={inputClass} value={form.idNumber ?? ""} onChange={(e) => set("idNumber", e.target.value)} inputMode="numeric" />}
          </Field>
        ) : (
          <Field label="Mã số thuế">
            {(id) => <input id={id} className={inputClass} value={form.taxCode ?? ""} onChange={(e) => set("taxCode", e.target.value)} inputMode="numeric" />}
          </Field>
        )}
        <Field label="Số điện thoại">
          {(id) => <input id={id} className={inputClass} value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
        </Field>
        <Field label={farmer ? "Địa chỉ (thôn, bản, xã)" : "Địa chỉ"}>
          {(id) => <input id={id} className={inputClass} value={form.address} onChange={(e) => set("address", e.target.value)} />}
        </Field>
        <Field label="Hạn thanh toán (ngày sau khi nhận hàng)" hint={`Để trống = mặc định (${farmer ? "0 ngày: trả ngay khi nhận" : "30 ngày"}).`}>
          {(id) => <OptionalNumber id={id} value={form.paymentTerms} onChange={(v) => set("paymentTerms", v)} placeholder={farmer ? "0" : "30"} />}
        </Field>
        <Field label="Tài khoản ngân hàng" hint="Ngân hàng · số tài khoản · chủ tài khoản (nếu người nhận khác chủ hộ, cần giấy ủy quyền).">
          {(id) => <input id={id} className={inputClass} value={form.bankAccount ?? ""} onChange={(e) => set("bankAccount", e.target.value)} />}
        </Field>
        <Field label="Ghi chú">
          {(id) => <input id={id} className={inputClass} value={form.note} onChange={(e) => set("note", e.target.value)} />}
        </Field>
      </div>
    </Modal>
  );
}

/** A whole-number input where empty means "not set" (undefined). */
function OptionalNumber({ id, value, onChange, placeholder }: { id?: string; value: number | undefined; onChange: (v: number | undefined) => void; placeholder?: string }) {
  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      min={0}
      step={1}
      className={`${inputClass} tabular-nums`}
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value === "" ? undefined : Math.max(0, Math.round(Number(e.target.value) || 0)))}
    />
  );
}

/* ---------------------------------------------- Payment against a document */

export function AccountSelect({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  const data = useData();
  const balances = cashBalances(data);
  return (
    <select id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
      {data.cashAccounts.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name} ({CASH_KINDS[a.kind]}) · {money(balances.get(a.id) ?? 0)}
        </option>
      ))}
    </select>
  );
}

/**
 * Records a receipt from a customer (order) or a payment to a supplier
 * (purchase) for up to the outstanding amount.
 */
export function SettleModal({
  open,
  onClose,
  kind,
  refId,
  refCode,
  party,
  due,
}: {
  open: boolean;
  onClose: () => void;
  kind: "order" | "purchase";
  refId: string;
  refCode: string;
  party: string;
  due: number;
}) {
  const data = useData();
  const [amount, setAmount] = useState(due);
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState(data.cashAccounts[kind === "order" ? 0 : 1]?.id ?? data.cashAccounts[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [lastDue, setLastDue] = useState(due);
  if (due !== lastDue) {
    setLastDue(due);
    setAmount(due);
  }

  const save = async () => {
    const ok = await act(
      {
        type: "createVoucher",
        input: {
          date,
          direction: kind === "order" ? "in" : "out",
          accountId,
          amount,
          category: kind === "order" ? "sale_receipt" : "supplier_payment",
          label: kind === "order" ? "Thu tiền bán hàng" : "Thanh toán nhà cung cấp",
          refType: kind,
          refId,
          party,
          note: note || refCode,
        },
      },
      kind === "order" ? "Đã lập phiếu thu." : "Đã lập phiếu chi."
    );
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={kind === "order" ? `Thu tiền đơn ${refCode}` : `Thanh toán phiếu nhập ${refCode}`}
      footer={
        <>
          <Button onClick={onClose}>Hủy</Button>
          <Button variant="primary" onClick={save}>{kind === "order" ? "Lập phiếu thu" : "Lập phiếu chi"}</Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-500">
        {party} · còn nợ <strong className="text-ink-900">{money(due)}</strong>
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Số tiền">{(id) => <NumberInput id={id} value={amount} onChange={setAmount} min={0} />}</Field>
        <Field label="Ngày">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label={kind === "order" ? "Thu vào tài khoản" : "Chi từ tài khoản"} className="sm:col-span-2">
          {(id) => <AccountSelect id={id} value={accountId} onChange={setAccountId} />}
        </Field>
        <Field label="Ghi chú" className="sm:col-span-2">
          {(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder={refCode} />}
        </Field>
      </div>
    </Modal>
  );
}
