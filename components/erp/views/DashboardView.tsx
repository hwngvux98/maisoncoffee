"use client";

import { useMemo } from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { useCan, useData } from "@/lib/erp/store";
import { buildJournal, profitAndLoss } from "@/lib/erp/ledger";
import { addMonths, dateVN, endOfMonth, money, moneyShort, monthLabel, qty, startOfMonth, todayISO } from "@/lib/erp/format";
import { CHANNELS, ORDER_STATUS } from "@/lib/erp/labels";
import {
  cashBalances,
  lowStock,
  monthlySeries,
  orderRows,
  purchaseRows,
  salesByChannel,
  salesByItem,
  stockMap,
} from "@/lib/erp/selectors";
import { Badge, Card, Empty, PageHeader, Stat, TableWrap, td, tdR, th, thR } from "../ui";
import { BarList, ColumnChart } from "../BarChart";

function pctChange(cur: number, prev: number) {
  if (!prev) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}

export function DashboardView() {
  const data = useData();
  const finance = useCan("finance");
  const today = todayISO();
  const m = useMemo(() => {
    const rows = orderRows(data);
    const journal = buildJournal(data);
    const monthStart = startOfMonth(today);
    const prevStart = addMonths(today, -1);
    const pl = profitAndLoss(journal, monthStart, endOfMonth(today));
    // Same days of the previous month (1 → today's day), capped at that month's end
    const sameDay = `${prevStart.slice(0, 8)}${today.slice(8, 10)}`;
    const plPrev = profitAndLoss(journal, prevStart, sameDay < endOfMonth(prevStart) ? sameDay : endOfMonth(prevStart));
    const stock = stockMap(data);
    const cash = [...cashBalances(data).values()].reduce((s, v) => s + v, 0);
    const ar = rows.reduce((s, r) => s + r.due, 0);
    const ap = purchaseRows(data).reduce((s, r) => s + (r.purchase.status === "received" ? r.due : 0), 0);
    const monthOrders = rows.filter((r) => r.order.date >= monthStart && r.order.status !== "cancelled");
    const pending = rows
      .filter((r) => ["draft", "confirmed", "shipping"].includes(r.order.status))
      .sort((a, b) => (a.order.date < b.order.date ? 1 : -1));
    const series = monthlySeries(data, rows, today, 6);
    const channels = salesByChannel(rows, monthStart, endOfMonth(today));
    const top = [...salesByItem(data, addMonths(today, -2), endOfMonth(today))]
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .slice(0, 5);
    return { rows, pl, plPrev, stock, cash, ar, ap, monthOrders, pending, series, channels, top, low: lowStock(data, stock) };
  }, [data, today]);

  const itemName = (id: string) => data.items.find((i) => i.id === id)?.name ?? id;
  const revChange = pctChange(m.pl.revenue, m.plPrev.revenue);
  const margin = m.pl.revenue ? (m.pl.grossProfit / m.pl.revenue) * 100 : 0;

  return (
    <>
      <PageHeader title="Tổng quan" subtitle={`Hôm nay ${dateVN(today)} · số liệu tháng ${Number(today.slice(5, 7))}/${today.slice(0, 4)}`} />
      {data.orders.length === 0 && (
        <Card className="mb-4 border-gold-500/50">
          <div className="space-y-2 p-4 text-sm">
            <p className="font-semibold text-ink-900">Chưa có dữ liệu giao dịch — bắt đầu thế nào?</p>
            <ol className="list-decimal space-y-1 pl-5 text-ink-700">
              <li>
                Kiểm tra <Link className="text-green-700 underline" href="/admin/settings">tài khoản tiền & số dư đầu kỳ</Link>, danh mục{" "}
                <Link className="text-green-700 underline" href="/admin/inventory">mặt hàng, giá bán, định mức</Link>.
              </li>
              <li>Nhập tồn kho đầu kỳ bằng “Kiểm kê / điều chỉnh” hoặc phiếu mua hàng.</li>
              <li>Thêm khách hàng, nhà cung cấp rồi bắt đầu tạo đơn.</li>
            </ol>
            <p className="text-ink-500">
              Đã dùng bản cũ trên trình duyệt hoặc có file sao lưu? Vào <Link className="text-green-700 underline" href="/admin/settings">Cài đặt</Link> để đưa dữ liệu lên. Muốn xem thử? Nạp dữ liệu mẫu ở Cài đặt.
            </p>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Stat
          label="Doanh thu tháng này"
          value={moneyShort(m.pl.revenue)}
          sub={revChange === null ? "—" : `${revChange >= 0 ? "▲" : "▼"} ${Math.abs(revChange).toFixed(1)}% so với cùng kỳ tháng trước`}
          tone={revChange !== null && revChange < 0 ? "warn" : "good"}
        />
        {finance && <Stat label="Lợi nhuận gộp" value={moneyShort(m.pl.grossProfit)} sub={`Biên gộp ${margin.toFixed(1)}%`} />}
        {finance && <Stat label="Lợi nhuận ròng tháng" value={moneyShort(m.pl.netProfit)} tone={m.pl.netProfit < 0 ? "bad" : "good"} sub={m.pl.netProfit < 0 ? "Đang lỗ" : "Sau chi phí"} />}
        <Stat label="Đơn hàng tháng" value={m.monthOrders.length} sub={`${m.pending.length} đơn cần xử lý`} tone={m.pending.length ? "warn" : undefined} />
        {finance && <Stat label="Tiền hiện có" value={moneyShort(m.cash)} sub="Tiền mặt + ngân hàng + ví" />}
        {finance && <Stat label="Phải thu / Phải trả" value={`${moneyShort(m.ar)} / ${moneyShort(m.ap)}`} sub="Công nợ khách / NCC" />}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card title="Doanh thu 6 tháng gần nhất" className="xl:col-span-2">
          <div className="p-4">
            <ColumnChart
              ariaLabel="Doanh thu theo tháng"
              bars={m.series.map((p) => ({
                key: p.month,
                label: monthLabel(p.month),
                value: p.revenue,
                detail: `${money(p.revenue)} · ${p.orders} đơn`,
              }))}
            />
          </div>
        </Card>
        <Card title="Doanh thu theo kênh (tháng này)">
          <div className="p-4">
            {m.channels.length ? (
              <BarList rows={m.channels.map(([c, v]) => ({ key: c, label: CHANNELS[c], value: v }))} />
            ) : (
              <Empty>Chưa có doanh thu trong tháng.</Empty>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card
          title="Đơn hàng cần xử lý"
          className="xl:col-span-2"
          actions={<Link href="/admin/orders" className="text-sm font-medium text-green-700 hover:underline">Tất cả đơn</Link>}
        >
          {m.pending.length ? (
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Mã đơn</th>
                  <th className={th}>Ngày</th>
                  <th className={th}>Khách hàng</th>
                  <th className={th}>Trạng thái</th>
                  <th className={thR}>Tổng tiền</th>
                </tr>
              </thead>
              <tbody>
                {m.pending.slice(0, 8).map((r) => (
                  <tr key={r.order.id}>
                    <td className={td}>
                      <Link className="font-medium text-green-700 hover:underline" href={`/admin/orders/${r.order.id}`}>
                        {r.order.code}
                      </Link>
                    </td>
                    <td className={td}>{dateVN(r.order.date)}</td>
                    <td className={td}>{r.customer?.name}</td>
                    <td className={td}>
                      <Badge tone={ORDER_STATUS[r.order.status].tone}>{ORDER_STATUS[r.order.status].label}</Badge>
                    </td>
                    <td className={tdR}>{money(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          ) : (
            <Empty>Không có đơn nào đang chờ. 🎉</Empty>
          )}
        </Card>

        <div className="space-y-4">
          <Card
            title={
              <span className="flex items-center gap-2">
                {m.low.length > 0 && <TriangleAlert size={16} className="text-amber-600" />}
                Cảnh báo tồn kho
              </span>
            }
            actions={<Link href="/admin/inventory" className="text-sm font-medium text-green-700 hover:underline">Kho</Link>}
          >
            {m.low.length ? (
              <ul className="divide-y divide-line">
                {m.low.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <span className="truncate">{i.name}</span>
                    <span className="whitespace-nowrap tabular-nums text-amber-700">
                      {qty(m.stock.get(i.id) ?? 0)} / {qty(i.reorderPoint)} {i.unit}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Tồn kho đều trên mức tối thiểu.</Empty>
            )}
          </Card>
          <Card title="Sản phẩm bán chạy (3 tháng)">
            <div className="p-4">
              {m.top.length ? (
                <BarList rows={m.top.map(([id, s]) => ({ key: id, label: `${itemName(id)} · ${qty(s.qty)}`, value: s.revenue }))} />
              ) : (
                <Empty>Chưa có dữ liệu.</Empty>
              )}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
