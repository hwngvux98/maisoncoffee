"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Factory, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { NO_LOT, lotBalances, uid, usableQty } from "@/lib/erp/ops";
import { useData, useRole } from "@/lib/erp/store";
import { dateVN, money, moneyShort, qty, todayISO } from "@/lib/erp/format";
import { ITEM_KINDS, MOVE_KINDS, QC_STATUS } from "@/lib/erp/labels";
import { draftDemand, stockMap } from "@/lib/erp/selectors";
import { downloadCsv } from "@/lib/erp/csv";
import type { BomLine, Item, ItemKind, StockMoveKind } from "@/lib/erp/types";
import { bySort, optionIndex, optionTitle, webOptions } from "@/lib/erp/web";
import {
  Badge, Button, Card, Empty, Field, Modal, NumberInput, PageHeader, ShowMore, Stat, TableWrap, Tabs,
  act, inputClass, td, tdR, th, thR, useLimit,
} from "../ui";

type Tab = "stock" | "moves" | "adjust";

export function InventoryView() {
  const data = useData();
  const role = useRole();
  const [tab, setTab] = useState<Tab>("stock");
  const [itemModal, setItemModal] = useState<Item | "new" | null>(null);
  const [cardItem, setCardItem] = useState<Item | null>(null);
  const [adjOpen, setAdjOpen] = useState(false);
  const stock = useMemo(() => stockMap(data), [data]);
  const reserved = useMemo(() => draftDemand(data), [data]);
  const today = todayISO();
  const usable = useMemo(() => new Map(data.items.filter((i) => i.trackLots).map((i) => [i.id, usableQty(data, i.id, today)])), [data, today]);

  const valueOf = (kind: ItemKind) => data.items.filter((i) => i.kind === kind).reduce((s, i) => s + Math.max(stock.get(i.id) ?? 0, 0) * i.avgCost, 0);
  const low = data.items.filter((i) => i.active && (stock.get(i.id) ?? 0) <= i.reorderPoint);

  return (
    <>
      <PageHeader
        title="Kho"
        subtitle="Tồn kho tính theo phương pháp bình quân gia quyền. Mặt hàng quản lý theo lô chỉ dùng/bán được phần đã Đạt QC và còn hạn."
        actions={
          <>
            {(role === "admin" || role === "production") && (
              <>
                <Button onClick={() => setAdjOpen(true)}><SlidersHorizontal size={16} /> Kiểm kê / điều chỉnh</Button>
                <Link href="/admin/production" className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-white px-4 text-sm font-medium hover:bg-cream-050">
                  <Factory size={16} /> Rang, đóng gói & QC
                </Link>
              </>
            )}
            {role === "admin" && <Button variant="primary" onClick={() => setItemModal("new")}><Plus size={16} /> Thêm mặt hàng</Button>}
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Giá trị thành phẩm" value={moneyShort(valueOf("finished"))} />
        <Stat label="Giá trị NVL & cà phê rang" value={moneyShort(valueOf("material") + valueOf("semi"))} sub={`Cà phê rang chưa đóng gói: ${moneyShort(valueOf("semi"))}`} />
        <Stat label="Mặt hàng dưới mức tối thiểu" value={low.length} tone={low.length ? "warn" : "good"} sub={low.length ? low.map((i) => i.sku).join(", ") : "Ổn định"} />
        <Stat label="Lô chờ / giữ QC" value={data.lots.filter((l) => l.qcStatus === "pending" || l.qcStatus === "hold").length} sub="Xem ở Sản xuất & QC" />
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "stock", label: "Tồn kho" },
          { id: "moves", label: "Lịch sử nhập xuất" },
          { id: "adjust", label: "Điều chỉnh" },
        ]}
      />

      {tab === "stock" && (
        <div className="space-y-4">
          {(["finished", "semi", "material"] as const).filter((k) => k !== "semi" || data.items.some((i) => i.kind === "semi")).map((kind) => {
            const lotsHere = data.items.some((i) => i.kind === kind && i.trackLots);
            return (
            <Card key={kind} title={ITEM_KINDS[kind]}>
              <TableWrap>
                <thead>
                  <tr>
                    <th className={th}>SKU</th>
                    <th className={th}>Tên</th>
                    <th className={thR}>Tồn</th>
                    {lotsHere && <th className={thR} title="Phần đã Đạt QC, còn hạn">Dùng/bán được</th>}
                    {kind === "finished" && <th className={thR}>Giữ cho đơn nháp</th>}
                    <th className={thR}>Tối thiểu</th>
                    <th className={thR}>Giá vốn BQ</th>
                    {kind === "finished" && <th className={thR}>Giá bán</th>}
                    <th className={thR}>Giá trị tồn</th>
                    <th className={th}>Tình trạng</th>
                    {kind === "finished" && <th className={th}>Website</th>}
                    <th className={th}></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.filter((i) => i.kind === kind).map((i) => {
                    const have = stock.get(i.id) ?? 0;
                    return (
                      <tr key={i.id} className={i.active ? "" : "opacity-50"}>
                        <td className={`${td} font-mono text-xs`}>{i.sku}</td>
                        <td className={td}>
                          <button type="button" className="text-left font-medium text-green-700 hover:underline" onClick={() => setCardItem(i)}>{i.name}</button>
                        </td>
                        <td className={tdR}><strong>{qty(have)}</strong> {i.unit}</td>
                        {lotsHere && (
                          <td className={`${tdR} ${usable.has(i.id) && usable.get(i.id)! < have ? "text-gold-700" : ""}`}>
                            {usable.has(i.id) ? qty(usable.get(i.id)!) : "—"}
                          </td>
                        )}
                        {kind === "finished" && <td className={tdR}>{reserved.get(i.id) ? qty(reserved.get(i.id)!) : "—"}</td>}
                        <td className={tdR}>{qty(i.reorderPoint)}</td>
                        <td className={tdR}>{money(i.avgCost)}</td>
                        {kind === "finished" && <td className={tdR}>{money(i.price)}</td>}
                        <td className={tdR}>{money(Math.max(have, 0) * i.avgCost)}</td>
                        <td className={td}>
                          {have <= 0 ? <Badge tone="bad">Hết hàng</Badge> : have <= i.reorderPoint ? <Badge tone="warn">Sắp hết</Badge> : <Badge tone="good">Đủ hàng</Badge>}
                        </td>
                        {kind === "finished" && (
                          <td className={td}>
                            {!i.productSlug ? (
                              <span className="text-xs text-ink-500">Không bán online</span>
                            ) : !i.active ? (
                              <Badge tone="neutral">Ẩn</Badge>
                            ) : (
                              <a href={`/shop/${optionIndex(data.webProducts).get(i.productSlug)?.product.slug ?? i.productSlug}`} target="_blank" rel="noreferrer" className="text-xs font-medium text-green-700 hover:underline">
                                Đang bán ↗
                              </a>
                            )}
                          </td>
                        )}
                        <td className={`${td} text-right`}>
                          {role === "admin" && <Button size="sm" variant="ghost" aria-label={`Sửa ${i.name}`} onClick={() => setItemModal(i)}><Pencil size={15} /></Button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableWrap>
            </Card>
            );
          })}
        </div>
      )}

      {tab === "moves" && <MovesList />}
      {tab === "adjust" && <AdjustList />}

      {itemModal && <ItemModal item={itemModal === "new" ? undefined : itemModal} onClose={() => setItemModal(null)} />}
      {cardItem && <StockCard item={cardItem} onClose={() => setCardItem(null)} />}
      <AdjustModal open={adjOpen} onClose={() => setAdjOpen(false)} />
    </>
  );
}

/* --------------------------------------------------------------- lists */

function MovesList() {
  const data = useData();
  const [itemId, setItemId] = useState("");
  const [kind, setKind] = useState<StockMoveKind | "">("");
  const { limit, more, reset } = useLimit();
  const items = new Map(data.items.map((i) => [i.id, i]));
  const list = useMemo(
    () => data.stockMoves.filter((m) => (!itemId || m.itemId === itemId) && (!kind || m.kind === kind)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [data.stockMoves, itemId, kind]
  );
  return (
    <Card
      actions={
        <Button
          size="sm"
          onClick={() =>
            downloadCsv("nhap-xuat-kho.csv", ["Ngày", "SKU", "Mặt hàng", "Loại", "Số lượng", "Đơn giá vốn", "Giá trị", "Chứng từ"],
              list.map((m) => [m.date, items.get(m.itemId)?.sku ?? "", items.get(m.itemId)?.name ?? "", MOVE_KINDS[m.kind], m.qty, Math.round(m.unitCost), Math.round(m.qty * m.unitCost), m.note ?? ""]))
          }
        >
          <Download size={14} /> CSV
        </Button>
      }
      title={
        <div className="flex flex-wrap gap-2 font-normal">
          <select aria-label="Mặt hàng" className={`${inputClass} h-9 w-auto`} value={itemId} onChange={(e) => { setItemId(e.target.value); reset(); }}>
            <option value="">Tất cả mặt hàng</option>
            {data.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <select aria-label="Loại" className={`${inputClass} h-9 w-auto`} value={kind} onChange={(e) => { setKind(e.target.value as StockMoveKind | ""); reset(); }}>
            <option value="">Mọi loại</option>
            {Object.entries(MOVE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      }
    >
      {list.length ? (
        <>
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Ngày</th>
                <th className={th}>Mặt hàng</th>
                <th className={th}>Loại</th>
                <th className={thR}>Số lượng</th>
                <th className={thR}>Giá trị</th>
                <th className={th}>Chứng từ</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, limit).map((m) => (
                <tr key={m.id}>
                  <td className={td}>{dateVN(m.date)}</td>
                  <td className={td}>{items.get(m.itemId)?.name}</td>
                  <td className={td}>{MOVE_KINDS[m.kind]}</td>
                  <td className={`${tdR} ${m.qty > 0 ? "text-green-700" : "text-flag-red"}`}>{m.qty > 0 ? "+" : ""}{qty(m.qty)}</td>
                  <td className={tdR}>{money(m.qty * m.unitCost)}</td>
                  <td className={`${td} text-xs text-ink-500`}>{m.note}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
        </>
      ) : (
        <Empty>Không có dữ liệu.</Empty>
      )}
    </Card>
  );
}

function AdjustList() {
  const data = useData();
  const list = [...data.adjustments].reverse();
  const items = new Map(data.items.map((i) => [i.id, i]));
  if (!list.length) return <Card><Empty>Chưa có phiếu điều chỉnh. Dùng “Kiểm kê / điều chỉnh” khi số đếm thực tế khác sổ sách (hao hụt, hỏng, tặng mẫu…).</Empty></Card>;
  return (
    <Card>
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Số phiếu</th>
            <th className={th}>Ngày</th>
            <th className={th}>Mặt hàng</th>
            <th className={thR}>Chênh lệch</th>
            <th className={thR}>Giá trị</th>
            <th className={th}>Lý do</th>
          </tr>
        </thead>
        <tbody>
          {list.map((a) => (
            <tr key={a.id}>
              <td className={td}>{a.code}</td>
              <td className={td}>{dateVN(a.date)}</td>
              <td className={td}>{items.get(a.itemId)?.name}</td>
              <td className={tdR}>{a.qty > 0 ? "+" : ""}{qty(a.qty)} {items.get(a.itemId)?.unit}</td>
              <td className={tdR}>{money(a.qty * a.unitCost)}</td>
              <td className={td}>{a.reason}</td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
    </Card>
  );
}

/* -------------------------------------------------------------- modals */

function StockCard({ item, onClose }: { item: Item; onClose: () => void }) {
  const data = useData();
  const moves = data.stockMoves.filter((m) => m.itemId === item.id).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const rows: { m: (typeof moves)[number]; bal: number }[] = [];
  for (const m of moves) rows.push({ m, bal: Math.round(((rows.at(-1)?.bal ?? 0) + m.qty) * 1000) / 1000 });
  const lotCode = new Map(data.lots.map((l) => [l.id, l.code]));
  return (
    <Modal open onClose={onClose} title={`Thẻ kho · ${item.name}`} wide>
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Ngày</th>
            <th className={th}>Loại</th>
            <th className={th}>Chứng từ</th>
            {item.trackLots && <th className={th}>Lô</th>}
            <th className={thR}>Nhập</th>
            <th className={thR}>Xuất</th>
            <th className={thR}>Tồn</th>
          </tr>
        </thead>
        <tbody>
          {rows.reverse().slice(0, 200).map(({ m, bal }) => (
            <tr key={m.id}>
              <td className={td}>{dateVN(m.date)}</td>
              <td className={td}>{MOVE_KINDS[m.kind]}</td>
              <td className={`${td} text-xs text-ink-500`}>{m.note}</td>
              {item.trackLots && <td className={`${td} font-mono text-xs`}>{m.lotId ? lotCode.get(m.lotId) : "—"}</td>}
              <td className={tdR}>{m.qty > 0 ? qty(m.qty) : ""}</td>
              <td className={tdR}>{m.qty < 0 ? qty(-m.qty) : ""}</td>
              <td className={`${tdR} font-medium`}>{qty(bal)}</td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
      {rows.length === 0 && <Empty>Chưa có phát sinh.</Empty>}
    </Modal>
  );
}

function ItemModal({ item, onClose }: { item?: Item; onClose: () => void }) {
  const data = useData();
  const [form, setForm] = useState<Item>(
    item ?? { id: uid("itm"), sku: "", name: "", kind: "finished", unit: "túi", price: 0, avgCost: 0, reorderPoint: 0, bom: [], active: true }
  );
  const set = <K extends keyof Item>(k: K, v: Item[K]) => setForm((f) => ({ ...f, [k]: v }));
  const materials = data.items.filter((i) => i.kind !== "finished");
  const bom = form.bom ?? [];
  const setBom = (b: BomLine[]) => set("bom", b);
  const estCost = bom.reduce((s, b) => s + b.qty * (data.items.find((i) => i.id === b.itemId)?.avgCost ?? 0), 0);
  const save = async () => {
    if (await act({ type: "upsertItem", item: { ...form, bom: form.kind === "finished" ? bom : undefined } }, "Đã lưu mặt hàng.")) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={item ? `Sửa ${item.name}` : "Thêm mặt hàng"}
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Lưu</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Mã SKU *">{(id) => <input id={id} className={inputClass} value={form.sku} onChange={(e) => set("sku", e.target.value.toUpperCase())} />}</Field>
        <Field label="Tên *" className="sm:col-span-2">{(id) => <input id={id} className={inputClass} value={form.name} onChange={(e) => set("name", e.target.value)} />}</Field>
        <Field label="Loại">
          {(id) => (
            <select id={id} className={inputClass} value={form.kind} disabled={!!item} onChange={(e) => set("kind", e.target.value as ItemKind)}>
              {(Object.keys(ITEM_KINDS) as ItemKind[]).map((k) => <option key={k} value={k}>{ITEM_KINDS[k]}</option>)}
            </select>
          )}
        </Field>
        <Field label="Đơn vị tính">{(id) => <input id={id} className={inputClass} value={form.unit} onChange={(e) => set("unit", e.target.value)} />}</Field>
        <Field label="Tồn tối thiểu">{(id) => <NumberInput id={id} value={form.reorderPoint} min={0} onChange={(n) => set("reorderPoint", n)} />}</Field>
        {form.kind === "finished" && (
          <Field label="Giá bán lẻ">{(id) => <NumberInput id={id} value={form.price} min={0} step={1000} onChange={(n) => set("price", n)} />}</Field>
        )}
        {!item && form.kind !== "finished" && (
          <Field label="Giá vốn tham chiếu" hint="Cập nhật tự động khi nhập mua">{(id) => <NumberInput id={id} value={form.avgCost} min={0} onChange={(n) => set("avgCost", n)} />}</Field>
        )}
        <label className="flex items-center gap-2 self-end pb-2.5 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.active} onChange={(e) => set("active", e.target.checked)} /> Đang kinh doanh
        </label>
        <fieldset className="grid gap-3 rounded-lg border border-line p-3 sm:col-span-3 sm:grid-cols-3">
          <legend className="px-1 text-sm font-semibold">Lô hàng & QC</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-green-700" checked={Boolean(form.trackLots)} onChange={(e) => setForm((f) => ({ ...f, trackLots: e.target.checked, requireQc: e.target.checked ? f.requireQc : false }))} />
            Quản lý theo lô
          </label>
          <label className={`flex items-center gap-2 text-sm ${form.trackLots ? "" : "opacity-50"}`}>
            <input type="checkbox" className="h-4 w-4 accent-green-700" disabled={!form.trackLots} checked={Boolean(form.requireQc)} onChange={(e) => set("requireQc", e.target.checked)} />
            Lô mới phải Đạt QC mới dùng/bán
          </label>
          <Field label="Hạn dùng (ngày từ ngày lô)" hint="0 = không theo dõi hạn">
            {(id) => <NumberInput id={id} value={form.shelfLifeDays ?? 0} min={0} step={1} onChange={(n) => set("shelfLifeDays", n || undefined)} />}
          </Field>
          {form.trackLots && (
            <p className="text-xs text-ink-500 sm:col-span-3">
              Mỗi lần nhập/rang/đóng gói tạo một lô (mã LO…). Tồn kho cũ chưa có lô vẫn dùng được như bình thường cho đến khi hết.
            </p>
          )}
        </fieldset>
        {form.kind === "finished" && (
          <Field
            label="Sản phẩm trên website"
            className="sm:col-span-3"
            hint="Giá bán lẻ, trạng thái kinh doanh và tồn kho của mặt hàng này sẽ hiển thị trên trang sản phẩm đã chọn. Bỏ “Đang kinh doanh” để ẩn khỏi website."
          >
            {(id) => (
              <select id={id} className={inputClass} value={form.productSlug ?? ""} onChange={(e) => set("productSlug", e.target.value || undefined)}>
                <option value="">Không bán online</option>
                {[...data.webProducts].sort(bySort).flatMap((p) =>
                  webOptions(p).map((o) => {
                    const taken = data.items.find((x) => x.productSlug === o.key && x.id !== form.id);
                    return (
                      <option key={o.key} value={o.key} disabled={Boolean(taken)}>
                        {optionTitle(p, o)} (/shop/{p.slug}){p.published ? "" : " — đang ẩn"}{taken ? ` — đã gắn với ${taken.sku}` : ""}
                      </option>
                    );
                  })
                )}
              </select>
            )}
          </Field>
        )}
      </div>
      {form.kind === "finished" && (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Định mức nguyên vật liệu (cho 1 {form.unit})</h3>
            <Button size="sm" onClick={() => materials[0] && setBom([...bom, { itemId: materials[0].id, qty: 1 }])}><Plus size={14} /> Thêm</Button>
          </div>
          <div className="space-y-2">
            {bom.map((b, i) => (
              <div key={i} className="flex gap-2">
                <select aria-label="Nguyên liệu" className={inputClass} value={b.itemId} onChange={(e) => setBom(bom.map((x, j) => (j === i ? { ...x, itemId: e.target.value } : x)))}>
                  {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
                </select>
                <NumberInput className="w-28" value={b.qty} min={0} onChange={(n) => setBom(bom.map((x, j) => (j === i ? { ...x, qty: n } : x)))} />
                <Button variant="ghost" aria-label="Xóa" onClick={() => setBom(bom.filter((_, j) => j !== i))}><Trash2 size={16} /></Button>
              </div>
            ))}
          </div>
          <p className="mt-2 text-sm text-ink-500">
            Giá thành ước tính: <strong className="text-ink-900">{money(estCost)}</strong>
            {form.price > 0 && estCost > 0 && <> · biên gộp {(((form.price - estCost) / form.price) * 100).toFixed(0)}%</>}
          </p>
        </div>
      )}
    </Modal>
  );
}

function AdjustModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useData();
  const stock = stockMap(data);
  const [itemId, setItemId] = useState(data.items[0]?.id ?? "");
  // For lot-tracked items the count is per lot; "" = stock without a lot, "new" = a found lot not in the books.
  const [lotKey, setLotKey] = useState<string>("");
  const [counted, setCounted] = useState<number>(stock.get(data.items[0]?.id ?? "") ?? 0);
  const [date, setDate] = useState(todayISO());
  const [reason, setReason] = useState("Kiểm kê định kỳ");
  const item = data.items.find((i) => i.id === itemId);
  const balances = item?.trackLots ? lotBalances(data, itemId) : null;
  const lotOptions = item?.trackLots
    ? data.lots.filter((l) => l.itemId === itemId && (balances?.get(l.id) ?? 0) !== 0).sort((a, b) => (a.date < b.date ? 1 : -1))
    : [];
  const book = !item?.trackLots ? stock.get(itemId) ?? 0 : lotKey === "new" ? 0 : balances?.get(lotKey || NO_LOT) ?? 0;
  const diff = Math.round((counted - book) * 1000) / 1000;
  const pickItem = (id: string) => {
    setItemId(id);
    const it = data.items.find((i) => i.id === id);
    if (it?.trackLots) {
      const bal = lotBalances(data, id);
      const first = data.lots.filter((l) => l.itemId === id && (bal.get(l.id) ?? 0) !== 0).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      const key = first?.id ?? ((bal.get(NO_LOT) ?? 0) !== 0 ? "" : "new");
      setLotKey(key);
      setCounted(key === "new" ? 0 : bal.get(key || NO_LOT) ?? 0);
    } else {
      setLotKey("");
      setCounted(stock.get(id) ?? 0);
    }
  };
  const pickLot = (key: string) => {
    setLotKey(key);
    setCounted(key === "new" ? 0 : balances?.get(key || NO_LOT) ?? 0);
  };
  const save = async () => {
    const lotId = item?.trackLots && lotKey && lotKey !== "new" ? lotKey : undefined;
    if (await act({ type: "createAdjustment", input: { date, itemId, qty: diff, reason, lotId } }, "Đã điều chỉnh tồn kho.")) onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Kiểm kê / điều chỉnh tồn kho"
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save} disabled={!diff}>Ghi nhận chênh lệch</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Mặt hàng" className="sm:col-span-2">
          {(id) => (
            <select id={id} className={inputClass} value={itemId} onChange={(e) => pickItem(e.target.value)}>
              {data.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          )}
        </Field>
        {item?.trackLots && (
          <Field label="Lô" className="sm:col-span-2" hint="Hàng hỏng, lô bị Loại: đếm 0 để xuất hủy cả lô.">
            {(id) => (
              <select id={id} className={inputClass} value={lotKey} onChange={(e) => pickLot(e.target.value)}>
                {(balances?.get(NO_LOT) ?? 0) !== 0 && <option value="">Hàng chưa có lô · {qty(balances!.get(NO_LOT)!)} {item.unit}</option>}
                {lotOptions.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code} · {qty(balances?.get(l.id) ?? 0)} {item.unit} · {QC_STATUS[l.qcStatus].label}
                  </option>
                ))}
                <option value="new">Hàng thừa không thuộc lô nào (tạo lô mới)</option>
              </select>
            )}
          </Field>
        )}
        <Field label="Tồn sổ sách">{(id) => <input id={id} className={inputClass} disabled value={`${qty(book)} ${item?.unit ?? ""}`} />}</Field>
        <Field label="Số đếm thực tế">{(id) => <NumberInput id={id} value={counted} min={0} onChange={setCounted} />}</Field>
        <Field label="Ngày">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Lý do">{(id) => <input id={id} className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
      </div>
      <p className={`mt-3 text-sm ${diff < 0 ? "text-flag-red" : diff > 0 ? "text-green-700" : "text-ink-500"}`}>
        Chênh lệch: {diff > 0 ? "+" : ""}{qty(diff)} {item?.unit} · giá trị {money(diff * (item?.avgCost ?? 0))}
        {diff < 0 && " (ghi vào chi phí khác 811)"}
        {diff > 0 && " (ghi vào thu nhập khác 711)"}
      </p>
    </Modal>
  );
}
