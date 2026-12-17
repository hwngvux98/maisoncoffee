"use client";

import { useState } from "react";
import { Check, Download, Plus, Trash2, Undo2 } from "lucide-react";
import { useData, useErp, useRole } from "@/lib/erp/store";
import { ACCOUNT_NAME, CHART_OF_ACCOUNTS, DOCUMENT_ACCOUNTS, NON_CASH_THRESHOLD } from "@/lib/erp/accounts";
import { cashWarnings, farmerRegister, vatSummary } from "@/lib/erp/accounting";
import { dateVN, money, qty, todayISO } from "@/lib/erp/format";
import { downloadCsv } from "@/lib/erp/csv";
import type { JournalVoucher, JournalVoucherLine } from "@/lib/erp/types";
import { Badge, Button, Card, Empty, Field, Modal, NumberInput, ShowMore, Stat, TableWrap, act, cx, inputClass, td, tdR, th, thR, useLimit } from "../ui";

const jvTotal = (j: JournalVoucher) => j.lines.reduce((s, l) => s + l.debit, 0);
const canPost = (role: string) => role === "admin" || role === "accountant";

/* ------------------------------------------------------- phiếu kế toán */

export function JournalVouchers({ from, to }: { from: string; to: string }) {
  const data = useData();
  const role = useRole();
  const me = useErp((s) => s.user?.name);
  const [open, setOpen] = useState(false);
  const [voiding, setVoiding] = useState<JournalVoucher | null>(null);
  const { limit, more } = useLimit(40);
  const all = data.journalVouchers ?? [];
  const drafts = all.filter((j) => j.status === "draft");
  const list = all.filter((j) => j.status === "draft" || (j.date >= from && j.date <= to)).slice().reverse();
  const code = (id?: string) => all.find((x) => x.id === id)?.code ?? "";

  return (
    <>
      <Card
        title={`Phiếu kế toán khác${drafts.length ? ` · ${drafts.length} phiếu chờ duyệt` : ""}`}
        actions={canPost(role) && <Button size="sm" variant="primary" onClick={() => setOpen(true)}><Plus size={14} /> Lập phiếu</Button>}
      >
        <p className="border-b border-line px-4 py-2.5 text-xs text-ink-500">
          Dùng cho bút toán không có chứng từ nghiệp vụ: trích lương, BHXH, khấu hao, phân bổ chi phí trả trước, thuế TNDN, điều chỉnh. Phiếu chỉ vào sổ khi một người
          khác người lập duyệt. Phiếu đã duyệt không sửa, không xóa: muốn bỏ thì hủy bằng phiếu đảo. Hiện phiếu nháp và phiếu trong kỳ đã chọn.
        </p>
        {list.length ? (
          <>
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Số phiếu</th>
                  <th className={th}>Ngày</th>
                  <th className={th}>Diễn giải · Định khoản</th>
                  <th className={thR}>Số tiền</th>
                  <th className={th}>Lập / duyệt</th>
                  <th className={th}></th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, limit).map((j) => (
                  <tr key={j.id}>
                    <td className={`${td} font-medium`}>{j.code}</td>
                    <td className={td}>{dateVN(j.date)}</td>
                    <td className={td}>
                      <div>{j.description}</div>
                      <div className="font-mono text-xs text-ink-500">
                        {j.lines.map((l) => (l.debit ? `Nợ ${l.account}` : `Có ${l.account}`)).join(" · ")}
                      </div>
                    </td>
                    <td className={tdR}>{money(jvTotal(j))}</td>
                    <td className={`${td} text-xs`}>
                      <div>{j.preparedBy}</div>
                      <div className="text-ink-500">{j.approvedBy ? `Duyệt: ${j.approvedBy}` : "Chưa duyệt"}</div>
                    </td>
                    <td className={`${td} whitespace-nowrap text-right`}>
                      <div className="flex items-center justify-end gap-1">
                        {j.reversalOf && <Badge tone="neutral">Đảo {code(j.reversalOf)}</Badge>}
                        {j.voidedBy && <span title={j.voidReason}><Badge tone="bad">Đã hủy · {code(j.voidedBy)}</Badge></span>}
                        {j.status === "draft" && <Badge tone="warn">Chờ duyệt</Badge>}
                        {j.status === "draft" && canPost(role) && j.preparedBy !== me && (
                          <Button size="sm" variant="primary" onClick={() => act({ type: "approveJournal", id: j.id }, `Đã duyệt ${j.code}.`)}>
                            <Check size={14} /> Duyệt
                          </Button>
                        )}
                        {j.status === "draft" && canPost(role) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Xóa phiếu nháp ${j.code}`}
                            onClick={() => confirm(`Xóa phiếu nháp ${j.code}?`) && act({ type: "deleteJournal", id: j.id }, `Đã xóa ${j.code}.`)}
                          >
                            <Trash2 size={15} />
                          </Button>
                        )}
                        {j.status === "approved" && !j.reversalOf && !j.voidedBy && canPost(role) && (
                          <Button size="sm" variant="ghost" aria-label={`Hủy phiếu ${j.code}`} title="Hủy phiếu (lập phiếu đảo)" onClick={() => setVoiding(j)}>
                            <Undo2 size={15} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
          </>
        ) : (
          <Empty>Chưa có phiếu kế toán trong kỳ.</Empty>
        )}
      </Card>
      {open && <JournalModal onClose={() => setOpen(false)} />}
      {voiding && <VoidJournalModal j={voiding} onClose={() => setVoiding(null)} />}
    </>
  );
}

const POSTABLE = CHART_OF_ACCOUNTS.filter((a) => !DOCUMENT_ACCOUNTS[a.code]);
const blankLine = (): JournalVoucherLine => ({ account: "", debit: 0, credit: 0, note: "" });

function JournalModal({ onClose }: { onClose: () => void }) {
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<JournalVoucherLine[]>([blankLine(), blankLine()]);
  const setLine = (i: number, p: Partial<JournalVoucherLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const debit = lines.reduce((s, l) => s + (l.debit || 0), 0);
  const credit = lines.reduce((s, l) => s + (l.credit || 0), 0);
  const save = async () => {
    if (await act({ type: "createJournal", input: { date, description, lines } }, "Đã lập phiếu, chờ người khác duyệt.")) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title="Lập phiếu kế toán"
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save} disabled={!debit || debit !== credit}>Lưu (chờ duyệt)</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Ngày chứng từ">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Diễn giải *" className="sm:col-span-3">
          {(id) => <input id={id} className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="VD: Trích BHXH tháng 12/2026" maxLength={200} />}
        </Field>
      </div>
      <div className="mb-2 mt-5 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Định khoản</h3>
        <Button size="sm" onClick={() => setLines([...lines, blankLine()])}><Plus size={14} /> Thêm dòng</Button>
      </div>
      <div className="space-y-2">
        <div className="hidden grid-cols-12 gap-2 text-xs font-medium text-ink-500 sm:grid">
          <span className="col-span-4">Tài khoản</span><span className="col-span-2">Nợ</span><span className="col-span-2">Có</span><span className="col-span-3">Ghi chú</span>
        </div>
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-12 gap-2">
            <select aria-label="Tài khoản" className={`${inputClass} col-span-12 sm:col-span-4`} value={l.account} onChange={(e) => setLine(i, { account: e.target.value })}>
              <option value="">Chọn tài khoản…</option>
              {POSTABLE.map((a) => <option key={a.code} value={a.code}>{a.code} – {a.name}</option>)}
            </select>
            <div className="col-span-5 sm:col-span-2"><NumberInput value={l.debit} min={0} step={1000} onChange={(n) => setLine(i, { debit: n, ...(n ? { credit: 0 } : {}) })} placeholder="Nợ" /></div>
            <div className="col-span-5 sm:col-span-2"><NumberInput value={l.credit} min={0} step={1000} onChange={(n) => setLine(i, { credit: n, ...(n ? { debit: 0 } : {}) })} placeholder="Có" /></div>
            <input aria-label="Ghi chú dòng" className={`${inputClass} col-span-10 sm:col-span-3`} value={l.note ?? ""} onChange={(e) => setLine(i, { note: e.target.value })} />
            <Button className="col-span-2 sm:col-span-1" variant="ghost" aria-label="Xóa dòng" onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={16} /></Button>
          </div>
        ))}
      </div>
      <p className={cx("mt-4 text-right text-sm font-medium", debit === credit && debit ? "text-green-700" : "text-flag-red")}>
        Tổng Nợ {money(debit)} · Tổng Có {money(credit)} {debit === credit && debit ? "✓" : `· lệch ${money(Math.abs(debit - credit))}`}
      </p>
      <p className="mt-2 text-xs text-ink-500">
        Tiền mặt, ngân hàng, công nợ khách/nhà cung cấp và hàng tồn kho không ghi bằng phiếu kế toán: các tài khoản đó đi qua phiếu thu/chi, đơn hàng, phiếu mua và phiếu kho để sổ chi tiết luôn khớp.
      </p>
    </Modal>
  );
}

function VoidJournalModal({ j, onClose }: { j: JournalVoucher; onClose: () => void }) {
  const data = useData();
  const [date, setDate] = useState(() => (todayISO() < j.date ? j.date : todayISO()));
  const [reason, setReason] = useState("");
  const save = async () => {
    if (await act({ type: "voidJournal", id: j.id, date, reason }, `Đã hủy phiếu ${j.code}.`)) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Hủy phiếu ${j.code}`}
      footer={<><Button onClick={onClose}>Đóng</Button><Button variant="danger" onClick={save} disabled={!reason.trim()}>Hủy phiếu</Button></>}
    >
      <div className="grid gap-3 text-sm">
        <p className="text-ink-700">Phiếu không bị xóa: hệ thống lập <strong>phiếu đảo</strong> (đổi Nợ thành Có) vào ngày hủy, để sổ cái trở về như trước.</p>
        <Field label="Ngày hủy" hint={data.lockedThrough ? `Sổ đã khóa đến hết ${dateVN(data.lockedThrough)}: chọn ngày sau đó.` : undefined}>
          {(id) => <input id={id} type="date" className={inputClass} value={date} min={j.date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
        <Field label="Lý do hủy *">{(id) => <input id={id} className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />}</Field>
      </div>
    </Modal>
  );
}

/* ----------------------------------------------------------- thuế GTGT */

export function VatReport({ from, to }: { from: string; to: string }) {
  const data = useData();
  const v = vatSummary(data, from, to);
  return (
    <>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Thuế GTGT đầu ra (3331)" value={money(v.outputVat)} />
        <Stat label="Thuế GTGT đầu vào được khấu trừ (133)" value={money(v.inputVat)} />
        <Stat label={v.payable >= 0 ? "Phải nộp trong kỳ" : "Còn được khấu trừ chuyển kỳ sau"} value={money(Math.abs(v.payable))} tone={v.payable > 0 ? "warn" : "good"} />
      </div>
      <Card
        title="Bảng kê hóa đơn mua vào có thuế GTGT"
        actions={
          <Button size="sm" onClick={() => downloadCsv(`bang-ke-mua-vao_${from}_${to}.csv`, ["Ngày nhập", "Phiếu", "Ký hiệu HĐ", "Số HĐ", "Ngày HĐ", "Người bán", "MST", "Giá trị chưa thuế", "Thuế suất %", "Thuế GTGT"],
            v.input.map((r) => [r.date, r.ref, r.invoiceSymbol, r.invoiceNo, r.invoiceDate, r.supplier, r.taxCode, r.subtotal, r.rate, r.vat]))}>
            <Download size={14} /> CSV
          </Button>
        }
      >
        {v.input.length ? (
          <TableWrap>
            <thead><tr><th className={th}>Hóa đơn</th><th className={th}>Người bán</th><th className={thR}>Chưa thuế</th><th className={thR}>TS</th><th className={thR}>Thuế</th></tr></thead>
            <tbody>
              {v.input.map((r) => (
                <tr key={r.ref}>
                  <td className={td}>{r.invoiceSymbol} {r.invoiceNo}<div className="text-xs text-ink-500">{dateVN(r.invoiceDate)} · {r.ref}</div></td>
                  <td className={td}>{r.supplier}<div className={cx("text-xs", r.taxCode ? "text-ink-500" : "text-flag-red")}>{r.taxCode ? `MST ${r.taxCode}` : "Thiếu MST người bán"}</div></td>
                  <td className={tdR}>{money(r.subtotal)}</td>
                  <td className={tdR}>{r.rate}%</td>
                  <td className={tdR}>{money(r.vat)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        ) : (
          <Empty>Không có hóa đơn mua vào có thuế trong kỳ.</Empty>
        )}
      </Card>
      <div className="h-4" />
      <Card
        title="Bảng kê bán ra có thuế GTGT"
        actions={
          <Button size="sm" onClick={() => downloadCsv(`bang-ke-ban-ra_${from}_${to}.csv`, ["Ngày", "Đơn", "Người mua", "MST", "Doanh thu chưa thuế", "Thuế GTGT"],
            v.output.map((r) => [r.date, r.ref, r.party, r.taxCode, r.revenue, r.vat]))}>
            <Download size={14} /> CSV
          </Button>
        }
      >
        {v.output.length ? (
          <TableWrap>
            <thead><tr><th className={th}>Ngày</th><th className={th}>Đơn</th><th className={th}>Người mua</th><th className={thR}>Doanh thu</th><th className={thR}>Thuế</th></tr></thead>
            <tbody>
              {v.output.map((r) => (
                <tr key={`${r.ref}-${r.date}`}>
                  <td className={td}>{dateVN(r.date)}</td>
                  <td className={td}>{r.ref}</td>
                  <td className={td}>{r.party}{r.taxCode && <div className="text-xs text-ink-500">MST {r.taxCode}</div>}</td>
                  <td className={tdR}>{money(r.revenue)}</td>
                  <td className={tdR}>{money(r.vat)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        ) : (
          <Empty>Không có đơn bán có thuế GTGT trong kỳ.</Empty>
        )}
        <p className="border-t border-line px-4 py-2.5 text-xs text-ink-500">
          Dùng để đối chiếu khi lập tờ khai 01/GTGT trên eTax/HTKK. Hóa đơn điện tử đầu ra vẫn phát hành qua nhà cung cấp hóa đơn; số liệu ở đây lấy từ đơn hàng trong ERP.
        </p>
      </Card>
    </>
  );
}

/* --------------------------------------------- bảng kê thu mua 01/TNDN */

export function RegisterReport({ from, to }: { from: string; to: string }) {
  const data = useData();
  const reg = farmerRegister(data, from, to);
  const warnings = cashWarnings(data, from, to).filter((w) => w.farmer);
  return (
    <>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Tổng giá trị thu mua" value={money(reg.total)} />
        <Stat label="Đã trả bằng chuyển khoản" value={money(reg.paidBank)} tone="good" />
        <Stat label="Đã trả bằng tiền mặt" value={money(reg.paidCash)} tone={reg.paidCash ? "warn" : undefined} />
      </div>
      {(reg.issues.length > 0 || warnings.length > 0) && (
        <Card className="mb-4" title="Cần xử lý trước khi ký bảng kê">
          <ul className="list-disc space-y-1 px-8 py-3 text-sm text-ink-700">
            {reg.issues.map((m) => <li key={m}>{m}</li>)}
            {warnings.map((w) => (
              <li key={`${w.date}-${w.party}`}>
                {dateVN(w.date)}: trả tiền mặt {money(w.amount)} cho {w.party} ({w.codes.join(", ")}). Từ {money(NON_CASH_THRESHOLD)}/hộ/ngày phải chuyển khoản, nếu không khoản mua bị loại khỏi chi phí được trừ.
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card
        title={`Bảng kê thu mua hàng hóa mua vào không có hóa đơn (mẫu 01/TNDN) · ${dateVN(from)} – ${dateVN(to)}`}
        actions={
          <Button
            size="sm"
            onClick={() =>
              downloadCsv(`bang-ke-01-TNDN_${from}_${to}.csv`, ["STT", "Ngày mua", "Người bán", "Địa chỉ", "Số CCCD", "Tên hàng", "Số lượng", "ĐVT", "Đơn giá", "Thành tiền", "Phiếu"],
                reg.rows.map((r, i) => [i + 1, r.date, r.supplierName, r.address, r.idNumber, r.itemName, r.qty, r.unit, r.unitCost, r.amount, r.purchaseCode]))
            }
          >
            <Download size={14} /> CSV
          </Button>
        }
      >
        <p className="border-b border-line px-4 py-2.5 text-xs text-ink-500">
          {data.company.name || "Doanh nghiệp"}{data.company.taxCode ? ` · MST ${data.company.taxCode}` : ""}. Gồm các phiếu mua đã nhập kho của nhà cung cấp loại
          “nông hộ”. Mẫu theo Thông tư 78/2014/TT-BTC; kế toán trưởng xác nhận mẫu đang hiệu lực trước khi in. Người đại diện theo pháp luật (hoặc người được ủy quyền) ký và chịu trách nhiệm.
        </p>
        {reg.rows.length ? (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Ngày</th><th className={th}>Người bán</th><th className={th}>CCCD</th><th className={th}>Hàng</th>
                <th className={thR}>SL</th><th className={thR}>Đơn giá</th><th className={thR}>Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {reg.rows.map((r, i) => (
                <tr key={`${r.purchaseId}-${i}`}>
                  <td className={td}>{dateVN(r.date)}<div className="text-xs text-ink-500">{r.purchaseCode}</div></td>
                  <td className={td}>{r.supplierName}<div className="text-xs text-ink-500">{r.address}</div></td>
                  <td className={cx(td, !r.idNumber && "text-flag-red")}>{r.idNumber || "Thiếu"}</td>
                  <td className={td}>{r.itemName}</td>
                  <td className={tdR}>{qty(r.qty)} {r.unit}</td>
                  <td className={tdR}>{money(r.unitCost)}</td>
                  <td className={tdR}>{money(r.amount)}</td>
                </tr>
              ))}
              <tr className="bg-cream-050 font-semibold"><td className={td} colSpan={6}>Tổng cộng</td><td className={tdR}>{money(reg.total)}</td></tr>
            </tbody>
          </TableWrap>
        ) : (
          <Empty>Không có phiếu mua của nông hộ trong kỳ.</Empty>
        )}
      </Card>
    </>
  );
}

/* --------------------------------------------------------------- kiểm tra */

export function ChecksReport({ from, to }: { from: string; to: string }) {
  const data = useData();
  const warnings = cashWarnings(data, from, to);
  const drafts = (data.journalVouchers ?? []).filter((j) => j.status === "draft");
  return (
    <Card title="Kiểm tra trước khi khóa sổ">
      <ul className="divide-y divide-line text-sm">
        <li className="px-4 py-3">
          <strong>{drafts.length ? `${drafts.length} phiếu kế toán chờ duyệt` : "✓ Không có phiếu kế toán chờ duyệt"}</strong>
          {drafts.length > 0 && <span className="text-ink-500"> · {drafts.map((d) => d.code).join(", ")}</span>}
        </li>
        <li className="px-4 py-3">
          <strong>{warnings.length ? `${warnings.length} khoản chi tiền mặt từ ${money(NON_CASH_THRESHOLD)}` : `✓ Không có khoản chi tiền mặt từ ${money(NON_CASH_THRESHOLD)}`}</strong>
          <p className="text-ink-500">Theo Nghị định 320/2025/NĐ-CP, khoản mua hoặc chi từ 5 triệu đồng (cộng các lần cùng ngày cho cùng người) chỉ được tính chi phí được trừ khi có chứng từ thanh toán không dùng tiền mặt.</p>
          {warnings.length > 0 && (
            <TableWrap>
              <thead><tr><th className={th}>Ngày</th><th className={th}>Người nhận</th><th className={th}>Phiếu chi</th><th className={thR}>Tiền mặt</th></tr></thead>
              <tbody>
                {warnings.map((w) => (
                  <tr key={`${w.date}-${w.party}`}>
                    <td className={td}>{dateVN(w.date)}</td>
                    <td className={td}>{w.party}{w.farmer && <span className="ml-1"><Badge tone="neutral">Nông hộ</Badge></span>}</td>
                    <td className={td}>{w.codes.join(", ")}</td>
                    <td className={tdR}>{money(w.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </li>
        <li className="px-4 py-3 text-ink-500">
          Còn làm tay: kiểm quỹ, kiểm kê kho, đối chiếu sao kê ngân hàng và công nợ (theo checklist đóng sổ tháng), rồi khóa sổ ở Cài đặt.
        </li>
      </ul>
      <p className="border-t border-line px-4 py-2.5 text-xs text-ink-500">Tài khoản trong sổ: {Object.keys(ACCOUNT_NAME).length} tài khoản theo TT133.</p>
    </Card>
  );
}
