"use client";

import { VoucherActions } from "../VoidVoucher";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Printer, Trash2 } from "lucide-react";
import { isPosted, orderPaid, orderTotals } from "@/lib/erp/ops";
import { useData, useRole } from "@/lib/erp/store";
import { dateVN, money, qty, todayISO } from "@/lib/erp/format";
import { CHANNELS, CUSTOMER_TYPES, ORDER_STATUS } from "@/lib/erp/labels";
import type { OrderStatus } from "@/lib/erp/types";
import { SettleModal } from "../forms";
import { Badge, Button, Card, Empty, PageHeader, TableWrap, act, td, tdR, th, thR } from "../ui";
import { OrderFormView } from "./OrderFormView";

export function OrderDetailView({ id, edit }: { id: string; edit?: boolean }) {
  const data = useData();
  const role = useRole();
  const sells = role === "admin" || role === "sales";
  const ships = sells || role === "production";
  const router = useRouter();
  const [payOpen, setPayOpen] = useState(false);
  const order = data.orders.find((o) => o.id === id);
  if (!order) return <Empty>Không tìm thấy đơn hàng. <Link className="text-green-700 underline" href="/admin/orders">Quay lại danh sách</Link></Empty>;
  if (edit) return order.status === "draft" ? <OrderFormView order={order} /> : <Empty>Chỉ sửa được đơn nháp.</Empty>;

  const customer = data.customers.find((c) => c.id === order.customerId);
  const t = orderTotals(order);
  const paid = orderPaid(data, order.id);
  const due = isPosted(order.status) ? t.total - paid : 0;
  const receipts = data.vouchers.filter((v) => v.refType === "order" && v.refId === order.id);
  const saleMoves = data.stockMoves.filter((m) => m.kind === "sale" && m.refId === order.id);
  const cogs = saleMoves.reduce((s, m) => s + -m.qty * m.unitCost, 0);
  const st = ORDER_STATUS[order.status];

  const change = (status: OrderStatus, msg: string) => {
    if (status === "cancelled" && !confirm(`Hủy đơn ${order.code}? Hàng sẽ được hoàn lại kho${isPosted(order.status) ? " và doanh thu được ghi giảm vào hôm nay" : ""}.`)) return;
    void act({ type: "setOrderStatus", id: order.id, status, date: todayISO() }, msg);
  };

  return (
    <>
      <div className="mb-3 print:hidden">
        <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-900">
          <ArrowLeft size={16} /> Đơn hàng
        </Link>
      </div>
      <PageHeader
        title={`Đơn ${order.code}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge> {dateVN(order.date)} · {CHANNELS[order.channel]}
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            {order.status === "draft" && sells && (
              <>
                <Button
                  variant="danger"
                  onClick={async () => {
                    if (!confirm("Xóa đơn nháp này?")) return;
                    if (await act({ type: "deleteOrder", id: order.id }, "Đã xóa đơn nháp.")) router.push("/admin/orders");
                  }}
                >
                  <Trash2 size={16} /> Xóa
                </Button>
                <Link href={`/admin/orders/${order.id}?edit=1`} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line-strong bg-white px-4 text-sm font-medium hover:bg-cream-050">
                  <Pencil size={16} /> Sửa
                </Link>
                <Button variant="primary" onClick={() => change("confirmed", "Đã xác nhận đơn, kho đã được trừ.")}>Xác nhận đơn</Button>
              </>
            )}
            {(order.status === "confirmed" || order.status === "shipping") && (
              <>
                {sells && <Button variant="danger" onClick={() => change("cancelled", "Đã hủy đơn, hàng đã hoàn kho.")}>Hủy đơn</Button>}
                {order.status === "confirmed" && ships && <Button onClick={() => change("shipping", "Đơn đang giao.")}>Giao hàng</Button>}
                {ships && <Button variant="primary" onClick={() => change("completed", "Đơn đã hoàn thành.")}>Hoàn thành</Button>}
              </>
            )}
            {due > 0 && role !== "production" && <Button variant="primary" onClick={() => setPayOpen(true)}>Thu tiền</Button>}
            <Button onClick={() => window.print()}><Printer size={16} /> In</Button>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card title="Sản phẩm">
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Sản phẩm</th>
                  <th className={thR}>SL</th>
                  <th className={thR}>Đơn giá</th>
                  <th className={thR}>Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((l, i) => {
                  const item = data.items.find((x) => x.id === l.itemId);
                  return (
                    <tr key={i}>
                      <td className={td}>
                        <div className="font-medium">{item?.name}</div>
                        <div className="text-xs text-ink-500">{item?.sku}</div>
                        {l.option && <div className="text-xs font-medium text-green-700">{l.option}</div>}
                      </td>
                      <td className={tdR}>{qty(l.qty)} {item?.unit}</td>
                      <td className={tdR}>{money(l.price)}</td>
                      <td className={tdR}>{money(l.qty * l.price)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
            <dl className="ml-auto max-w-xs space-y-1 border-t border-line p-4 text-sm">
              <Line label="Tạm tính" value={money(t.subtotal)} />
              {order.discount > 0 && <Line label="Chiết khấu" value={`− ${money(order.discount)}`} />}
              {t.vat > 0 && <Line label={`Thuế GTGT ${Math.round(order.vatRate * 100)}%`} value={money(t.vat)} />}
              {order.shippingFee > 0 && <Line label="Vận chuyển" value={money(order.shippingFee)} />}
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                <dt>Tổng cộng</dt>
                <dd className="tabular-nums">{money(t.total)}</dd>
              </div>
              <Line label="Đã thu" value={money(paid)} />
              <div className="flex justify-between font-semibold text-flag-red">
                <dt>Còn nợ</dt>
                <dd className="tabular-nums">{money(due)}</dd>
              </div>
            </dl>
          </Card>

          <Card title="Phiếu thu" className="print:hidden">
            {receipts.length ? (
              <TableWrap>
                <thead>
                  <tr>
                    <th className={th}>Số phiếu</th>
                    <th className={th}>Ngày</th>
                    <th className={th}>Tài khoản</th>
                    <th className={thR}>Số tiền</th>
                    <th className={th}></th>
                  </tr>
                </thead>
                <tbody>
                  {receipts.map((v) => (
                    <tr key={v.id}>
                      <td className={td}>{v.code}</td>
                      <td className={td}>{dateVN(v.date)}</td>
                      <td className={td}>{data.cashAccounts.find((a) => a.id === v.accountId)?.name}</td>
                      <td className={`${tdR} ${v.voidedBy ? "line-through opacity-60" : ""}`}>{money(v.direction === "in" ? v.amount : -v.amount)}</td>
                      <td className={`${td} text-right`}>
                        <VoucherActions v={v} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            ) : (
              <Empty>Chưa có phiếu thu.</Empty>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Khách hàng">
            <div className="space-y-1 p-4 text-sm">
              {customer ? (
                <>
                  <Link href={`/admin/customers/${customer.id}`} className="font-semibold text-green-700 hover:underline">{customer.name}</Link>
                  <p className="text-ink-500">{customer.code} · {CUSTOMER_TYPES[customer.type]}</p>
                  {customer.phone && <p>☎ {customer.phone}</p>}
                  {customer.address && <p>{customer.address}</p>}
                  {customer.taxCode && <p>MST: {customer.taxCode}</p>}
                </>
              ) : (
                "—"
              )}
              {order.note && <p className="mt-3 whitespace-pre-line rounded-lg bg-cream-050 p-2.5 text-ink-700">{order.note}</p>}
            </div>
          </Card>
          {isPosted(order.status) && (
            <Card title="Hiệu quả đơn hàng" className="print:hidden">
              <dl className="space-y-1.5 p-4 text-sm">
                <Line label="Doanh thu (chưa VAT)" value={money(t.revenue)} />
                <Line label="Giá vốn" value={money(cogs)} />
                <div className="flex justify-between font-semibold">
                  <dt>Lãi gộp</dt>
                  <dd className="tabular-nums">
                    {money(t.revenue - cogs)} ({t.revenue ? (((t.revenue - cogs) / t.revenue) * 100).toFixed(1) : 0}%)
                  </dd>
                </div>
              </dl>
            </Card>
          )}
        </div>
      </div>

      {due > 0 && (
        <SettleModal open={payOpen} onClose={() => setPayOpen(false)} kind="order" refId={order.id} refCode={order.code} party={customer?.name ?? ""} due={due} />
      )}
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-700">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
