"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Copy, Download, FileText } from "lucide-react";
import { useData } from "@/lib/erp/store";
import {
  AGING_BUCKETS, allocatePayment, debtsByParty, openPayables, openReceivables, reminderText,
  type DebtKind, type PartyDebt,
} from "@/lib/erp/debts";
import { addDays, dateVN, money, moneyShort, todayISO } from "@/lib/erp/format";
import { downloadCsv } from "@/lib/erp/csv";
import { AccountSelect, SettleModal } from "../forms";
import { Badge, Button, Card, Empty, Field, Modal, NumberInput, Stat, TableWrap, act, inputClass, td, tdR, th, thR, toast } from "../ui";

/**
 * Công nợ phải thu (ar) or phải trả (ap): ageing by due date, one row per
 * customer/supplier with its open documents underneath, one payment over
 * several documents, the party statement, and (customers) a reminder text.
 */
export function DebtsPanel({ kind }: { kind: DebtKind }) {
  const data = useData();
  const today = todayISO();
  const ar = kind === "ar";
  const docs = useMemo(() => (ar ? openReceivables(data, today) : openPayables(data, today)), [data, today, ar]);
  const parties = useMemo(() => debtsByParty(data, docs), [data, docs]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [settle, setSettle] = useState<PartyDebt | null>(null);
  const [single, setSingle] = useState<{ id: string; code: string; party: string; due: number } | null>(null);
  const [remind, setRemind] = useState<PartyDebt | null>(null);
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  const sums = new Map(AGING_BUCKETS.map((b) => [b.id, docs.filter((d) => d.bucket === b.id).reduce((s, d) => s + d.due, 0)]));
  const soon = docs.filter((d) => d.overdue <= 0 && d.dueDate <= addDays(today, 7)).reduce((s, d) => s + d.due, 0);
  const shown = onlyOverdue ? parties.filter((p) => p.maxOverdue > 0) : parties;
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const partyWord = ar ? "Khách hàng" : "Nhà cung cấp";

  const csv = () =>
    downloadCsv(`cong-no-${ar ? "phai-thu" : "phai-tra"}_${today}.csv`,
      ["Đối tượng", "Chứng từ", "Ngày", "Hạn thanh toán", "Tổng", "Đã trả", "Còn nợ", "Quá hạn (ngày)"],
      docs.map((d) => [d.partyName, d.code, d.date, d.dueDate, d.total, d.paid, d.due, Math.max(0, d.overdue)]));

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {AGING_BUCKETS.map((b) => (
          <Stat key={b.id} label={b.label} value={moneyShort(sums.get(b.id) ?? 0)} tone={b.id !== "current" && (sums.get(b.id) ?? 0) > 0 ? "bad" : undefined} />
        ))}
        <Stat label="Đến hạn trong 7 ngày" value={moneyShort(soon)} tone={soon ? "warn" : undefined} />
      </div>
      <Card
        title={`${ar ? "Phải thu theo khách hàng" : "Phải trả theo nhà cung cấp"} · ${money(docs.reduce((s, d) => s + d.due, 0))}`}
        actions={
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-sm text-ink-700">
              <input type="checkbox" checked={onlyOverdue} onChange={(e) => setOnlyOverdue(e.target.checked)} /> Chỉ quá hạn
            </label>
            {docs.length > 0 && <Button size="sm" onClick={csv}><Download size={14} /> CSV</Button>}
          </div>
        }
      >
        <p className="border-b border-line px-4 py-2.5 text-xs text-ink-500">
          Hạn thanh toán tính từ {ar ? "ngày đơn" : "ngày nhận hàng"} theo số ngày đặt cho từng {ar ? "khách (mặc định: lẻ 7, quán 15, sỉ/đại lý 30 ngày)" : "nhà cung cấp (mặc định: nông hộ 0, doanh nghiệp 30 ngày)"}.
          Sửa ở {ar ? "Khách hàng" : "Mua hàng → Nhà cung cấp"}. {ar ? "Thu" : "Trả"} gộp sẽ trừ vào chứng từ đến hạn sớm nhất trước.
        </p>
        {shown.length ? (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>{partyWord}</th>
                <th className={thR}>Hạn</th>
                <th className={thR}>Còn nợ</th>
                <th className={thR}>Trong hạn</th>
                <th className={thR}>Quá hạn</th>
                <th className={th}>Tình trạng</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => {
                const overdue = p.total - p.buckets.current;
                const expanded = open.has(p.partyId);
                const over = p.creditLimit > 0 && p.total > p.creditLimit;
                return (
                  <Fragment key={p.partyId}>
                    <tr className="cursor-pointer hover:bg-cream-050" onClick={() => toggle(p.partyId)}>
                      <td className={td}>
                        <div className="flex items-center gap-1.5 font-medium">
                          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          {p.partyName}
                        </div>
                        <div className="pl-5 text-xs text-ink-500">
                          {p.docs.length} chứng từ{p.phone ? ` · ${p.phone}` : ""}
                          {p.creditLimit > 0 ? ` · hạn mức ${moneyShort(p.creditLimit)}` : ""}
                        </div>
                      </td>
                      <td className={tdR}>{p.terms} ngày</td>
                      <td className={`${tdR} font-medium`}>{money(p.total)}</td>
                      <td className={tdR}>{p.buckets.current ? money(p.buckets.current) : "—"}</td>
                      <td className={`${tdR} ${overdue ? "text-flag-red" : ""}`}>{overdue ? money(overdue) : "—"}</td>
                      <td className={td}>
                        <div className="flex flex-wrap gap-1">
                          {p.maxOverdue > 0 ? <Badge tone="bad">Quá hạn {p.maxOverdue} ngày</Badge> : <Badge tone="neutral">Hạn {dateVN(p.nextDue)}</Badge>}
                          {over && <Badge tone="warn">Vượt hạn mức</Badge>}
                        </div>
                      </td>
                      <td className={`${td} whitespace-nowrap text-right`} onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          {ar && (
                            <Button size="sm" variant="ghost" title="Tin nhắn nhắc nợ" aria-label={`Nhắc nợ ${p.partyName}`} onClick={() => setRemind(p)}>
                              <Copy size={15} />
                            </Button>
                          )}
                          <Link
                            href={`/admin/finance/statement?kind=${kind}&id=${p.partyId}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-sm text-ink-700 hover:bg-cream-050"
                            title="Sổ chi tiết / biên bản đối chiếu công nợ"
                          >
                            <FileText size={15} /> Đối chiếu
                          </Link>
                          <Button size="sm" variant="primary" onClick={() => setSettle(p)}>{ar ? "Thu tiền" : "Trả tiền"}</Button>
                        </div>
                      </td>
                    </tr>
                    {expanded &&
                      p.docs.map((d) => (
                        <tr key={d.id} className="bg-cream-050/60 text-sm">
                          <td className={`${td} pl-10`}>
                            {ar ? (
                              <Link href={`/admin/orders/${d.id}`} className="text-green-700 hover:underline">{d.code}</Link>
                            ) : (
                              d.code
                            )}
                            <span className="ml-2 text-xs text-ink-500">{dateVN(d.date)}</span>
                          </td>
                          <td className={tdR}>{dateVN(d.dueDate)}</td>
                          <td className={tdR}>{money(d.due)}</td>
                          <td className={tdR} colSpan={2}>
                            <span className="text-xs text-ink-500">Tổng {money(d.total)} · đã trả {money(d.paid)}</span>
                          </td>
                          <td className={td}>{d.overdue > 0 ? <span className="text-xs text-flag-red">Quá hạn {d.overdue} ngày</span> : <span className="text-xs text-ink-500">Còn {-d.overdue} ngày</span>}</td>
                          <td className={`${td} text-right`}>
                            <Button size="sm" onClick={() => setSingle({ id: d.id, code: d.code, party: d.partyName, due: d.due })}>{ar ? "Thu đơn này" : "Trả phiếu này"}</Button>
                          </td>
                        </tr>
                      ))}
                  </Fragment>
                );
              })}
            </tbody>
          </TableWrap>
        ) : (
          <Empty>{onlyOverdue ? "Không có khoản nào quá hạn." : ar ? "Không có công nợ phải thu." : "Không có công nợ phải trả."}</Empty>
        )}
      </Card>
      {settle && <PartySettleModal party={settle} onClose={() => setSettle(null)} />}
      {single && <SettleModal open onClose={() => setSingle(null)} kind={ar ? "order" : "purchase"} refId={single.id} refCode={single.code} party={single.party} due={single.due} />}
      {remind && <ReminderModal party={remind} onClose={() => setRemind(null)} />}
    </>
  );
}

function PartySettleModal({ party, onClose }: { party: PartyDebt; onClose: () => void }) {
  const data = useData();
  const ar = party.kind === "ar";
  const [amount, setAmount] = useState(party.total);
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState(data.cashAccounts.find((a) => a.kind === "bank")?.id ?? data.cashAccounts[0]?.id ?? "");
  const [note, setNote] = useState("");
  const { allocations, left } = allocatePayment(party.docs, amount || 0);
  const save = async () => {
    const ok = await act(
      { type: "settleParty", input: { kind: party.kind, partyId: party.partyId, date, accountId, amount, note } },
      `Đã lập ${allocations.length} phiếu ${ar ? "thu" : "chi"}.`
    );
    if (ok) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`${ar ? "Thu tiền" : "Trả tiền"} · ${party.partyName}`}
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save} disabled={!(amount > 0) || left > 0}>{ar ? "Lập phiếu thu" : "Lập phiếu chi"} · {money(amount || 0)}</Button></>}
    >
      <p className="mb-3 text-sm text-ink-500">Tổng còn nợ <strong className="text-ink-900">{money(party.total)}</strong> trên {party.docs.length} chứng từ.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Số tiền">{(id) => <NumberInput id={id} value={amount} onChange={setAmount} min={0} />}</Field>
        <Field label="Ngày">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label={ar ? "Thu vào tài khoản" : "Chi từ tài khoản"} className="sm:col-span-2">{(id) => <AccountSelect id={id} value={accountId} onChange={setAccountId} />}</Field>
        <Field label="Ghi chú" className="sm:col-span-2">{(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: CK ngày 17/12, UNC số…" />}</Field>
      </div>
      <h3 className="mb-1 mt-4 text-sm font-semibold">Phân bổ (đến hạn sớm nhất trước)</h3>
      <ul className="grid gap-1 text-sm">
        {allocations.map((a) => (
          <li key={a.doc.id} className="flex justify-between">
            <span>{a.doc.code} · hạn {dateVN(a.doc.dueDate)}{a.amount < a.doc.due ? ` · còn lại ${money(a.doc.due - a.amount)}` : ""}</span>
            <span className="tabular-nums">{money(a.amount)}</span>
          </li>
        ))}
      </ul>
      {left > 0 && <p className="mt-2 text-sm text-flag-red">Vượt tổng công nợ {money(left)}. Tiền trả trước hãy ghi vào đơn hoặc phiếu nhập cụ thể.</p>}
    </Modal>
  );
}

function ReminderModal({ party, onClose }: { party: PartyDebt; onClose: () => void }) {
  const data = useData();
  const [text, setText] = useState(() => reminderText(data, party, todayISO()));
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    toast("Đã chép tin nhắn nhắc nợ.");
  };
  return (
    <Modal open onClose={onClose} title={`Nhắc nợ · ${party.partyName}`} footer={<><Button onClick={onClose}>Đóng</Button><Button variant="primary" onClick={copy}><Copy size={14} /> Chép tin nhắn</Button></>}>
      <p className="mb-2 text-sm text-ink-500">Sửa nếu cần rồi chép để gửi qua Zalo hoặc email{party.phone ? ` (${party.phone})` : ""}.</p>
      <textarea className={`${inputClass} h-64 py-2 font-mono text-xs`} value={text} onChange={(e) => setText(e.target.value)} aria-label="Nội dung nhắc nợ" />
    </Modal>
  );
}
