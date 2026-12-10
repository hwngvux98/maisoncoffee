"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import { todayISO } from "@/lib/erp/format";
import { useData, useRole } from "@/lib/erp/store";
import type { CashVoucher } from "@/lib/erp/types";
import { Badge, Button, Field, Modal, act, inputClass } from "./ui";

/**
 * Status and "Hủy phiếu" action for a cash voucher. Vouchers are never deleted:
 * cancelling books a reversing voucher (see voidVoucher in ops.ts).
 */
export function VoucherActions({ v }: { v: CashVoucher }) {
  const data = useData();
  const role = useRole();
  const [open, setOpen] = useState(false);
  const code = (id?: string) => data.vouchers.find((x) => x.id === id)?.code ?? "";

  if (v.reversalOf) return <Badge tone="neutral">Đảo {code(v.reversalOf)}</Badge>;
  if (v.voidedBy)
    return (
      <span title={v.voidReason}>
        <Badge tone="bad">Đã hủy · {code(v.voidedBy)}</Badge>
      </span>
    );
  if (role !== "admin" && role !== "accountant") return null;
  return (
    <>
      <Button size="sm" variant="ghost" aria-label={`Hủy phiếu ${v.code}`} title="Hủy phiếu (lập phiếu đảo)" onClick={() => setOpen(true)}>
        <Undo2 size={15} />
      </Button>
      {open && <VoidModal v={v} onClose={() => setOpen(false)} />}
    </>
  );
}

function VoidModal({ v, onClose }: { v: CashVoucher; onClose: () => void }) {
  const data = useData();
  const [date, setDate] = useState(() => (todayISO() < v.date ? v.date : todayISO()));
  const [reason, setReason] = useState("");
  const transfer = Boolean(v.transferId);
  const save = async () => {
    if (await act({ type: "voidVoucher", id: v.id, date, reason }, `Đã hủy phiếu ${v.code}.`)) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Hủy phiếu ${v.code}`}
      footer={
        <>
          <Button onClick={onClose}>Đóng</Button>
          <Button variant="danger" onClick={save} disabled={!reason.trim()}>Hủy phiếu</Button>
        </>
      }
    >
      <div className="grid gap-3 text-sm">
        <p className="text-ink-700">
          Phiếu không bị xóa: hệ thống lập <strong>phiếu đảo</strong> {v.direction === "in" ? "chi" : "thu"} cùng số tiền
          {transfer ? " cho cả hai phiếu chuyển tiền" : ""} vào ngày hủy, để sổ quỹ, công nợ và sổ cái trở về như trước.
        </p>
        <Field label="Ngày hủy" hint={data.lockedThrough ? `Sổ đã khóa đến hết ${data.lockedThrough.split("-").reverse().join("/")}: chọn ngày sau đó.` : undefined}>
          {(id) => <input id={id} type="date" className={inputClass} value={date} min={v.date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
        <Field label="Lý do hủy *">
          {(id) => <input id={id} className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="VD: Khách chuyển khoản nhầm, nhập sai số tiền…" maxLength={200} />}
        </Field>
      </div>
    </Modal>
  );
}
