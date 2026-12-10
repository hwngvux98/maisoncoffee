"use client";

import { useMemo, useState } from "react";
import { Download, Factory, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { uid } from "@/lib/erp/ops";
import { useData, useRole } from "@/lib/erp/store";
import { dateVN, money, moneyShort, qty, todayISO } from "@/lib/erp/format";
import { MOVE_KINDS } from "@/lib/erp/labels";
import { draftDemand, stockMap } from "@/lib/erp/selectors";
import { downloadCsv } from "@/lib/erp/csv";
import type { BomLine, Item, ItemKind, StockMoveKind } from "@/lib/erp/types";
import { products as webProducts } from "@/lib/products";
import {
  Badge, Button, Card, Empty, Field, Modal, NumberInput, PageHeader, ShowMore, Stat, TableWrap, Tabs,
  act, inputClass, td, tdR, th, thR, useLimit,
} from "../ui";

type Tab = "stock" | "production" | "moves" | "adjust";

export function InventoryView() {
  const data = useData();
  const role = useRole();
  const [tab, setTab] = useState<Tab>("stock");
  const [itemModal, setItemModal] = useState<Item | "new" | null>(null);
  const [cardItem, setCardItem] = useState<Item | null>(null);
  const [prodOpen, setProdOpen] = useState(false);
  const [adjOpen, setAdjOpen] = useState(false);
  const stock = useMemo(() => stockMap(data), [data]);
  const reserved = useMemo(() => draftDemand(data), [data]);

  const valueOf = (kind: ItemKind) => data.items.filter((i) => i.kind === kind).reduce((s, i) => s + Math.max(stock.get(i.id) ?? 0, 0) * i.avgCost, 0);
  const low = data.items.filter((i) => i.active && (stock.get(i.id) ?? 0) <= i.reorderPoint);

  return (
    <>
      <PageHeader
        title="Kho & sản xuất"
        subtitle="Tồn kho tính theo phương pháp bình quân gia quyền. Lệnh sản xuất trừ nguyên liệu theo định mức (BOM) và nhập thành phẩm."
        actions={
          <>
            {(role === "admin" || role === "production") && (
              <>
                <Button onClick={() => setAdjOpen(true)}><SlidersHorizontal size={16} /> Kiểm kê / điều chỉnh</Button>
                <Button onClick={() => setProdOpen(true)}><Factory size={16} /> Lệnh sản xuất</Button>
              </>
            )}
            {role === "admin" && <Button variant="primary" onClick={() => setItemModal("new")}><Plus size={16} /> Thêm mặt hàng</Button>}
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Giá trị thành phẩm" value={moneyShort(valueOf("finished"))} />
        <Stat label="Giá trị nguyên vật liệu" value={moneyShort(valueOf("material"))} />
        <Stat label="Mặt hàng dưới mức tối thiểu" value={low.length} tone={low.length ? "warn" : "good"} sub={low.length ? low.map((i) => i.sku).join(", ") : "Ổn định"} />
        <Stat label="Lệnh sản xuất tháng này" value={data.production.filter((p) => p.date.slice(0, 7) === todayISO().slice(0, 7)).length} />
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "stock", label: "Tồn kho" },
          { id: "production", label: "Sản xuất" },
          { id: "moves", label: "Lịch sử nhập xuất" },
          { id: "adjust", label: "Điều chỉnh" },
        ]}
      />

      {tab === "stock" && (
        <div className="space-y-4">
          {(["finished", "material"] as const).map((kind) => (
            <Card key={kind} title={kind === "finished" ? "Thành phẩm" : "Nguyên vật liệu & bao bì"}>
              <TableWrap>
                <thead>
                  <tr>
                    <th className={th}>SKU</th>
                    <th className={th}>Tên</th>
                    <th className={thR}>Tồn</th>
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
                              <a href={`/shop/${i.productSlug}`} target="_blank" rel="noreferrer" className="text-xs font-medium text-green-700 hover:underline">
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
          ))}
        </div>
      )}

      {tab === "production" && <ProductionList />}
      {tab === "moves" && <MovesList />}
      {tab === "adjust" && <AdjustList />}

      {itemModal && <ItemModal item={itemModal === "new" ? undefined : itemModal} onClose={() => setItemModal(null)} />}
      {cardItem && <StockCard item={cardItem} onClose={() => setCardItem(null)} />}
      <ProductionModal open={prodOpen} onClose={() => setProdOpen(false)} />
      <AdjustModal open={adjOpen} onClose={() => setAdjOpen(false)} />
    </>
  );
}

/* --------------------------------------------------------------- lists */

function ProductionList() {
  const data = useData();
  const { limit, more } = useLimit(30);
  const list = [...data.production].reverse();
  const name = (id: string) => data.items.find((i) => i.id === id)?.name ?? id;
  const unit = (id: string) => data.items.find((i) => i.id === id)?.unit ?? "";
  if (!list.length) return <Card><Empty>Chưa có lệnh sản xuất.</Empty></Card>;
  return (
    <Card>
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Số lệnh</th>
            <th className={th}>Ngày</th>
            <th className={th}>Thành phẩm</th>
            <th className={thR}>Số lượng</th>
            <th className={th}>Nguyên liệu tiêu hao</th>
            <th className={thR}>Tổng chi phí</th>
            <th className={thR}>Giá thành / đv</th>
          </tr>
        </thead>
        <tbody>
          {list.slice(0, limit).map((b) => (
            <tr key={b.id}>
              <td className={td}>{b.code}</td>
              <td className={td}>{dateVN(b.date)}</td>
              <td className={td}>{name(b.outputItemId)}</td>
              <td className={tdR}>{qty(b.qty)} {unit(b.outputItemId)}</td>
              <td className={`${td} text-xs text-ink-500`}>{b.inputs.map((i) => `${name(i.itemId)}: ${qty(i.qty)} ${unit(i.itemId)}`).join(" · ")}</td>
              <td className={tdR}>{money(b.totalCost)}</td>
              <td className={tdR}>{money(b.totalCost / b.qty)}</td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
      <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
    </Card>
  );
}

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
  return (
    <Modal open onClose={onClose} title={`Thẻ kho · ${item.name}`} wide>
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Ngày</th>
            <th className={th}>Loại</th>
            <th className={th}>Chứng từ</th>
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
  const materials = data.items.filter((i) => i.kind === "material");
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
              <option value="finished">Thành phẩm</option>
              <option value="material">Nguyên vật liệu / bao bì</option>
            </select>
          )}
        </Field>
        <Field label="Đơn vị tính">{(id) => <input id={id} className={inputClass} value={form.unit} onChange={(e) => set("unit", e.target.value)} />}</Field>
        <Field label="Tồn tối thiểu">{(id) => <NumberInput id={id} value={form.reorderPoint} min={0} onChange={(n) => set("reorderPoint", n)} />}</Field>
        {form.kind === "finished" && (
          <Field label="Giá bán lẻ">{(id) => <NumberInput id={id} value={form.price} min={0} step={1000} onChange={(n) => set("price", n)} />}</Field>
        )}
        {!item && form.kind === "material" && (
          <Field label="Giá vốn tham chiếu" hint="Cập nhật tự động khi nhập mua">{(id) => <NumberInput id={id} value={form.avgCost} min={0} onChange={(n) => set("avgCost", n)} />}</Field>
        )}
        <label className="flex items-center gap-2 self-end pb-2.5 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.active} onChange={(e) => set("active", e.target.checked)} /> Đang kinh doanh
        </label>
        {form.kind === "finished" && (
          <Field
            label="Sản phẩm trên website"
            className="sm:col-span-3"
            hint="Giá bán lẻ, trạng thái kinh doanh và tồn kho của mặt hàng này sẽ hiển thị trên trang sản phẩm đã chọn. Bỏ “Đang kinh doanh” để ẩn khỏi website."
          >
            {(id) => (
              <select id={id} className={inputClass} value={form.productSlug ?? ""} onChange={(e) => set("productSlug", e.target.value || undefined)}>
                <option value="">Không bán online</option>
                {webProducts.map((p) => {
                  const taken = data.items.find((x) => x.productSlug === p.slug && x.id !== form.id);
                  return (
                    <option key={p.slug} value={p.slug} disabled={Boolean(taken)}>
                      {p.name} · {p.variant} (/shop/{p.slug}){taken ? ` — đã gắn với ${taken.sku}` : ""}
                    </option>
                  );
                })}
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

function ProductionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useData();
  const finished = data.items.filter((i) => i.kind === "finished" && i.active && i.bom?.length);
  const [itemId, setItemId] = useState(finished[0]?.id ?? "");
  const [q, setQ] = useState(50);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const stock = stockMap(data);
  const item = data.items.find((i) => i.id === itemId);
  const needs = (item?.bom ?? []).map((b) => {
    const m = data.items.find((i) => i.id === b.itemId)!;
    return { m, need: b.qty * q, have: stock.get(m.id) ?? 0 };
  });
  const cost = needs.reduce((s, n) => s + n.need * n.m.avgCost, 0);
  const save = async () => {
    if (await act({ type: "createProduction", input: { date, outputItemId: itemId, qty: q, note } }, `Đã nhập kho ${qty(q)} ${item?.unit} ${item?.name}.`)) onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Lệnh sản xuất (rang & đóng gói)"
      wide
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Xác nhận sản xuất</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Thành phẩm" className="sm:col-span-3">
          {(id) => (
            <select id={id} className={inputClass} value={itemId} onChange={(e) => setItemId(e.target.value)}>
              {finished.map((i) => <option key={i.id} value={i.id}>{i.name} — tồn {qty(stock.get(i.id) ?? 0)}</option>)}
            </select>
          )}
        </Field>
        <Field label={`Số lượng (${item?.unit ?? ""})`}>{(id) => <NumberInput id={id} value={q} min={0} step={1} onChange={setQ} />}</Field>
        <Field label="Ngày">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Ghi chú">{(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Mẻ rang số…" />}</Field>
      </div>
      <h3 className="mb-2 mt-5 text-sm font-semibold">Nguyên vật liệu cần dùng</h3>
      <ul className="divide-y divide-line rounded-lg border border-line text-sm">
        {needs.map(({ m, need, have }) => (
          <li key={m.id} className="flex justify-between gap-3 px-3 py-2">
            <span>{m.name}</span>
            <span className={`tabular-nums ${have < need ? "font-semibold text-flag-red" : "text-ink-700"}`}>
              {qty(need)} / tồn {qty(have)} {m.unit}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-ink-500">
        Giá thành dự kiến: <strong className="text-ink-900">{money(cost)}</strong> ({money(q ? cost / q : 0)} / {item?.unit})
      </p>
    </Modal>
  );
}

function AdjustModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useData();
  const stock = stockMap(data);
  const [itemId, setItemId] = useState(data.items[0]?.id ?? "");
  const [counted, setCounted] = useState<number>(stock.get(data.items[0]?.id ?? "") ?? 0);
  const [date, setDate] = useState(todayISO());
  const [reason, setReason] = useState("Kiểm kê định kỳ");
  const book = stock.get(itemId) ?? 0;
  const diff = Math.round((counted - book) * 1000) / 1000;
  const item = data.items.find((i) => i.id === itemId);
  const save = async () => {
    if (await act({ type: "createAdjustment", input: { date, itemId, qty: diff, reason } }, "Đã điều chỉnh tồn kho.")) onClose();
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
            <select id={id} className={inputClass} value={itemId} onChange={(e) => { setItemId(e.target.value); setCounted(stock.get(e.target.value) ?? 0); }}>
              {data.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          )}
        </Field>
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
