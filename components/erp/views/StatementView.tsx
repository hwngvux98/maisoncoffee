"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { useData } from "@/lib/erp/store";
import { partyStatement, type DebtKind } from "@/lib/erp/debts";
import { dateVN, money, startOfMonth, todayISO } from "@/lib/erp/format";
import { downloadCsv } from "@/lib/erp/csv";
import { Button, Field, inputClass } from "../ui";

/**
 * Sổ chi tiết công nợ of one customer or supplier, laid out as a biên bản
 * đối chiếu công nợ that prints on A4 for both sides to sign.
 */
export function StatementView({ kind: initialKind, id: initialId }: { kind: DebtKind; id: string }) {
  const data = useData();
  const [kind, setKind] = useState<DebtKind>(initialKind);
  const [partyId, setPartyId] = useState(initialId);
  const [from, setFrom] = useState(() => `${todayISO().slice(0, 4)}-01-01`);
  const [to, setTo] = useState(todayISO());
  const ar = kind === "ar";
  const parties = ar
    ? data.customers.map((c) => ({ id: c.id, name: c.name, code: c.code, address: c.address, taxCode: c.taxCode, phone: c.phone }))
    : data.suppliers.map((s) => ({ id: s.id, name: s.name, code: s.code, address: s.address, taxCode: s.taxCode ?? s.idNumber ?? "", phone: s.phone }));
  const party = parties.find((p) => p.id === partyId);
  const st = useMemo(() => (party ? partyStatement(data, kind, party.id, from, to) : null), [data, kind, party, from, to]);
  const company = data.company;
  // Who owes whom at the end: positive = the customer owes us / we owe the supplier.
  const closing = st?.closing ?? 0;
  const debtor = ar ? (closing >= 0 ? party?.name : company.name) : closing >= 0 ? company.name : party?.name;
  const creditor = ar ? (closing >= 0 ? company.name : party?.name) : closing >= 0 ? party?.name : company.name;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-end gap-3 print:hidden">
        <Link href="/admin/finance" className="mb-2 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-900"><ArrowLeft size={14} /> Tài chính</Link>
        <Field label="Loại">
          {(id) => (
            <select id={id} className={inputClass} value={kind} onChange={(e) => { setKind(e.target.value as DebtKind); setPartyId(""); }}>
              <option value="ar">Khách hàng (phải thu)</option>
              <option value="ap">Nhà cung cấp (phải trả)</option>
            </select>
          )}
        </Field>
        <Field label={ar ? "Khách hàng" : "Nhà cung cấp"} className="min-w-64 flex-1">
          {(id) => (
            <select id={id} className={inputClass} value={partyId} onChange={(e) => setPartyId(e.target.value)}>
              <option value="">— Chọn —</option>
              {parties.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
            </select>
          )}
        </Field>
        <Field label="Từ ngày">{(id) => <input id={id} type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value || startOfMonth(todayISO()))} />}</Field>
        <Field label="Đến ngày">{(id) => <input id={id} type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value || todayISO())} />}</Field>
        {st && (
          <div className="mb-0.5 flex gap-2">
            <Button
              onClick={() =>
                downloadCsv(`doi-chieu-cong-no_${party?.code}_${from}_${to}.csv`, ["Ngày", "Chứng từ", "Diễn giải", ar ? "Phát sinh tăng (bán hàng)" : "Phát sinh tăng (mua hàng)", ar ? "Phát sinh giảm (đã thu)" : "Phát sinh giảm (đã trả)", "Số dư"], [
                  [from, "", "Số dư đầu kỳ", "", "", st.opening],
                  ...st.lines.map((l) => [l.date, l.ref, l.description, l.increase || "", l.decrease || "", l.balance]),
                  [to, "", "Số dư cuối kỳ", st.totalIncrease, st.totalDecrease, st.closing],
                ])
              }
            >
              <Download size={15} /> CSV
            </Button>
            <Button variant="primary" onClick={() => window.print()}><Printer size={15} /> In / lưu PDF</Button>
          </div>
        )}
      </div>

      {!st || !party ? (
        <p className="rounded-xl border border-line bg-white p-8 text-center text-sm text-ink-500 print:hidden">Chọn {ar ? "khách hàng" : "nhà cung cấp"} để xem sổ chi tiết công nợ.</p>
      ) : (
        <article className="rounded-xl border border-line bg-white p-8 text-[13px] leading-relaxed text-ink-900 print:border-0 print:p-0">
          <header className="mb-5 text-center">
            <p className="text-xs uppercase tracking-wide text-ink-500">Cộng hòa xã hội chủ nghĩa Việt Nam · Độc lập – Tự do – Hạnh phúc</p>
            <h1 className="mt-3 text-lg font-bold uppercase">Biên bản đối chiếu công nợ</h1>
            <p>Từ ngày {dateVN(from)} đến ngày {dateVN(to)}</p>
          </header>
          <div className="mb-4 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
            <section>
              <h2 className="font-semibold">{ar ? "Bên bán (Bên A)" : "Bên mua (Bên A)"}: {company.name}</h2>
              {company.address && <p>Địa chỉ: {company.address}</p>}
              {company.taxCode && <p>MST: {company.taxCode}</p>}
              {company.phone && <p>Điện thoại: {company.phone}</p>}
            </section>
            <section>
              <h2 className="font-semibold">{ar ? "Bên mua (Bên B)" : "Bên bán (Bên B)"}: {party.name}</h2>
              {party.address && <p>Địa chỉ: {party.address}</p>}
              {party.taxCode && <p>{ar || data.suppliers.find((s) => s.id === party.id)?.kind !== "farmer" ? "MST" : "CCCD"}: {party.taxCode}</p>}
              {party.phone && <p>Điện thoại: {party.phone}</p>}
            </section>
          </div>
          <p className="mb-2">Hai bên cùng đối chiếu công nợ phát sinh trong kỳ như sau (đơn vị: đồng):</p>
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-cream-050">
                <th className="border border-line px-2 py-1.5 text-left">Ngày</th>
                <th className="border border-line px-2 py-1.5 text-left">Chứng từ</th>
                <th className="border border-line px-2 py-1.5 text-left">Diễn giải</th>
                <th className="border border-line px-2 py-1.5 text-right">{ar ? "Bán hàng" : "Mua hàng"}</th>
                <th className="border border-line px-2 py-1.5 text-right">{ar ? "Đã thanh toán" : "Đã thanh toán"}</th>
                <th className="border border-line px-2 py-1.5 text-right">Còn nợ</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              <tr className="font-medium">
                <td className="border border-line px-2 py-1" colSpan={5}>Số dư đầu kỳ</td>
                <td className="border border-line px-2 py-1 text-right">{money(st.opening)}</td>
              </tr>
              {st.lines.map((l, i) => (
                <tr key={i}>
                  <td className="border border-line px-2 py-1 whitespace-nowrap">{dateVN(l.date)}</td>
                  <td className="border border-line px-2 py-1 whitespace-nowrap">{l.ref}</td>
                  <td className="border border-line px-2 py-1">{l.description}</td>
                  <td className="border border-line px-2 py-1 text-right">{l.increase ? money(l.increase) : ""}</td>
                  <td className="border border-line px-2 py-1 text-right">{l.decrease ? money(l.decrease) : ""}</td>
                  <td className="border border-line px-2 py-1 text-right">{money(l.balance)}</td>
                </tr>
              ))}
              {!st.lines.length && (
                <tr><td className="border border-line px-2 py-2 text-center text-ink-500" colSpan={6}>Không có phát sinh trong kỳ.</td></tr>
              )}
              <tr className="font-semibold">
                <td className="border border-line px-2 py-1" colSpan={3}>Cộng phát sinh / Số dư cuối kỳ</td>
                <td className="border border-line px-2 py-1 text-right">{money(st.totalIncrease)}</td>
                <td className="border border-line px-2 py-1 text-right">{money(st.totalDecrease)}</td>
                <td className="border border-line px-2 py-1 text-right">{money(st.closing)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-4">
            {closing === 0 ? (
              <>Tính đến ngày {dateVN(to)}, hai bên <strong>không còn công nợ</strong> với nhau.</>
            ) : (
              <>Tính đến ngày {dateVN(to)}, <strong>{debtor}</strong> còn phải thanh toán cho <strong>{creditor}</strong> số tiền <strong>{money(Math.abs(closing))}</strong>.</>
            )}
          </p>
          <p className="mt-1">Biên bản lập thành 02 bản, mỗi bên giữ 01 bản. Nếu có sai lệch, đề nghị Bên B phản hồi trong vòng 07 ngày kể từ ngày nhận; quá hạn coi như đã xác nhận.</p>
          <div className="mt-8 grid grid-cols-2 gap-6 text-center">
            <div>
              <p className="font-semibold">Đại diện Bên A</p>
              <p className="text-xs text-ink-500">(Ký, ghi rõ họ tên, đóng dấu)</p>
            </div>
            <div>
              <p className="font-semibold">Đại diện Bên B</p>
              <p className="text-xs text-ink-500">(Ký, ghi rõ họ tên, đóng dấu)</p>
            </div>
          </div>
          <div className="h-24" />
        </article>
      )}
    </div>
  );
}
