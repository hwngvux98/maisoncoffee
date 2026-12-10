"use client";

import { useMemo, useState } from "react";
import { ClipboardCheck, Flame, Package, Printer, Search, ShieldAlert } from "lucide-react";
import { useData, useRole } from "@/lib/erp/store";
import { addDays, dateVN, money, qty, todayISO } from "@/lib/erp/format";
import { LOT_SOURCES, QC_FIELDS, QC_STAGES, QC_STATUS, qcOutOfSpec } from "@/lib/erp/labels";
import { QC_STAGE_OF, lotBalances, usableQty } from "@/lib/erp/ops";
import { findLot, lotRows, originsOf, roastLoss, roastRows, traceLot, type LotRow, type TraceNode } from "@/lib/erp/lots";
import { downloadCsv } from "@/lib/erp/csv";
import type { Lot, QcCheck, QcMetrics, QcStage, QcStatus } from "@/lib/erp/types";
import {
  Badge, Button, Card, Empty, Field, Modal, NumberInput, PageHeader, ShowMore, Stat, TableWrap, Tabs,
  act, inputClass, td, tdR, th, thR, useLimit,
} from "../ui";
import { printLotLabel } from "../LotLabel";

type Tab = "lots" | "roast" | "pack" | "trace";

export function ProductionView() {
  const data = useData();
  const role = useRole();
  const canWork = role === "admin" || role === "production";
  const today = todayISO();
  // A scanned label opens /admin/production?lot=CODE straight on its trace.
  const [initialLot] = useState(() => (typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("lot") ?? ""));
  const [tab, setTab] = useState<Tab>(initialLot ? "trace" : "lots");
  const [roastOpen, setRoastOpen] = useState(false);
  const [packOpen, setPackOpen] = useState(false);
  const [qcLot, setQcLot] = useState<Lot | "pick" | null>(null);
  const [traceCode, setTraceCode] = useState(initialLot);

  const rows = useMemo(() => lotRows(data, today), [data, today]);
  const inStock = rows.filter((r) => r.qty > 0);
  const pending = inStock.filter((r) => r.lot.qcStatus === "pending");
  const held = inStock.filter((r) => r.lot.qcStatus === "hold");
  const expiring = inStock.filter((r) => r.lot.qcStatus === "passed" && r.daysLeft !== undefined && r.daysLeft <= 30);
  const loss = roastLoss(data, addDays(today, -30), today);

  const trace = (code: string) => {
    setTraceCode(code);
    setTab("trace");
  };

  return (
    <>
      <PageHeader
        title="Sản xuất & QC"
        subtitle="Rang (nhân xanh → cà phê rang theo hao hụt thực tế) → QC → đóng gói (cà phê rang + bao bì → thành phẩm) → QC. Chỉ lô Đạt mới được dùng và bán."
        actions={
          canWork && (
            <>
              <Button onClick={() => setQcLot("pick")}><ClipboardCheck size={16} /> Phiếu QC</Button>
              <Button onClick={() => setPackOpen(true)}><Package size={16} /> Đóng gói</Button>
              <Button variant="primary" onClick={() => setRoastOpen(true)}><Flame size={16} /> Mẻ rang</Button>
            </>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Lô chờ QC" value={pending.length} tone={pending.length ? "warn" : "good"} sub={pending.length ? pending.slice(0, 3).map((r) => r.lot.code).join(", ") : "Không có"} />
        <Stat label="Lô đang giữ" value={held.length} tone={held.length ? "bad" : "good"} sub={held.length ? held.slice(0, 3).map((r) => r.lot.code).join(", ") : "Không có"} />
        <Stat label="Hao hụt rang 30 ngày" value={`${loss.lossPct.toLocaleString("vi-VN")}%`} sub={`${loss.batches} mẻ · ${qty(loss.kgIn)} kg nhân → ${qty(loss.kgOut)} kg rang`} />
        <Stat label="Lô hết hạn ≤ 30 ngày" value={expiring.length} tone={expiring.length ? "warn" : "good"} sub={expiring.length ? expiring.slice(0, 3).map((r) => r.lot.code).join(", ") : "Ổn định"} />
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "lots", label: "Lô hàng & QC" },
          { id: "roast", label: "Mẻ rang" },
          { id: "pack", label: "Đóng gói" },
          { id: "trace", label: "Truy xuất" },
        ]}
      />

      {tab === "lots" && <LotsList rows={rows} canWork={canWork} onQc={setQcLot} onTrace={trace} />}
      {tab === "roast" && <RoastList onTrace={trace} />}
      {tab === "pack" && <PackList onTrace={trace} />}
      {tab === "trace" && <TracePanel key={traceCode} code={traceCode} onCode={setTraceCode} />}

      {roastOpen && <RoastModal onClose={() => setRoastOpen(false)} />}
      {packOpen && <PackModal onClose={() => setPackOpen(false)} />}
      {qcLot && <QcModal lot={qcLot === "pick" ? undefined : qcLot} onClose={() => setQcLot(null)} />}
    </>
  );
}

/* ---------------------------------------------------------------- lots */

function QcBadge({ status }: { status: QcStatus }) {
  return <Badge tone={QC_STATUS[status].tone}>{QC_STATUS[status].label}</Badge>;
}

function Expiry({ row }: { row: Pick<LotRow, "lot" | "daysLeft" | "expired"> }) {
  if (!row.lot.expiry) return <span className="text-ink-500">—</span>;
  return (
    <span className={row.expired ? "font-semibold text-flag-red" : row.daysLeft !== undefined && row.daysLeft <= 30 ? "text-gold-700" : ""}>
      {dateVN(row.lot.expiry)}
      {row.expired ? " · hết hạn" : row.daysLeft !== undefined && row.daysLeft <= 30 ? ` · còn ${row.daysLeft} ngày` : ""}
    </span>
  );
}

function LotsList({ rows, canWork, onQc, onTrace }: { rows: LotRow[]; canWork: boolean; onQc: (l: Lot) => void; onTrace: (code: string) => void }) {
  const data = useData();
  const [status, setStatus] = useState<QcStatus | "">("");
  const [itemId, setItemId] = useState("");
  const [all, setAll] = useState(false);
  const { limit, more, reset } = useLimit(50);
  const tracked = data.items.filter((i) => i.trackLots);
  const list = rows
    .filter((r) => (all || r.qty > 0) && (!status || r.lot.qcStatus === status) && (!itemId || r.item.id === itemId))
    // Newest first, but lots needing attention on top.
    .sort((a, b) => {
      const rank = (r: LotRow) => (r.lot.qcStatus === "pending" ? 0 : r.lot.qcStatus === "hold" ? 1 : 2);
      return rank(a) - rank(b) || (a.lot.date < b.lot.date ? 1 : a.lot.date > b.lot.date ? -1 : 0);
    });
  return (
    <Card
      actions={
        <Button
          size="sm"
          onClick={() =>
            downloadCsv("lo-hang.csv", ["Mã lô", "SKU", "Mặt hàng", "Ngày", "Hạn dùng", "Nguồn", "Tồn", "Đơn vị", "QC"],
              list.map((r) => [r.lot.code, r.item.sku, r.item.name, r.lot.date, r.lot.expiry ?? "", LOT_SOURCES[r.lot.source], r.qty, r.item.unit, QC_STATUS[r.lot.qcStatus].label]))
          }
        >
          CSV
        </Button>
      }
      title={
        <div className="flex flex-wrap items-center gap-2 font-normal">
          <select aria-label="Mặt hàng" className={`${inputClass} h-9 w-auto max-w-64`} value={itemId} onChange={(e) => { setItemId(e.target.value); reset(); }}>
            <option value="">Tất cả mặt hàng theo lô</option>
            {tracked.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <select aria-label="Trạng thái QC" className={`${inputClass} h-9 w-auto max-w-48`} value={status} onChange={(e) => { setStatus(e.target.value as QcStatus | ""); reset(); }}>
            <option value="">Mọi trạng thái QC</option>
            {Object.entries(QC_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-green-700" checked={all} onChange={(e) => { setAll(e.target.checked); reset(); }} /> Cả lô đã hết
          </label>
        </div>
      }
    >
      {tracked.length === 0 ? (
        <Empty>Chưa có mặt hàng nào quản lý theo lô. Vào Kho → sửa mặt hàng → bật “Quản lý theo lô”.</Empty>
      ) : list.length === 0 ? (
        <Empty>Không có lô phù hợp.</Empty>
      ) : (
        <>
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Mã lô</th>
                <th className={th}>Mặt hàng</th>
                <th className={th}>Ngày</th>
                <th className={th}>Hạn dùng</th>
                <th className={th}>Nguồn</th>
                <th className={thR}>Tồn</th>
                <th className={th}>QC</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, limit).map((r) => (
                <tr key={r.lot.id} className={r.qty > 0 ? "" : "opacity-60"}>
                  <td className={`${td} whitespace-nowrap font-mono text-xs`}>
                    <button type="button" className="font-medium text-green-700 hover:underline" onClick={() => onTrace(r.lot.code)}>{r.lot.code}</button>
                  </td>
                  <td className={td}>{r.item.name}</td>
                  <td className={td}>{dateVN(r.lot.date)}</td>
                  <td className={td}><Expiry row={r} /></td>
                  <td className={`${td} text-xs text-ink-500`}>{LOT_SOURCES[r.lot.source]}{r.lot.note ? ` · ${r.lot.note}` : ""}</td>
                  <td className={tdR}><strong>{qty(r.qty)}</strong> {r.item.unit}</td>
                  <td className={td}>
                    <QcBadge status={r.lot.qcStatus} />
                    {r.lastCheck && r.lot.qcStatus !== "passed" && r.lastCheck.note && <p className="mt-1 max-w-56 text-xs text-ink-500">{r.lastCheck.note}</p>}
                  </td>
                  <td className={`${td} whitespace-nowrap text-right`}>
                    {canWork && r.lot.qcStatus !== "rejected" && (
                      <Button size="sm" variant={r.lot.qcStatus === "pending" ? "primary" : "ghost"} onClick={() => onQc(r.lot)}>
                        {r.lot.qcStatus === "pending" ? "Kiểm QC" : "Kiểm lại"}
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" aria-label={`In nhãn lô ${r.lot.code}`} onClick={() => printLotLabel(r.lot, r.item, data)}>
                      <Printer size={15} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
        </>
      )}
    </Card>
  );
}

/* --------------------------------------------------------- batch lists */

function RoastList({ onTrace }: { onTrace: (code: string) => void }) {
  const data = useData();
  const { limit, more } = useLimit(30);
  const list = useMemo(() => roastRows(data), [data]);
  if (!list.length) return <Card><Empty>Chưa có mẻ rang. Bấm “Mẻ rang” để ghi mẻ đầu tiên.</Empty></Card>;
  return (
    <Card
      actions={
        <Button
          size="sm"
          onClick={() =>
            downloadCsv("me-rang.csv", ["Số mẻ", "Ngày", "Lô", "Máy", "Profile", "Người rang", "Nhân vào (kg)", "Rang ra (kg)", "Hao hụt %", "Giá thành/kg", "Agtron", "Cupping", "QC"],
              list.map((r) => [r.batch.code, r.batch.date, r.lot?.code ?? "", r.batch.roast?.machine ?? "", r.batch.roast?.profile ?? "", r.batch.roast?.roaster ?? "",
                r.batch.roast?.kgIn ?? "", r.batch.roast?.kgOut ?? "", r.batch.roast?.lossPct ?? "", Math.round(r.unitCost),
                String(r.check?.metrics.agtron ?? ""), String(r.check?.metrics.cupping ?? ""), r.lot ? QC_STATUS[r.lot.qcStatus].label : ""]))
          }
        >
          CSV
        </Button>
      }
    >
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Số mẻ</th>
            <th className={th}>Ngày</th>
            <th className={th}>Lô rang</th>
            <th className={th}>Máy · Profile</th>
            <th className={th}>Người rang</th>
            <th className={thR}>Nhân vào</th>
            <th className={thR}>Rang ra</th>
            <th className={thR}>Hao hụt</th>
            <th className={thR}>Giá thành / kg</th>
            <th className={thR}>Agtron</th>
            <th className={thR}>Cupping</th>
            <th className={th}>QC</th>
          </tr>
        </thead>
        <tbody>
          {list.slice(0, limit).map(({ batch: b, lot, check, unitCost }) => (
            <tr key={b.id}>
              <td className={td}>{b.code}</td>
              <td className={td}>{dateVN(b.date)}</td>
              <td className={`${td} whitespace-nowrap font-mono text-xs`}>
                {lot ? <button type="button" className="text-green-700 hover:underline" onClick={() => onTrace(lot.code)}>{lot.code}</button> : "—"}
              </td>
              <td className={`${td} text-xs`}>{b.roast?.machine || "—"}{b.roast?.profile ? ` · ${b.roast.profile}` : ""}</td>
              <td className={td}>{b.roast?.roaster}</td>
              <td className={tdR}>{qty(b.roast?.kgIn ?? 0)} kg</td>
              <td className={tdR}>{qty(b.roast?.kgOut ?? b.qty)} kg</td>
              <td className={`${tdR} ${(b.roast?.lossPct ?? 0) > 20 ? "font-semibold text-flag-red" : ""}`}>{(b.roast?.lossPct ?? 0).toLocaleString("vi-VN")}%</td>
              <td className={tdR}>{money(unitCost)}</td>
              <td className={tdR}>{String(check?.metrics.agtron ?? "—")}</td>
              <td className={tdR}>{check?.metrics.cupping !== undefined ? Number(check.metrics.cupping).toLocaleString("vi-VN") : "—"}</td>
              <td className={td}>{lot ? <QcBadge status={lot.qcStatus} /> : "—"}</td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
      <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
    </Card>
  );
}

function PackList({ onTrace }: { onTrace: (code: string) => void }) {
  const data = useData();
  const { limit, more } = useLimit(30);
  const list = [...data.production].filter((b) => b.stage !== "roast").reverse();
  const items = new Map(data.items.map((i) => [i.id, i]));
  const lots = new Map(data.lots.map((l) => [l.id, l]));
  if (!list.length) return <Card><Empty>Chưa có lệnh đóng gói.</Empty></Card>;
  return (
    <Card>
      <TableWrap>
        <thead>
          <tr>
            <th className={th}>Số lệnh</th>
            <th className={th}>Ngày</th>
            <th className={th}>Thành phẩm</th>
            <th className={thR}>Số lượng</th>
            <th className={th}>Lô</th>
            <th className={th}>Đầu vào (lô)</th>
            <th className={thR}>Tổng chi phí</th>
            <th className={thR}>Giá thành / đv</th>
          </tr>
        </thead>
        <tbody>
          {list.slice(0, limit).map((b) => {
            const out = items.get(b.outputItemId);
            const lot = b.outputLotId ? lots.get(b.outputLotId) : undefined;
            return (
              <tr key={b.id}>
                <td className={td}>{b.code}</td>
                <td className={td}>{dateVN(b.date)}</td>
                <td className={td}>{out?.name}</td>
                <td className={tdR}>{qty(b.qty)} {out?.unit}</td>
                <td className={`${td} whitespace-nowrap font-mono text-xs`}>
                  {lot ? <button type="button" className="text-green-700 hover:underline" onClick={() => onTrace(lot.code)}>{lot.code}</button> : "—"}
                </td>
                <td className={`${td} text-xs text-ink-500`}>
                  {b.inputs.map((i) => {
                    const it = items.get(i.itemId);
                    const lotCodes = (i.lots ?? []).map((x) => lots.get(x.lotId)?.code).filter(Boolean).join(", ");
                    return `${it?.name ?? i.itemId}: ${qty(i.qty)} ${it?.unit ?? ""}${lotCodes ? ` (${lotCodes})` : ""}`;
                  }).join(" · ")}
                </td>
                <td className={tdR}>{money(b.totalCost)}</td>
                <td className={tdR}>{money(b.totalCost / b.qty)}</td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>
      <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
    </Card>
  );
}

/* ------------------------------------------------------------- modals */

/** Lots of an item that can be used on `date`, with balances, FEFO first. */
function usableLots(data: ReturnType<typeof useData>, itemId: string, date: string) {
  const bal = lotBalances(data, itemId);
  return lotRows(data, date).filter((r) => r.item.id === itemId && r.usable && (bal.get(r.lot.id) ?? 0) > 0);
}

function LotPicker({ itemId, date, value, onChange, label = "Lô" }: { itemId: string; date: string; value: string; onChange: (v: string) => void; label?: string }) {
  const data = useData();
  const item = data.items.find((i) => i.id === itemId);
  if (!item?.trackLots) return null;
  const lots = usableLots(data, itemId, date);
  return (
    <Field label={label} hint={lots.length ? "Để trống: tự lấy lô hết hạn trước (FEFO)." : "Không có lô Đạt QC còn hạn."}>
      {(id) => (
        <select id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Tự động (FEFO)</option>
          {lots.map((r) => (
            <option key={r.lot.id} value={r.lot.id}>
              {r.lot.code} · còn {qty(r.qty)} {item.unit}{r.lot.expiry ? ` · HSD ${dateVN(r.lot.expiry)}` : ""}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function RoastModal({ onClose }: { onClose: () => void }) {
  const data = useData();
  const greens = data.items.filter((i) => i.kind === "material" && i.active && i.trackLots);
  const semis = data.items.filter((i) => i.kind === "semi" && i.active);
  const [date, setDate] = useState(todayISO());
  const [inputItemId, setInput] = useState(greens[0]?.id ?? "");
  const [outputItemId, setOutput] = useState(semis[0]?.id ?? "");
  const [lotId, setLotId] = useState("");
  const [kgIn, setKgIn] = useState(15);
  const [kgOut, setKgOut] = useState(0);
  // Suggest the last batch's machine and roaster.
  const [last] = useState(() => [...data.production].reverse().find((b) => b.stage === "roast")?.roast);
  const [machine, setMachine] = useState(last?.machine ?? "");
  const [profile, setProfile] = useState("");
  const [roaster, setRoaster] = useState(last?.roaster ?? "");
  const [note, setNote] = useState("");
  const green = data.items.find((i) => i.id === inputItemId);
  const loss = kgIn > 0 && kgOut > 0 ? (1 - kgOut / kgIn) * 100 : 0;
  const cost = (green?.avgCost ?? 0) * kgIn;
  const usable = inputItemId ? usableQty(data, inputItemId, date) : 0;
  const save = async () => {
    if (await act({ type: "createRoast", input: { date, inputItemId, lotId, kgIn, outputItemId, kgOut, machine, profile, roaster, note } }, "Đã ghi mẻ rang. Lô rang đang chờ QC.")) onClose();
  };
  if (!greens.length || !semis.length)
    return (
      <Modal open onClose={onClose} title="Mẻ rang">
        <p className="text-sm">
          Cần ít nhất một nguyên liệu <strong>cà phê nhân quản lý theo lô</strong> và một mặt hàng <strong>bán thành phẩm (cà phê rang mộc)</strong>.
          Quản trị tạo/sửa trong Kho → Thêm mặt hàng.
        </p>
      </Modal>
    );
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title="Ghi mẻ rang"
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save} disabled={!(kgOut > 0)}>Lưu mẻ rang</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Ngày rang">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Nhân xanh" className="sm:col-span-2">
          {(id) => (
            <select id={id} className={inputClass} value={inputItemId} onChange={(e) => { setInput(e.target.value); setLotId(""); }}>
              {greens.map((i) => <option key={i.id} value={i.id}>{i.name} — dùng được {qty(usableQty(data, i.id, date))} {i.unit}</option>)}
            </select>
          )}
        </Field>
        <LotPicker itemId={inputItemId} date={date} value={lotId} onChange={setLotId} label="Lô nhân xanh" />
        <Field label="Nhân vào (kg) *" hint={`Dùng được: ${qty(usable)} kg`}>{(id) => <NumberInput id={id} value={kgIn} min={0} step={0.1} onChange={setKgIn} />}</Field>
        <Field label="Cân ra sau rang (kg) *" hint="Cân thực tế khi ra lò">{(id) => <NumberInput id={id} value={kgOut} min={0} step={0.1} onChange={setKgOut} />}</Field>
        <Field label="Ra bán thành phẩm">
          {(id) => (
            <select id={id} className={inputClass} value={outputItemId} onChange={(e) => setOutput(e.target.value)}>
              {semis.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          )}
        </Field>
        <Field label="Máy rang">{(id) => <input id={id} className={inputClass} value={machine} onChange={(e) => setMachine(e.target.value)} placeholder="VD: Giesen W15" />}</Field>
        <Field label="Profile">{(id) => <input id={id} className={inputClass} value={profile} onChange={(e) => setProfile(e.target.value)} placeholder="VD: Medium · Filter" />}</Field>
        <Field label="Người rang *">{(id) => <input id={id} className={inputClass} value={roaster} onChange={(e) => setRoaster(e.target.value)} />}</Field>
        <Field label="Ghi chú" className="sm:col-span-3">{(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nhiệt độ vào, thời gian phát triển…" />}</Field>
      </div>
      <p className={`mt-3 text-sm ${loss > 20 || (kgOut > 0 && loss < 10) ? "text-flag-red" : "text-ink-500"}`}>
        Hao hụt: <strong>{kgOut > 0 ? `${loss.toFixed(1)}%` : "—"}</strong> (thường 12–20%) · Giá thành dự kiến{" "}
        <strong className="text-ink-900">{kgOut > 0 ? `${money(cost / kgOut)} / kg` : "—"}</strong> (tổng {money(cost)})
      </p>
    </Modal>
  );
}

function PackModal({ onClose }: { onClose: () => void }) {
  const data = useData();
  const finished = data.items.filter((i) => i.kind === "finished" && i.active && i.bom?.length);
  const [itemId, setItemId] = useState(finished[0]?.id ?? "");
  const [q, setQ] = useState(50);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [inputLots, setInputLots] = useState<Record<string, string>>({});
  const item = data.items.find((i) => i.id === itemId);
  const needs = (item?.bom ?? []).map((b) => {
    const m = data.items.find((i) => i.id === b.itemId)!;
    return { m, need: Math.round(b.qty * q * 1000) / 1000, have: usableQty(data, m.id, date) };
  });
  const cost = needs.reduce((s, n) => s + n.need * n.m.avgCost, 0);
  const save = async () => {
    const lotsChosen = Object.fromEntries(Object.entries(inputLots).filter(([, v]) => v));
    if (await act({ type: "createProduction", input: { date, outputItemId: itemId, qty: q, note, inputLots: lotsChosen } }, `Đã đóng gói ${qty(q)} ${item?.unit} ${item?.name}.`)) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Lệnh đóng gói"
      wide
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save}>Xác nhận đóng gói</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Thành phẩm" className="sm:col-span-3">
          {(id) => (
            <select id={id} className={inputClass} value={itemId} onChange={(e) => { setItemId(e.target.value); setInputLots({}); }}>
              {finished.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          )}
        </Field>
        <Field label={`Số lượng (${item?.unit ?? ""})`}>{(id) => <NumberInput id={id} value={q} min={0} step={1} onChange={setQ} />}</Field>
        <Field label="Ngày">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Ghi chú">{(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      </div>
      <h3 className="mb-2 mt-5 text-sm font-semibold">Đầu vào theo định mức</h3>
      <ul className="divide-y divide-line rounded-lg border border-line text-sm">
        {needs.map(({ m, need, have }) => (
          <li key={m.id} className="px-3 py-2">
            <div className="flex justify-between gap-3">
              <span>{m.name}</span>
              <span className={`tabular-nums ${have < need ? "font-semibold text-flag-red" : "text-ink-700"}`}>
                {qty(need)} / dùng được {qty(have)} {m.unit}
              </span>
            </div>
            {m.trackLots && (
              <div className="mt-2 max-w-md">
                <LotPicker itemId={m.id} date={date} value={inputLots[m.id] ?? ""} onChange={(v) => setInputLots((x) => ({ ...x, [m.id]: v }))} label={`Lô ${m.name}`} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-ink-500">
        Giá thành dự kiến: <strong className="text-ink-900">{money(cost)}</strong> ({money(q ? cost / q : 0)} / {item?.unit})
        {item?.trackLots && " · Thành phẩm vào lô mới, chờ QC đóng gói trước khi bán."}
      </p>
    </Modal>
  );
}

function QcModal({ lot: given, onClose }: { lot?: Lot; onClose: () => void }) {
  const data = useData();
  const today = todayISO();
  const open = lotRows(data, today).filter((r) => r.qty > 0 && r.lot.qcStatus !== "rejected");
  const [lotId, setLotId] = useState(given?.id ?? open.find((r) => r.lot.qcStatus === "pending")?.lot.id ?? open[0]?.lot.id ?? "");
  const lot = data.lots.find((l) => l.id === lotId);
  const item = data.items.find((i) => i.id === lot?.itemId);
  const stage: QcStage = item ? QC_STAGE_OF[item.kind] : "green";
  const [date, setDate] = useState(today);
  const [inspector, setInspector] = useState("");
  const [metrics, setMetrics] = useState<QcMetrics>({});
  const [result, setResult] = useState<QcCheck["result"]>("passed");
  const [note, setNote] = useState("");
  const off = qcOutOfSpec(stage, metrics);
  const set = (k: string, v: number | string | boolean) => setMetrics((m) => ({ ...m, [k]: v }));
  const save = async () => {
    const label = { passed: "Đạt — lô đã được dùng/bán", hold: "Giữ lô", rejected: "Loại lô" }[result];
    if (await act({ type: "recordQc", input: { date, lotId, inspector, metrics, result, note } }, `Đã lưu phiếu QC: ${label}.`)) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={`Phiếu QC${lot ? ` · lô ${lot.code}` : ""}`}
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save} disabled={!lot}>Lưu kết quả</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Lô" className="sm:col-span-3">
          {(id) => (
            <select id={id} className={inputClass} value={lotId} onChange={(e) => { setLotId(e.target.value); setMetrics({}); }} disabled={Boolean(given)}>
              {given && !open.some((r) => r.lot.id === given.id) && <option value={given.id}>{given.code}</option>}
              {open.map((r) => (
                <option key={r.lot.id} value={r.lot.id}>
                  {r.lot.code} · {r.item.name} · {qty(r.qty)} {r.item.unit} · {QC_STATUS[r.lot.qcStatus].label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Ngày kiểm">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Người kiểm *">{(id) => <input id={id} className={inputClass} value={inspector} onChange={(e) => setInspector(e.target.value)} />}</Field>
        <Field label="Công đoạn">{(id) => <input id={id} className={inputClass} disabled value={QC_STAGES[stage]} />}</Field>
      </div>
      <h3 className="mb-2 mt-5 text-sm font-semibold">Chỉ tiêu</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {QC_FIELDS[stage].map((f) =>
          f.type === "check" ? (
            <label key={f.key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-green-700"
                checked={metrics[f.key] === true}
                onChange={(e) => set(f.key, e.target.checked)}
              />
              {f.label}
            </label>
          ) : (
            <Field key={f.key} label={`${f.label}${f.unit ? ` (${f.unit})` : ""}`} hint={f.hint}>
              {(id) =>
                f.type === "number" ? (
                  <NumberInput id={id} value={typeof metrics[f.key] === "number" ? (metrics[f.key] as number) : 0} min={0} step={f.step ?? 1} onChange={(n) => set(f.key, n)} />
                ) : (
                  <input id={id} className={inputClass} value={String(metrics[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)} />
                )
              }
            </Field>
          )
        )}
      </div>
      {stage === "pack" && (
        <p className="mt-2 text-xs text-ink-500">Bỏ tick một mục nghĩa là mục đó không đạt.</p>
      )}
      {off.length > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-flag-red/10 px-3 py-2 text-sm text-flag-red">
          <ShieldAlert size={16} className="mt-0.5 shrink-0" /> Ngoài chuẩn: {off.join(", ")}. Cân nhắc Giữ hoặc Loại lô.
        </p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Field label="Kết quả">
          {(id) => (
            <select id={id} className={inputClass} value={result} onChange={(e) => setResult(e.target.value as QcCheck["result"])}>
              <option value="passed">Đạt — cho dùng/bán</option>
              <option value="hold">Giữ — chờ xử lý, kiểm lại</option>
              <option value="rejected">Loại — không dùng</option>
            </select>
          )}
        </Field>
        <Field label={result === "passed" ? "Ghi chú" : "Lý do *"} className="sm:col-span-2">
          {(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
      </div>
    </Modal>
  );
}

/* --------------------------------------------------------------- trace */

function TracePanel({ code, onCode }: { code: string; onCode: (c: string) => void }) {
  const data = useData();
  const [text, setText] = useState(code);
  const lot = code ? findLot(data, code) : undefined;
  const trace = lot ? traceLot(data, lot.id) : null;
  return (
    <div className="space-y-4">
      <Card>
        <form
          className="flex flex-wrap items-end gap-2 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            onCode(text.trim());
          }}
        >
          <Field label="Mã lô (in trên nhãn hoặc quét QR)" className="min-w-64 flex-1">
            {(id) => (
              <>
                <input id={id} list="lot-codes" className={inputClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="VD: LO261207-0096" />
                <datalist id="lot-codes">
                  {data.lots.slice(-200).reverse().map((l) => <option key={l.id} value={l.code} />)}
                </datalist>
              </>
            )}
          </Field>
          <Button type="submit" variant="primary"><Search size={16} /> Truy xuất</Button>
        </form>
      </Card>
      {code && !lot && <Card><Empty>Không tìm thấy lô “{code}”.</Empty></Card>}
      {trace && (
        <>
          <Card title="Nguồn gốc (truy ngược)">
            <div className="p-4">
              <OriginSummary node={trace.root} />
              <ul className="mt-3 text-sm"><TraceTree node={trace.root} depth={0} /></ul>
            </div>
          </Card>
          <Card title={`Đã bán cho khách (truy xuôi) · ${trace.sales.length} đơn`}>
            {trace.descendants.length > 0 && (
              <p className="px-4 pt-3 text-sm text-ink-500">
                Lô được làm từ lô này: {trace.descendants.map((d) => `${d.lot.code} (${d.item?.name ?? ""})`).join(", ")}
              </p>
            )}
            {trace.sales.length ? (
              <TableWrap>
                <thead>
                  <tr>
                    <th className={th}>Ngày</th>
                    <th className={th}>Đơn</th>
                    <th className={th}>Khách hàng</th>
                    <th className={th}>Điện thoại</th>
                    <th className={th}>Lô</th>
                    <th className={thR}>Số lượng</th>
                  </tr>
                </thead>
                <tbody>
                  {trace.sales.map((s) => (
                    <tr key={`${s.order.id}-${s.lot.id}`}>
                      <td className={td}>{dateVN(s.order.date)}</td>
                      <td className={td}><a className="text-green-700 hover:underline" href={`/admin/orders/${s.order.id}`}>{s.order.code}</a></td>
                      <td className={td}>{s.customer?.name}</td>
                      <td className={td}>{s.customer?.phone}</td>
                      <td className={`${td} font-mono text-xs`}>{s.lot.code}</td>
                      <td className={tdR}>{qty(s.qty)} {data.items.find((i) => i.id === s.lot.itemId)?.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            ) : (
              <Empty>Chưa bán từ lô này.</Empty>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function OriginSummary({ node }: { node: TraceNode }) {
  const origins = originsOf(node).filter((n) => n !== node || !node.parents.length);
  const text = origins
    .map((o) => `${o.lot.code} · ${o.item?.name ?? ""}${o.supplier ? ` · NCC ${o.supplier.name}` : o.lot.source === "opening" ? " · tồn đầu kỳ" : ""}`)
    .join("; ");
  return (
    <p className="rounded-lg bg-cream-050 px-3 py-2 text-sm">
      <strong>Gốc:</strong> {text || "—"}
    </p>
  );
}

function TraceTree({ node, depth }: { node: TraceNode; depth: number }) {
  const b = node.batch;
  const last = node.checks[node.checks.length - 1];
  return (
    <li className={depth ? "ml-5 border-l border-line pl-4" : ""}>
      <div className="py-1.5">
        <span className="font-mono text-xs font-semibold">{node.lot.code}</span> · {node.item?.name}
        {node.usedQty !== undefined && <span className="text-ink-500"> · dùng {qty(node.usedQty)} {node.item?.unit}</span>}{" "}
        <QcBadge status={node.lot.qcStatus} />
        <div className="text-xs text-ink-500">
          {LOT_SOURCES[node.lot.source]} {dateVN(node.lot.date)}
          {node.lot.expiry && ` · HSD ${dateVN(node.lot.expiry)}`}
          {node.purchase && ` · phiếu nhập ${node.purchase.code}`}
          {node.supplier && ` · NCC ${node.supplier.name}`}
          {b && ` · ${b.code}`}
          {b?.roast && ` · ${b.roast.machine} ${b.roast.profile} · ${b.roast.roaster} · ${qty(b.roast.kgIn)}→${qty(b.roast.kgOut)} kg (hao hụt ${b.roast.lossPct}%)`}
          {last && ` · QC ${last.code} ${dateVN(last.date)} (${last.inspector})`}
          {last && Object.keys(last.metrics).length > 0 && ` · ${Object.entries(last.metrics).map(([k, v]) => `${metricLabel(k)}: ${v === true ? "✓" : v === false ? "✗" : v}`).join(", ")}`}
        </div>
      </div>
      {node.parents.length > 0 && <ul>{node.parents.map((p) => <TraceTree key={p.lot.id} node={p} depth={depth + 1} />)}</ul>}
    </li>
  );
}

function metricLabel(key: string): string {
  for (const fields of Object.values(QC_FIELDS)) {
    const f = fields.find((x) => x.key === key);
    if (f) return f.label;
  }
  return key;
}
