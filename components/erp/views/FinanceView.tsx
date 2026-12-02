"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, Download, Minus, Plus, Trash2 } from "lucide-react";
import { createTransfer, createVoucher, deleteVoucher } from "@/lib/erp/ops";
import { runOp, useData } from "@/lib/erp/store";
import { addMonths, dateVN, daysBetween, money, moneyShort, monthLabel, todayISO } from "@/lib/erp/format";
import { CASH_KINDS, EXPENSE_LABELS, VOUCHER_CATEGORIES } from "@/lib/erp/labels";
import { agingBucket, cashBalances, orderRows, purchaseRows, type AgingBucket, type OrderRow, type PurchaseRow } from "@/lib/erp/selectors";
import { downloadCsv } from "@/lib/erp/csv";
import type { CustomerType, VoucherCategory } from "@/lib/erp/types";
import { AccountSelect, SettleModal } from "../forms";
import {
  Badge, Button, Card, Empty, Field, Modal, NumberInput, PageHeader, ShowMore, Stat, TableWrap, Tabs,
  inputClass, report, td, tdR, th, thR, useLimit,
} from "../ui";

type Tab = "cashbook" | "ar" | "ap" | "cashflow";

const TERMS: Record<CustomerType, number> = { retail: 7, cafe: 15, wholesale: 30, agent: 30 };
const BUCKETS: { id: AgingBucket; label: string }[] = [
  { id: "current", label: "Trong hạn" },
  { id: "1-30", label: "Quá hạn 1–30 ngày" },
  { id: "31-60", label: "Quá hạn 31–60 ngày" },
  { id: "60+", label: "Quá hạn > 60 ngày" },
];

export function FinanceView() {
  const data = useData();
  const [tab, setTab] = useState<Tab>("cashbook");
  const [voucher, setVoucher] = useState<"in" | "out" | null>(null);
  const [transfer, setTransfer] = useState(false);
  const balances = useMemo(() => cashBalances(data), [data]);
  const total = [...balances.values()].reduce((s, v) => s + v, 0);

  return (
    <>
      <PageHeader
        title="Tài chính"
        subtitle="Sổ quỹ tiền mặt & ngân hàng, công nợ phải thu / phải trả và dòng tiền."
        actions={
          <>
            <Button onClick={() => setTransfer(true)}><ArrowRightLeft size={16} /> Chuyển tiền</Button>
            <Button onClick={() => setVoucher("out")}><Minus size={16} /> Phiếu chi</Button>
            <Button variant="primary" onClick={() => setVoucher("in")}><Plus size={16} /> Phiếu thu</Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Tổng tiền" value={moneyShort(total)} />
        {data.cashAccounts.map((a) => (
          <Stat key={a.id} label={a.name} value={money(balances.get(a.id) ?? 0)} sub={CASH_KINDS[a.kind]} />
        ))}
      </div>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "cashbook", label: "Sổ quỹ" },
          { id: "ar", label: "Phải thu khách hàng" },
          { id: "ap", label: "Phải trả nhà cung cấp" },
          { id: "cashflow", label: "Dòng tiền" },
        ]}
      />
      {tab === "cashbook" && <CashBook />}
      {tab === "ar" && <Receivables />}
      {tab === "ap" && <Payables />}
      {tab === "cashflow" && <CashFlow />}
      {voucher && <VoucherModal direction={voucher} onClose={() => setVoucher(null)} />}
      {transfer && <TransferModal onClose={() => setTransfer(false)} />}
    </>
  );
}

function CashBook() {
  const data = useData();
  const [accountId, setAccountId] = useState("");
  const [dir, setDir] = useState<"" | "in" | "out">("");
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const { limit, more, reset } = useLimit();
  const accounts = new Map(data.cashAccounts.map((a) => [a.id, a.name]));
  const list = useMemo(
    () =>
      data.vouchers
        .filter((v) => (!accountId || v.accountId === accountId) && (!dir || v.direction === dir) && (!month || v.date.startsWith(month)))
        .sort((a, b) => (a.date === b.date ? b.code.localeCompare(a.code) : a.date < b.date ? 1 : -1)),
    [data.vouchers, accountId, dir, month]
  );
  const tin = list.filter((v) => v.direction === "in").reduce((s, v) => s + v.amount, 0);
  const tout = list.filter((v) => v.direction === "out").reduce((s, v) => s + v.amount, 0);
  return (
    <Card
      title={
        <div className="flex flex-wrap gap-2 font-normal">
          <select aria-label="Tài khoản" className={`${inputClass} h-9 w-auto`} value={accountId} onChange={(e) => { setAccountId(e.target.value); reset(); }}>
            <option value="">Mọi tài khoản</option>
            {data.cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select aria-label="Loại phiếu" className={`${inputClass} h-9 w-auto`} value={dir} onChange={(e) => { setDir(e.target.value as "" | "in" | "out"); reset(); }}>
            <option value="">Thu & chi</option>
            <option value="in">Phiếu thu</option>
            <option value="out">Phiếu chi</option>
          </select>
          <input aria-label="Tháng" type="month" className={`${inputClass} h-9 w-auto`} value={month} onChange={(e) => { setMonth(e.target.value); reset(); }} />
        </div>
      }
      actions={
        <>
          <span className="text-sm text-ink-500">
            Thu <strong className="text-green-700">{moneyShort(tin)}</strong> · Chi <strong className="text-flag-red">{moneyShort(tout)}</strong>
          </span>
          <Button
            size="sm"
            onClick={() =>
              downloadCsv("so-quy.csv", ["Số phiếu", "Ngày", "Tài khoản", "Loại", "Nội dung", "Đối tượng", "Thu", "Chi", "Ghi chú"],
                list.map((v) => [v.code, v.date, accounts.get(v.accountId) ?? "", VOUCHER_CATEGORIES[v.category], v.label, v.party, v.direction === "in" ? v.amount : "", v.direction === "out" ? v.amount : "", v.note]))
            }
          >
            <Download size={14} /> CSV
          </Button>
        </>
      }
    >
      {list.length ? (
        <>
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Số phiếu</th>
                <th className={th}>Ngày</th>
                <th className={th}>Nội dung</th>
                <th className={th}>Đối tượng</th>
                <th className={th}>Tài khoản</th>
                <th className={thR}>Thu</th>
                <th className={thR}>Chi</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, limit).map((v) => (
                <tr key={v.id}>
                  <td className={td}>{v.code}</td>
                  <td className={td}>{dateVN(v.date)}</td>
                  <td className={td}>
                    <div>{v.label || VOUCHER_CATEGORIES[v.category]}</div>
                    <div className="text-xs text-ink-500">{VOUCHER_CATEGORIES[v.category]}{v.note ? ` · ${v.note}` : ""}</div>
                  </td>
                  <td className={td}>{v.party || "—"}</td>
                  <td className={td}>{accounts.get(v.accountId)}</td>
                  <td className={`${tdR} text-green-700`}>{v.direction === "in" ? money(v.amount) : ""}</td>
                  <td className={`${tdR} text-flag-red`}>{v.direction === "out" ? money(v.amount) : ""}</td>
                  <td className={`${td} text-right`}>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Xóa ${v.code}`}
                      onClick={() => confirm(`Xóa phiếu ${v.code}${v.transferId ? " (và phiếu chuyển tiền đối ứng)" : ""}?`) && report(runOp((d) => deleteVoucher(d, v.id)), "Đã xóa phiếu.")}
                    >
                      <Trash2 size={15} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
        </>
      ) : (
        <Empty>Không có phiếu trong kỳ.</Empty>
      )}
    </Card>
  );
}

function Receivables() {
  const data = useData();
  const today = todayISO();
  const [pay, setPay] = useState<OrderRow | null>(null);
  const rows = useMemo(() => orderRows(data).filter((r) => r.due > 0.5).sort((a, b) => (a.order.date < b.order.date ? -1 : 1)), [data]);
  const withBucket = rows.map((r) => {
    const terms = TERMS[r.customer?.type ?? "retail"];
    return { r, terms, bucket: agingBucket(r.order.date, today, terms), overdue: daysBetween(r.order.date, today) - terms };
  });
  const sums = new Map<AgingBucket, number>();
  for (const x of withBucket) sums.set(x.bucket, (sums.get(x.bucket) ?? 0) + x.r.due);
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {BUCKETS.map((b) => (
          <Stat key={b.id} label={b.label} value={moneyShort(sums.get(b.id) ?? 0)} tone={b.id === "current" ? undefined : (sums.get(b.id) ?? 0) > 0 ? "bad" : undefined} sub={b.id === "current" ? "Hạn: lẻ 7 · quán 15 · sỉ/đại lý 30 ngày" : undefined} />
        ))}
      </div>
      <Card>
        {withBucket.length ? (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Đơn</th>
                <th className={th}>Ngày</th>
                <th className={th}>Khách hàng</th>
                <th className={th}>Tuổi nợ</th>
                <th className={thR}>Tổng đơn</th>
                <th className={thR}>Còn nợ</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {withBucket.map(({ r, bucket, overdue }) => (
                <tr key={r.order.id}>
                  <td className={td}><Link href={`/admin/orders/${r.order.id}`} className="font-medium text-green-700 hover:underline">{r.order.code}</Link></td>
                  <td className={td}>{dateVN(r.order.date)}</td>
                  <td className={td}>{r.customer?.name}</td>
                  <td className={td}>{bucket === "current" ? <Badge tone="neutral">Trong hạn</Badge> : <Badge tone="bad">Quá hạn {overdue} ngày</Badge>}</td>
                  <td className={tdR}>{money(r.total)}</td>
                  <td className={`${tdR} font-medium`}>{money(r.due)}</td>
                  <td className={`${td} text-right`}><Button size="sm" variant="primary" onClick={() => setPay(r)}>Thu tiền</Button></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        ) : (
          <Empty>Không có công nợ phải thu.</Empty>
        )}
      </Card>
      {pay && <SettleModal open onClose={() => setPay(null)} kind="order" refId={pay.order.id} refCode={pay.order.code} party={pay.customer?.name ?? ""} due={pay.due} />}
    </>
  );
}

function Payables() {
  const data = useData();
  const [pay, setPay] = useState<PurchaseRow | null>(null);
  const rows = useMemo(() => purchaseRows(data).filter((r) => r.purchase.status === "received" && r.due > 0.5), [data]);
  const today = todayISO();
  return (
    <>
      <Card>
        {rows.length ? (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Phiếu</th>
                <th className={th}>Ngày nhập</th>
                <th className={th}>Nhà cung cấp</th>
                <th className={th}>Số ngày</th>
                <th className={thR}>Tổng</th>
                <th className={thR}>Còn nợ</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.purchase.id}>
                  <td className={td}>{r.purchase.code}</td>
                  <td className={td}>{dateVN(r.purchase.receivedDate)}</td>
                  <td className={td}>{r.supplierName}</td>
                  <td className={td}>{daysBetween(r.purchase.receivedDate ?? r.purchase.date, today)} ngày</td>
                  <td className={tdR}>{money(r.total)}</td>
                  <td className={`${tdR} font-medium`}>{money(r.due)}</td>
                  <td className={`${td} text-right`}><Button size="sm" variant="primary" onClick={() => setPay(r)}>Thanh toán</Button></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        ) : (
          <Empty>Không có công nợ phải trả.</Empty>
        )}
      </Card>
      {pay && <SettleModal open onClose={() => setPay(null)} kind="purchase" refId={pay.purchase.id} refCode={pay.purchase.code} party={pay.supplierName} due={pay.due} />}
    </>
  );
}

function CashFlow() {
  const data = useData();
  const today = todayISO();
  const months = Array.from({ length: 6 }, (_, i) => addMonths(today, i - 5));
  const cats = Object.keys(VOUCHER_CATEGORIES).filter((c) => c !== "transfer_in" && c !== "transfer_out") as VoucherCategory[];
  const grid = new Map<string, number>();
  for (const v of data.vouchers) {
    const key = `${v.category}|${v.date.slice(0, 7)}`;
    grid.set(key, (grid.get(key) ?? 0) + (v.direction === "in" ? v.amount : -v.amount));
  }
  const cell = (c: string, m: string) => grid.get(`${c}|${m.slice(0, 7)}`) ?? 0;
  const net = (m: string) => cats.reduce((s, c) => s + cell(c, m), 0);
  const balances = months.map((m) => [...cashBalances(data, addMonths(m, 1) > today ? today : `${m.slice(0, 7)}-31`).values()].reduce((s, v) => s + v, 0));
  return (
    <Card title="Báo cáo lưu chuyển tiền tệ theo tháng (phương pháp trực tiếp)">
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Khoản mục</th>
            {months.map((m) => <th key={m} className={thR}>{monthLabel(m)}</th>)}
          </tr>
        </thead>
        <tbody>
          {cats.map((c) => (
            <tr key={c}>
              <td className={td}>{VOUCHER_CATEGORIES[c]}</td>
              {months.map((m) => {
                const v = cell(c, m);
                return <td key={m} className={`${tdR} ${v < 0 ? "text-flag-red" : v > 0 ? "text-green-700" : "text-ink-300"}`}>{v ? moneyShort(v) : "—"}</td>;
              })}
            </tr>
          ))}
          <tr className="bg-cream-050 font-semibold">
            <td className={td}>Lưu chuyển tiền thuần</td>
            {months.map((m) => <td key={m} className={`${tdR} ${net(m) < 0 ? "text-flag-red" : ""}`}>{moneyShort(net(m))}</td>)}
          </tr>
          <tr className="font-semibold">
            <td className={td}>Số dư tiền cuối kỳ</td>
            {balances.map((b, i) => <td key={months[i]} className={tdR}>{moneyShort(b)}</td>)}
          </tr>
        </tbody>
      </TableWrap>
    </Card>
  );
}

function VoucherModal({ direction, onClose }: { direction: "in" | "out"; onClose: () => void }) {
  const data = useData();
  const options =
    direction === "in"
      ? [
          { category: "other_income" as VoucherCategory, label: "Thu nhập khác" },
          { category: "capital" as VoucherCategory, label: "Góp vốn chủ sở hữu" },
        ]
      : [...EXPENSE_LABELS, { label: "Nộp thuế GTGT", category: "tax_payment" as VoucherCategory }];
  const [opt, setOpt] = useState(0);
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState(data.cashAccounts[direction === "in" ? 0 : 1]?.id ?? data.cashAccounts[0]?.id ?? "");
  const [party, setParty] = useState("");
  const [note, setNote] = useState("");
  const chosen = options[opt];
  const save = () => {
    const err = runOp((d) => createVoucher(d, { date, direction, accountId, amount, category: chosen.category, label: chosen.label, party, note })[0]);
    if (report(err, direction === "in" ? "Đã lập phiếu thu." : "Đã lập phiếu chi.")) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={direction === "in" ? "Lập phiếu thu" : "Lập phiếu chi"}
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu phiếu</Button></>}
    >
      {direction === "in" && (
        <p className="mb-3 rounded-lg bg-cream-050 p-3 text-sm text-ink-700">
          Thu tiền bán hàng hãy lập từ <Link className="text-green-700 underline" href="/admin/orders">đơn hàng</Link> hoặc tab “Phải thu” để công nợ được đối trừ chính xác.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Khoản mục" className="sm:col-span-2">
          {(id) => (
            <select id={id} className={inputClass} value={opt} onChange={(e) => setOpt(Number(e.target.value))}>
              {options.map((o, i) => <option key={o.label} value={i}>{o.label} — {VOUCHER_CATEGORIES[o.category]}</option>)}
            </select>
          )}
        </Field>
        <Field label="Số tiền">{(id) => <NumberInput id={id} value={amount} min={0} step={1000} onChange={setAmount} />}</Field>
        <Field label="Ngày">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label={direction === "in" ? "Thu vào" : "Chi từ"} className="sm:col-span-2">{(id) => <AccountSelect id={id} value={accountId} onChange={setAccountId} />}</Field>
        <Field label={direction === "in" ? "Người nộp" : "Người nhận"}>{(id) => <input id={id} className={inputClass} value={party} onChange={(e) => setParty(e.target.value)} />}</Field>
        <Field label="Ghi chú">{(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      </div>
    </Modal>
  );
}

function TransferModal({ onClose }: { onClose: () => void }) {
  const data = useData();
  const [fromId, setFromId] = useState(data.cashAccounts[0]?.id ?? "");
  const [toId, setToId] = useState(data.cashAccounts[1]?.id ?? "");
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const save = () => {
    if (report(runOp((d) => createTransfer(d, { date, fromId, toId, amount, note })), "Đã chuyển tiền.")) onClose();
  };
  return (
    <Modal open onClose={onClose} title="Chuyển tiền nội bộ" footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Chuyển</Button></>}>
      <div className="grid gap-3">
        <Field label="Từ tài khoản">{(id) => <AccountSelect id={id} value={fromId} onChange={setFromId} />}</Field>
        <Field label="Đến tài khoản">{(id) => <AccountSelect id={id} value={toId} onChange={setToId} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Số tiền">{(id) => <NumberInput id={id} value={amount} min={0} step={1000} onChange={setAmount} />}</Field>
          <Field label="Ngày">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        </div>
        <Field label="Ghi chú">{(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nộp tiền mặt vào ngân hàng…" />}</Field>
      </div>
    </Modal>
  );
}
