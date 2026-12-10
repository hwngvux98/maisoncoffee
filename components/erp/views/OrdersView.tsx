"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Plus, Search } from "lucide-react";
import { useData, useRole } from "@/lib/erp/store";
import { dateVN, money, moneyShort } from "@/lib/erp/format";
import { CHANNELS, ORDER_STATUS } from "@/lib/erp/labels";
import { orderRows, type PayStatus } from "@/lib/erp/selectors";
import type { OrderStatus, SalesChannel } from "@/lib/erp/types";
import { downloadCsv } from "@/lib/erp/csv";
import { Badge, Button, Card, Empty, PageHeader, ShowMore, Stat, TableWrap, inputClass, td, tdR, th, thR, useLimit } from "../ui";

export const PAY_STATUS: Record<PayStatus, { label: string; tone: "neutral" | "warn" | "good" | "bad" }> = {
  na: { label: "—", tone: "neutral" },
  unpaid: { label: "Chưa thu", tone: "bad" },
  partial: { label: "Thu một phần", tone: "warn" },
  paid: { label: "Đã thu đủ", tone: "good" },
};

export function OrdersView() {
  const data = useData();
  const role = useRole();
  const rows = useMemo(() => orderRows(data).sort((a, b) => (a.order.date === b.order.date ? b.order.code.localeCompare(a.order.code) : a.order.date < b.order.date ? 1 : -1)), [data]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [channel, setChannel] = useState<SalesChannel | "">("");
  const [pay, setPay] = useState<PayStatus | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { limit, more, reset } = useLimit();

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!status || r.order.status === status) &&
        (!channel || r.order.channel === channel) &&
        (!pay || r.payStatus === pay) &&
        (!from || r.order.date >= from) &&
        (!to || r.order.date <= to) &&
        (!needle || r.order.code.toLowerCase().includes(needle) || (r.customer?.name.toLowerCase().includes(needle) ?? false) || (r.customer?.phone.includes(needle) ?? false))
    );
  }, [rows, q, status, channel, pay, from, to]);

  const live = filtered.filter((r) => r.order.status !== "cancelled" && r.order.status !== "draft");
  const totalRevenue = live.reduce((s, r) => s + r.total, 0);
  const totalDue = live.reduce((s, r) => s + r.due, 0);

  const exportCsv = () =>
    downloadCsv(
      "don-hang.csv",
      ["Mã đơn", "Ngày", "Khách hàng", "Kênh", "Trạng thái", "Tổng tiền", "Đã thu", "Còn nợ"],
      filtered.map((r) => [r.order.code, r.order.date, r.customer?.name ?? "", CHANNELS[r.order.channel], ORDER_STATUS[r.order.status].label, r.total, r.paid, r.due])
    );

  const onFilter = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    reset();
  };

  return (
    <>
      <PageHeader
        title="Đơn hàng"
        subtitle="Quản lý đơn bán lẻ, sàn TMĐT và B2B. Xác nhận đơn sẽ tự động trừ tồn kho."
        actions={
          <>
            <Button onClick={exportCsv}><Download size={16} /> Xuất CSV</Button>
            {(role === "admin" || role === "sales") && (
              <Link href="/admin/orders/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-green-700 px-4 text-sm font-medium text-cream-050 hover:bg-green-800">
                <Plus size={16} /> Tạo đơn
              </Link>
            )}
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Số đơn (lọc)" value={filtered.length} />
        <Stat label="Giá trị đơn hợp lệ" value={moneyShort(totalRevenue)} />
        <Stat label="Còn phải thu" value={moneyShort(totalDue)} tone={totalDue ? "warn" : undefined} sub={totalDue ? "Theo bộ lọc hiện tại" : undefined} />
        <Stat label="Đơn chờ xử lý" value={rows.filter((r) => ["draft", "confirmed", "shipping"].includes(r.order.status)).length} />
      </div>

      <Card>
        <div className="grid gap-2 border-b border-line p-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="relative lg:col-span-2">
            <span className="sr-only">Tìm kiếm</span>
            <Search size={16} className="absolute left-3 top-3 text-ink-500" />
            <input className={`${inputClass} pl-9`} placeholder="Mã đơn, tên, SĐT…" value={q} onChange={(e) => onFilter(setQ)(e.target.value)} />
          </label>
          <select aria-label="Trạng thái" className={inputClass} value={status} onChange={(e) => onFilter(setStatus)(e.target.value as OrderStatus | "")}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select aria-label="Kênh" className={inputClass} value={channel} onChange={(e) => onFilter(setChannel)(e.target.value as SalesChannel | "")}>
            <option value="">Mọi kênh</option>
            {Object.entries(CHANNELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select aria-label="Thanh toán" className={inputClass} value={pay} onChange={(e) => onFilter(setPay)(e.target.value as PayStatus | "")}>
            <option value="">Mọi thanh toán</option>
            <option value="unpaid">Chưa thu</option>
            <option value="partial">Thu một phần</option>
            <option value="paid">Đã thu đủ</option>
          </select>
          <div className="flex gap-2">
            <input aria-label="Từ ngày" type="date" className={inputClass} value={from} onChange={(e) => onFilter(setFrom)(e.target.value)} />
            <input aria-label="Đến ngày" type="date" className={inputClass} value={to} onChange={(e) => onFilter(setTo)(e.target.value)} />
          </div>
        </div>
        {filtered.length ? (
          <>
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Mã đơn</th>
                  <th className={th}>Ngày</th>
                  <th className={th}>Khách hàng</th>
                  <th className={th}>Kênh</th>
                  <th className={th}>Trạng thái</th>
                  <th className={th}>Thanh toán</th>
                  <th className={thR}>Tổng tiền</th>
                  <th className={thR}>Còn nợ</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, limit).map((r) => (
                  <tr key={r.order.id}>
                    <td className={td}>
                      <Link className="font-medium text-green-700 hover:underline" href={`/admin/orders/${r.order.id}`}>{r.order.code}</Link>
                    </td>
                    <td className={td}>{dateVN(r.order.date)}</td>
                    <td className={td}>{r.customer?.name ?? "—"}</td>
                    <td className={td}>{CHANNELS[r.order.channel]}</td>
                    <td className={td}><Badge tone={ORDER_STATUS[r.order.status].tone}>{ORDER_STATUS[r.order.status].label}</Badge></td>
                    <td className={td}><Badge tone={PAY_STATUS[r.payStatus].tone}>{PAY_STATUS[r.payStatus].label}</Badge></td>
                    <td className={tdR}>{money(r.total)}</td>
                    <td className={tdR}>{r.due > 0 ? money(r.due) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <ShowMore shown={Math.min(limit, filtered.length)} total={filtered.length} onMore={more} />
          </>
        ) : (
          <Empty>Không có đơn hàng phù hợp.</Empty>
        )}
      </Card>
    </>
  );
}
