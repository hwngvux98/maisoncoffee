"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useData, useRole } from "@/lib/erp/store";
import { dateVN, money, moneyShort, qty, todayISO } from "@/lib/erp/format";
import { PURCHASE_STATUS } from "@/lib/erp/labels";
import { purchaseRows, type PurchaseRow } from "@/lib/erp/selectors";
import { purchaseSubtotal, purchaseTotal, purchaseVat, supplierKind } from "@/lib/erp/ops";
import { VAT_RATES } from "@/lib/erp/accounts";
import type { PurchaseLine, PurchaseStatus, Supplier } from "@/lib/erp/types";
import { SettleModal, SupplierModal } from "../forms";
import {
  Badge, Button, Card, Empty, Field, Modal, NumberInput, PageHeader, ShowMore, Stat, TableWrap, Tabs,
  act, inputClass, td, tdR, th, thR, useLimit,
} from "../ui";

type Tab = "purchases" | "suppliers";

export function PurchasesView() {
  const data = useData();
  const role = useRole();
  const [tab, setTab] = useState<Tab>("purchases");
  const [status, setStatus] = useState<PurchaseStatus | "">("");
  const [newOpen, setNewOpen] = useState(false);
  const [supplier, setSupplier] = useState<Supplier | "new" | null>(null);
  const [pay, setPay] = useState<PurchaseRow | null>(null);
  const [view, setView] = useState<PurchaseRow | null>(null);
  const { limit, more } = useLimit();
  const rows = useMemo(() => purchaseRows(data).reverse(), [data]);
  const filtered = rows.filter((r) => !status || r.purchase.status === status);
  const month = todayISO().slice(0, 7);
  const monthTotal = rows.filter((r) => r.purchase.date.slice(0, 7) === month && r.purchase.status !== "cancelled").reduce((s, r) => s + r.total, 0);
  const ap = rows.filter((r) => r.purchase.status === "received").reduce((s, r) => s + r.due, 0);
  const waiting = rows.filter((r) => r.purchase.status === "ordered").length;

  const bySupplier = new Map<string, { total: number; due: number; count: number }>();
  for (const r of rows) {
    if (r.purchase.status === "cancelled") continue;
    const s = bySupplier.get(r.purchase.supplierId) ?? { total: 0, due: 0, count: 0 };
    s.total += r.total;
    s.due += r.purchase.status === "received" ? r.due : 0;
    s.count += 1;
    bySupplier.set(r.purchase.supplierId, s);
  }

  return (
    <>
      <PageHeader
        title="Mua hàng"
        subtitle="Đặt hàng nhà cung cấp → nhập kho (cập nhật giá vốn) → thanh toán công nợ. Mua của nông hộ không hóa đơn tự vào bảng kê 01/TNDN (Kế toán)."
        actions={
          <>
            <Button onClick={() => setSupplier("new")}><Plus size={16} /> Nhà cung cấp</Button>
            <Button variant="primary" onClick={() => setNewOpen(true)}><Plus size={16} /> Tạo phiếu mua</Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Giá trị mua tháng này" value={moneyShort(monthTotal)} />
        <Stat label="Công nợ phải trả" value={moneyShort(ap)} tone={ap ? "warn" : undefined} />
        <Stat label="Phiếu chờ nhập kho" value={waiting} tone={waiting ? "warn" : undefined} />
        <Stat label="Nhà cung cấp" value={data.suppliers.length} />
      </div>
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ id: "purchases", label: "Phiếu mua hàng" }, { id: "suppliers", label: "Nhà cung cấp" }]} />

      {tab === "purchases" && (
        <Card
          title={
            <select aria-label="Trạng thái" className={`${inputClass} h-9 w-auto font-normal`} value={status} onChange={(e) => setStatus(e.target.value as PurchaseStatus | "")}>
              <option value="">Mọi trạng thái</option>
              {Object.entries(PURCHASE_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          }
        >
          {filtered.length ? (
            <>
              <TableWrap>
                <thead>
                  <tr>
                    <th className={th}>Số phiếu</th>
                    <th className={th}>Ngày đặt</th>
                    <th className={th}>Nhà cung cấp</th>
                    <th className={th}>Trạng thái</th>
                    <th className={thR}>Tổng tiền</th>
                    <th className={thR}>Còn nợ</th>
                    <th className={th}></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, limit).map((r) => (
                    <tr key={r.purchase.id}>
                      <td className={td}>
                        <button type="button" className="font-medium text-green-700 hover:underline" onClick={() => setView(r)}>{r.purchase.code}</button>
                      </td>
                      <td className={td}>{dateVN(r.purchase.date)}</td>
                      <td className={td}>{r.supplierName}</td>
                      <td className={td}><Badge tone={PURCHASE_STATUS[r.purchase.status].tone}>{PURCHASE_STATUS[r.purchase.status].label}</Badge></td>
                      <td className={tdR}>{money(r.total)}</td>
                      <td className={tdR}>{r.purchase.status !== "cancelled" && r.due > 0 ? <span className="text-amber-700">{money(r.due)}</span> : "—"}</td>
                      <td className={`${td} whitespace-nowrap text-right`}>
                        <div className="flex justify-end gap-1">
                          {r.purchase.status === "ordered" && (
                            <Button size="sm" onClick={() => act({ type: "receivePurchase", id: r.purchase.id, date: todayISO() }, `Đã nhập kho ${r.purchase.code}.`)}>Nhập kho</Button>
                          )}
                          {r.purchase.status !== "cancelled" && r.due > 0 && role !== "production" && <Button size="sm" variant="primary" onClick={() => setPay(r)}>Thanh toán</Button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
              <ShowMore shown={Math.min(limit, filtered.length)} total={filtered.length} onMore={more} />
            </>
          ) : (
            <Empty>Chưa có phiếu mua hàng.</Empty>
          )}
        </Card>
      )}

      {tab === "suppliers" && (
        <Card>
          {data.suppliers.length ? (
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Mã</th>
                  <th className={th}>Nhà cung cấp</th>
                  <th className={th}>Liên hệ</th>
                  <th className={thR}>Số phiếu</th>
                  <th className={thR}>Tổng mua</th>
                  <th className={thR}>Còn nợ</th>
                  <th className={th}></th>
                </tr>
              </thead>
              <tbody>
                {data.suppliers.map((s) => {
                  const st = bySupplier.get(s.id);
                  return (
                    <tr key={s.id}>
                      <td className={td}>{s.code}</td>
                      <td className={td}>
                        <div className="flex items-center gap-2 font-medium">
                          {s.name}
                          {supplierKind(s) === "farmer" && <Badge tone="neutral">Nông hộ</Badge>}
                        </div>
                        <div className="text-xs text-ink-500">
                          {[supplierKind(s) === "farmer" ? (s.idNumber ? `CCCD ${s.idNumber}` : "Chưa có CCCD") : s.taxCode ? `MST ${s.taxCode}` : "", s.note].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td className={td}>{s.phone}<div className="text-xs text-ink-500">{s.address}</div></td>
                      <td className={tdR}>{st?.count ?? 0}</td>
                      <td className={tdR}>{money(st?.total ?? 0)}</td>
                      <td className={tdR}>{st?.due ? <span className="text-amber-700">{money(st.due)}</span> : "—"}</td>
                      <td className={`${td} text-right`}><Button size="sm" variant="ghost" aria-label={`Sửa ${s.name}`} onClick={() => setSupplier(s)}><Pencil size={15} /></Button></td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          ) : (
            <Empty>Chưa có nhà cung cấp.</Empty>
          )}
        </Card>
      )}

      {newOpen && <PurchaseModal onClose={() => setNewOpen(false)} />}
      <SupplierModal open={supplier !== null} onClose={() => setSupplier(null)} supplier={supplier && supplier !== "new" ? supplier : undefined} />
      {pay && (
        <SettleModal open onClose={() => setPay(null)} kind="purchase" refId={pay.purchase.id} refCode={pay.purchase.code} party={pay.supplierName} due={pay.due} />
      )}
      {view && <PurchaseDetail row={view} onClose={() => setView(null)} />}
    </>
  );
}

function PurchaseDetail({ row, onClose }: { row: PurchaseRow; onClose: () => void }) {
  const data = useData();
  const p = data.purchases.find((x) => x.id === row.purchase.id) ?? row.purchase;
  const payments = data.vouchers.filter((v) => v.refType === "purchase" && v.refId === p.id);
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={`Phiếu mua ${p.code} · ${row.supplierName}`}
      footer={
        p.status === "ordered" ? (
          <Button
            variant="danger"
            onClick={async () => {
              if (confirm("Hủy phiếu mua này?") && (await act({ type: "cancelPurchase", id: p.id }, "Đã hủy phiếu."))) onClose();
            }}
          >
            <Trash2 size={16} /> Hủy phiếu
          </Button>
        ) : undefined
      }
    >
      <p className="mb-3 text-sm text-ink-500">
        Đặt {dateVN(p.date)} · {p.receivedDate ? `nhập kho ${dateVN(p.receivedDate)}` : PURCHASE_STATUS[p.status].label}
        {p.invoice && ` · Hóa đơn ${p.invoice.symbol ? `${p.invoice.symbol} ` : ""}số ${p.invoice.no} ngày ${dateVN(p.invoice.date)}`}
        {p.note && ` · ${p.note}`}
      </p>
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Mặt hàng</th>
            <th className={thR}>SL</th>
            <th className={thR}>Đơn giá</th>
            <th className={thR}>Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {p.lines.map((l, i) => {
            const it = data.items.find((x) => x.id === l.itemId);
            return (
              <tr key={i}>
                <td className={td}>{it?.name}</td>
                <td className={tdR}>{qty(l.qty)} {it?.unit}</td>
                <td className={tdR}>{money(l.unitCost)}</td>
                <td className={tdR}>{money(l.qty * l.unitCost)}</td>
              </tr>
            );
          })}
          {purchaseVat(p) > 0 && (
            <>
              <tr><td className={td} colSpan={3}>Cộng tiền hàng</td><td className={tdR}>{money(purchaseSubtotal(p))}</td></tr>
              <tr><td className={td} colSpan={3}>Thuế GTGT {p.vatRate}%</td><td className={tdR}>{money(purchaseVat(p))}</td></tr>
            </>
          )}
          <tr className="font-semibold"><td className={td} colSpan={3}>Tổng thanh toán</td><td className={tdR}>{money(purchaseTotal(p))}</td></tr>
        </tbody>
      </TableWrap>
      <h3 className="mb-2 mt-4 text-sm font-semibold">Thanh toán</h3>
      {payments.length ? (
        <ul className="text-sm">
          {payments.map((v) => (
            <li key={v.id} className="flex justify-between border-t border-line py-1.5">
              <span>{v.code} · {dateVN(v.date)} · {data.cashAccounts.find((a) => a.id === v.accountId)?.name}</span>
              <span className="tabular-nums">{money(v.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-500">Chưa thanh toán.</p>
      )}
    </Modal>
  );
}

function PurchaseModal({ onClose }: { onClose: () => void }) {
  const data = useData();
  const materials = data.items.filter((i) => i.active);
  const [supplierId, setSupplierId] = useState(data.suppliers[0]?.id ?? "");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [receiveNow, setReceiveNow] = useState(true);
  const first = materials.find((m) => m.kind === "material") ?? materials[0];
  const [lines, setLines] = useState<PurchaseLine[]>(first ? [{ itemId: first.id, qty: 1, unitCost: first.avgCost }] : []);
  const [vatRate, setVatRate] = useState(0);
  const [invNo, setInvNo] = useState("");
  const [invSymbol, setInvSymbol] = useState("");
  const [invDate, setInvDate] = useState(todayISO());
  const farmer = supplierKind(data.suppliers.find((s) => s.id === supplierId)) === "farmer";
  const rate = farmer ? 0 : vatRate;
  const subtotal = purchaseSubtotal({ lines });
  const vat = purchaseVat({ lines, vatRate: rate });
  const setLine = (i: number, p: Partial<PurchaseLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));

  const save = async () => {
    const invoice = !farmer && invNo.trim() ? { no: invNo, symbol: invSymbol, date: invDate } : undefined;
    const ok = await act(
      { type: "createPurchase", input: { date, supplierId, lines, note, vatRate: rate, ...(invoice ? { invoice } : {}) }, receive: receiveNow },
      receiveNow ? "Đã tạo phiếu và nhập kho." : "Đã tạo phiếu đặt hàng."
    );
    if (ok) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title="Tạo phiếu mua hàng"
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu phiếu</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Nhà cung cấp" className="sm:col-span-2">
          {(id) => (
            <select id={id} className={inputClass} value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              {data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}{supplierKind(s) === "farmer" ? " (nông hộ)" : ""}</option>)}
            </select>
          )}
        </Field>
        <Field label="Ngày">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        {farmer ? (
          <p className="rounded-lg bg-cream-050 px-3 py-2 text-sm text-ink-700 sm:col-span-3">
            Mua trực tiếp của nông hộ: không có hóa đơn, phiếu sẽ vào <strong>bảng kê thu mua 01/TNDN</strong>. Thanh toán từ 5 triệu đ/hộ/ngày phải chuyển khoản mới được tính chi phí (NĐ 320/2025).
          </p>
        ) : (
          <>
            <Field label="Số hóa đơn">{(id) => <input id={id} className={inputClass} value={invNo} onChange={(e) => setInvNo(e.target.value)} placeholder="VD: 0001234" />}</Field>
            <Field label="Ký hiệu">{(id) => <input id={id} className={inputClass} value={invSymbol} onChange={(e) => setInvSymbol(e.target.value)} placeholder="VD: 1C26TAA" />}</Field>
            <Field label="Ngày hóa đơn">{(id) => <input id={id} type="date" className={inputClass} value={invDate} onChange={(e) => setInvDate(e.target.value)} />}</Field>
            <Field label="Thuế suất GTGT" hint="Đơn giá nhập là giá chưa thuế.">
              {(id) => (
                <select id={id} className={inputClass} value={vatRate} onChange={(e) => setVatRate(Number(e.target.value))}>
                  {VAT_RATES.map((r) => <option key={r} value={r}>{r === 0 ? "Không có thuế / 0%" : `${r}%`}</option>)}
                </select>
              )}
            </Field>
          </>
        )}
        <Field label="Ghi chú" className="sm:col-span-3">{(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      </div>
      <div className="mb-2 mt-5 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Hàng mua</h3>
        <Button size="sm" onClick={() => first && setLines([...lines, { itemId: first.id, qty: 1, unitCost: first.avgCost }])}><Plus size={14} /> Thêm dòng</Button>
      </div>
      <div className="space-y-2">
        {lines.map((l, i) => {
          const it = data.items.find((x) => x.id === l.itemId);
          return (
            <div key={i} className="grid grid-cols-12 gap-2">
              <select aria-label="Mặt hàng" className={`${inputClass} col-span-12 sm:col-span-6`} value={l.itemId} onChange={(e) => setLine(i, { itemId: e.target.value, unitCost: data.items.find((x) => x.id === e.target.value)?.avgCost ?? 0 })}>
                {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
              </select>
              <div className="col-span-4 sm:col-span-2"><NumberInput value={l.qty} min={0} onChange={(n) => setLine(i, { qty: n })} placeholder={it?.unit} /></div>
              <div className="col-span-6 sm:col-span-3"><NumberInput value={l.unitCost} min={0} step={100} onChange={(n) => setLine(i, { unitCost: n })} /></div>
              <Button className="col-span-2 sm:col-span-1" variant="ghost" aria-label="Xóa dòng" onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={16} /></Button>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-green-700" checked={receiveNow} onChange={(e) => setReceiveNow(e.target.checked)} />
          Đã nhận hàng — nhập kho ngay
        </label>
        <div className="text-right">
          {vat > 0 && <p className="text-sm text-ink-500">Tiền hàng {money(subtotal)} · Thuế GTGT {rate}% {money(vat)}</p>}
          <p className="text-base font-semibold">Tổng: <span className="tabular-nums">{money(subtotal + vat)}</span></p>
        </div>
      </div>
    </Modal>
  );
}
