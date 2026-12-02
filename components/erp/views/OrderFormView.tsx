"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { createOrder, createVoucher, orderTotals, updateOrder } from "@/lib/erp/ops";
import { runOp, useData } from "@/lib/erp/store";
import { money, qty, todayISO } from "@/lib/erp/format";
import { CHANNELS, CUSTOMER_TYPES } from "@/lib/erp/labels";
import { stockMap } from "@/lib/erp/selectors";
import type { Order, OrderLine, SalesChannel } from "@/lib/erp/types";
import { AccountSelect, CustomerModal } from "../forms";
import { Button, Card, Field, NumberInput, PageHeader, inputClass, report, toastError } from "../ui";

export function OrderFormView({ order }: { order?: Order }) {
  const data = useData();
  const router = useRouter();
  const products = data.items.filter((i) => i.kind === "finished" && i.active);
  const stock = useMemo(() => stockMap(data), [data]);

  const [customerId, setCustomerId] = useState(order?.customerId ?? data.customers[0]?.id ?? "");
  const [date, setDate] = useState(order?.date ?? todayISO());
  const [channel, setChannel] = useState<SalesChannel>(order?.channel ?? "website");
  const [lines, setLines] = useState<OrderLine[]>(order?.lines ?? (products[0] ? [{ itemId: products[0].id, qty: 1, price: products[0].price }] : []));
  const [discount, setDiscount] = useState(order?.discount ?? 0);
  const [shippingFee, setShippingFee] = useState(order?.shippingFee ?? 0);
  const [vatRate, setVatRate] = useState(order?.vatRate ?? 0);
  const [note, setNote] = useState(order?.note ?? "");
  const [payNow, setPayNow] = useState(false);
  const [accountId, setAccountId] = useState(data.cashAccounts[0]?.id ?? "");
  const [customerModal, setCustomerModal] = useState(false);

  const totals = orderTotals({ lines, discount, shippingFee, vatRate });
  const customer = data.customers.find((c) => c.id === customerId);

  const setLine = (i: number, patch: Partial<OrderLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const save = (confirm: boolean) => {
    if (!customerId) return toastError("Vui lòng chọn khách hàng.");
    const input = { date, customerId, channel, lines, discount, shippingFee, vatRate, note };
    let id = order?.id;
    const err = runOp((d) => {
      if (order) return updateOrder(d, order.id, input);
      const [next, created] = createOrder(d, { ...input, status: confirm ? "confirmed" : "draft" });
      id = created.id;
      if (confirm && payNow) {
        return createVoucher(next, {
          date, direction: "in", accountId, amount: orderTotals(created).total, category: "sale_receipt",
          label: "Thu tiền bán hàng", refType: "order", refId: created.id, party: customer?.name ?? "", note: created.code,
        })[0];
      }
      return next;
    });
    if (!report(err, order ? "Đã lưu đơn hàng." : confirm ? "Đã tạo & xác nhận đơn hàng." : "Đã lưu đơn nháp.")) return;
    router.push(`/admin/orders/${id}`);
  };

  return (
    <>
      <PageHeader title={order ? `Sửa đơn ${order.code}` : "Tạo đơn hàng"} subtitle="Giá mặc định lấy từ danh mục sản phẩm; có thể sửa cho khách sỉ." />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card title="Thông tin đơn">
            <div className="grid gap-3 p-4 sm:grid-cols-3">
              <Field label="Khách hàng *" className="sm:col-span-2">
                {(id) => (
                  <div className="flex gap-2">
                    <select
                      id={id}
                      className={inputClass}
                      value={customerId}
                      onChange={(e) => {
                        setCustomerId(e.target.value);
                        const c = data.customers.find((x) => x.id === e.target.value);
                        if (c && c.type !== "retail") {
                          setChannel("b2b");
                          setVatRate(0.08);
                        }
                      }}
                    >
                      {data.customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} · {c.name} ({CUSTOMER_TYPES[c.type]})
                        </option>
                      ))}
                    </select>
                    <Button onClick={() => setCustomerModal(true)} aria-label="Thêm khách hàng mới"><Plus size={16} /></Button>
                  </div>
                )}
              </Field>
              <Field label="Ngày đặt">
                {(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}
              </Field>
              <Field label="Kênh bán">
                {(id) => (
                  <select id={id} className={inputClass} value={channel} onChange={(e) => setChannel(e.target.value as SalesChannel)}>
                    {Object.entries(CHANNELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                )}
              </Field>
              <Field label="Ghi chú" className="sm:col-span-2">
                {(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Địa chỉ giao, yêu cầu xay…" />}
              </Field>
            </div>
          </Card>

          <Card title="Sản phẩm" actions={<Button size="sm" onClick={() => products[0] && setLines((ls) => [...ls, { itemId: products[0].id, qty: 1, price: products[0].price }])}><Plus size={14} /> Thêm dòng</Button>}>
            <div className="divide-y divide-line">
              {lines.map((l, i) => {
                const item = data.items.find((x) => x.id === l.itemId);
                const have = stock.get(l.itemId) ?? 0;
                return (
                  <div key={i} className="grid grid-cols-12 items-end gap-2 p-3">
                    <Field label="Sản phẩm" className="col-span-12 sm:col-span-5">
                      {(id) => (
                        <select
                          id={id}
                          className={inputClass}
                          value={l.itemId}
                          onChange={(e) => {
                            const it = data.items.find((x) => x.id === e.target.value);
                            setLine(i, { itemId: e.target.value, price: it?.price ?? 0 });
                          }}
                        >
                          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      )}
                    </Field>
                    <Field label={`SL (tồn ${qty(have)})`} className="col-span-4 sm:col-span-2">
                      {(id) => <NumberInput id={id} value={l.qty} min={0} step={1} onChange={(n) => setLine(i, { qty: n })} className={l.qty > have ? "border-flag-red" : ""} />}
                    </Field>
                    <Field label="Đơn giá" className="col-span-5 sm:col-span-2">
                      {(id) => <NumberInput id={id} value={l.price} min={0} step={1000} onChange={(n) => setLine(i, { price: n })} />}
                    </Field>
                    <div className="col-span-3 pb-2.5 text-right text-sm font-medium tabular-nums sm:col-span-2">{money(l.qty * l.price)}</div>
                    <div className="col-span-12 flex justify-end sm:col-span-1">
                      <Button size="sm" variant="ghost" aria-label={`Xóa dòng ${item?.name ?? ""}`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                );
              })}
              {lines.length === 0 && <p className="p-4 text-sm text-ink-500">Chưa có sản phẩm.</p>}
            </div>
          </Card>
        </div>

        <Card title="Thanh toán" className="h-fit">
          <div className="space-y-3 p-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Chiết khấu (đ)">{(id) => <NumberInput id={id} value={discount} min={0} step={1000} onChange={setDiscount} />}</Field>
              <Field label="Phí vận chuyển">{(id) => <NumberInput id={id} value={shippingFee} min={0} step={1000} onChange={setShippingFee} />}</Field>
              <Field label="Thuế GTGT" className="col-span-2">
                {(id) => (
                  <select id={id} className={inputClass} value={vatRate} onChange={(e) => setVatRate(Number(e.target.value))}>
                    <option value={0}>Không tính / giá đã gồm thuế</option>
                    <option value={0.05}>5%</option>
                    <option value={0.08}>8%</option>
                    <option value={0.1}>10%</option>
                  </select>
                )}
              </Field>
            </div>
            <dl className="space-y-1.5 border-t border-line pt-3 text-sm">
              <Row label="Tạm tính" value={money(totals.subtotal)} />
              <Row label="Chiết khấu" value={`− ${money(discount)}`} />
              <Row label="Thuế GTGT" value={money(totals.vat)} />
              <Row label="Vận chuyển" value={money(shippingFee)} />
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                <dt>Tổng cộng</dt>
                <dd className="tabular-nums">{money(totals.total)}</dd>
              </div>
            </dl>
            {!order && (
              <div className="rounded-lg bg-cream-050 p-3">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={payNow} onChange={(e) => setPayNow(e.target.checked)} className="h-4 w-4 accent-green-700" />
                  Khách đã thanh toán đủ (lập phiếu thu)
                </label>
                {payNow && <div className="mt-2"><AccountSelect value={accountId} onChange={setAccountId} /></div>}
              </div>
            )}
            <div className="flex flex-col gap-2 pt-1">
              {order ? (
                <Button variant="primary" onClick={() => save(false)}>Lưu thay đổi</Button>
              ) : (
                <>
                  <Button variant="primary" onClick={() => save(true)}>Tạo & xác nhận đơn</Button>
                  <Button onClick={() => save(false)} disabled={payNow}>Lưu nháp</Button>
                </>
              )}
            </div>
          </div>
        </Card>
      </div>
      <CustomerModal open={customerModal} onClose={() => setCustomerModal(false)} onSaved={(c) => setCustomerId(c.id)} />
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-700">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
