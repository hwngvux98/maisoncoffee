"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useData } from "@/lib/erp/store";
import { ACCOUNT_NAME, CHART_OF_ACCOUNTS, buildJournal, closingEntries, isEmptyRow, profitAndLoss, trialBalance, type JournalEntry } from "@/lib/erp/ledger";
import { debitNormal } from "@/lib/erp/accounts";
import { financialPosition, incomeStatement, type StatementLine } from "@/lib/erp/accounting";
import { ChecksReport, JournalVouchers, RegisterReport, VatReport } from "./AccountingExtra";
import { addMonths, dateVN, endOfMonth, money, moneyShort, monthLabel, startOfMonth, todayISO } from "@/lib/erp/format";
import { downloadCsv } from "@/lib/erp/csv";
import { Button, Card, Empty, Field, PageHeader, ShowMore, Stat, TableWrap, Tabs, cx, inputClass, td, tdR, th, thR, useLimit } from "../ui";

type Tab = "pl" | "bs" | "tb" | "journal" | "ledger" | "jv" | "vat" | "register" | "checks";
type Preset = "month" | "prev" | "quarter" | "year" | "custom";

function presetRange(p: Preset, today: string): [string, string] {
  switch (p) {
    case "month": return [startOfMonth(today), endOfMonth(today)];
    case "prev": { const s = addMonths(today, -1); return [s, endOfMonth(s)]; }
    case "quarter": {
      const m = Number(today.slice(5, 7));
      const qs = `${today.slice(0, 4)}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, "0")}-01`;
      return [qs, endOfMonth(addMonths(qs, 2))];
    }
    case "year": return [`${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`];
    default: return [startOfMonth(today), endOfMonth(today)];
  }
}

export function AccountingView() {
  const data = useData();
  const today = todayISO();
  const journal = useMemo(() => buildJournal(data), [data]);
  const [tab, setTab] = useState<Tab>("pl");
  const [preset, setPreset] = useState<Preset>("month");
  const [custom, setCustom] = useState<[string, string]>(presetRange("month", today));
  const [from, to] = preset === "custom" ? custom : presetRange(preset, today);
  const pl = profitAndLoss(journal, from, to);
  const tb = trialBalance(journal, from, to);
  const tbRows = tb.filter((r) => !isEmptyRow(r));
  const pendingJv = (data.journalVouchers ?? []).filter((j) => j.status === "draft").length;
  const tbBalanced = Math.abs(tb.reduce((s, r) => s + r.closingDebit - r.closingCredit, 0)) < 1;

  return (
    <>
      <PageHeader
        title="Kế toán"
        subtitle="Bút toán kép tự sinh từ đơn hàng, phiếu mua, sản xuất, phiếu thu/chi và phiếu kế toán đã duyệt. Hệ thống tài khoản theo Thông tư 133/2016/TT-BTC."
      />
      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-3 p-3">
          <Field label="Kỳ báo cáo">
            {(id) => (
              <select id={id} className={`${inputClass} w-48`} value={preset} onChange={(e) => setPreset(e.target.value as Preset)}>
                <option value="month">Tháng này</option>
                <option value="prev">Tháng trước</option>
                <option value="quarter">Quý này</option>
                <option value="year">Năm nay</option>
                <option value="custom">Tùy chọn…</option>
              </select>
            )}
          </Field>
          {preset === "custom" && (
            <>
              <Field label="Từ ngày">{(id) => <input id={id} type="date" className={inputClass} value={custom[0]} onChange={(e) => setCustom([e.target.value, custom[1]])} />}</Field>
              <Field label="Đến ngày">{(id) => <input id={id} type="date" className={inputClass} value={custom[1]} onChange={(e) => setCustom([custom[0], e.target.value])} />}</Field>
            </>
          )}
          <p className="pb-2.5 text-sm text-ink-500">{dateVN(from)} → {dateVN(to)}</p>
          <p className={cx("ml-auto pb-2.5 text-sm", tbBalanced ? "text-green-700" : "text-flag-red")}>
            {tbBalanced ? "✓ Sổ cân đối (Nợ = Có)" : "⚠ Sổ không cân đối"}
          </p>
        </div>
      </Card>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Doanh thu thuần" value={moneyShort(pl.revenue)} />
        <Stat label="Lợi nhuận gộp" value={moneyShort(pl.grossProfit)} sub={pl.revenue ? `Biên ${((pl.grossProfit / pl.revenue) * 100).toFixed(1)}%` : undefined} />
        <Stat label="Chi phí hoạt động" value={moneyShort(pl.selling + pl.admin)} />
        <Stat label="Lợi nhuận trước thuế" value={moneyShort(pl.profitBeforeTax)} tone={pl.profitBeforeTax < 0 ? "bad" : "good"} sub={pl.revenue ? `Biên ${((pl.profitBeforeTax / pl.revenue) * 100).toFixed(1)}%` : undefined} />
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "pl", label: "Kết quả kinh doanh (B02)" },
          { id: "bs", label: "Tình hình tài chính (B01a)" },
          { id: "tb", label: "Cân đối tài khoản (F01)" },
          { id: "journal", label: "Nhật ký chung" },
          { id: "ledger", label: "Sổ cái" },
          { id: "jv", label: pendingJv ? `Phiếu kế toán (${pendingJv} chờ duyệt)` : "Phiếu kế toán" },
          { id: "vat", label: "Thuế GTGT" },
          { id: "register", label: "Bảng kê 01/TNDN" },
          { id: "checks", label: "Kiểm tra" },
        ]}
      />

      {tab === "pl" && <PLReport journal={journal} from={from} to={to} />}
      {tab === "bs" && <BSReport journal={journal} at={to} />}
      {tab === "tb" && (
        <Card
          title={`Bảng cân đối tài khoản (mẫu F01-DNN) ${dateVN(from)} – ${dateVN(to)}`}
          actions={
            <Button size="sm" onClick={() => downloadCsv(`can-doi-tai-khoan_${from}_${to}.csv`, ["TK", "Tên tài khoản", "Dư Nợ đầu kỳ", "Dư Có đầu kỳ", "PS Nợ", "PS Có", "Dư Nợ cuối kỳ", "Dư Có cuối kỳ"],
              tbRows.map((r) => [r.account.code, r.account.name, r.openingDebit, r.openingCredit, r.debit, r.credit, r.closingDebit, r.closingCredit]))}>
              <Download size={14} /> CSV
            </Button>
          }
        >
          <TableWrap>
            <thead>
              <tr>
                <th className={th} rowSpan={2}>TK</th>
                <th className={th} rowSpan={2}>Tên tài khoản</th>
                <th className={thR} colSpan={2}>Số dư đầu kỳ</th>
                <th className={thR} colSpan={2}>Phát sinh trong kỳ</th>
                <th className={thR} colSpan={2}>Số dư cuối kỳ</th>
              </tr>
              <tr>
                {["Nợ", "Có", "Nợ", "Có", "Nợ", "Có"].map((h, i) => <th key={i} className={thR}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {tbRows.map((r) => (
                <tr key={r.account.code}>
                  <td className={`${td} font-mono`}>{r.account.code}</td>
                  <td className={td}>{r.account.name}</td>
                  {[r.openingDebit, r.openingCredit, r.debit, r.credit, r.closingDebit, r.closingCredit].map((v, i) => (
                    <td key={i} className={`${tdR} ${v ? "" : "text-ink-300"}`}>{v ? money(v) : "—"}</td>
                  ))}
                </tr>
              ))}
              <tr className="bg-cream-050 font-semibold">
                <td className={td} colSpan={2}>Tổng cộng</td>
                {(["openingDebit", "openingCredit", "debit", "credit", "closingDebit", "closingCredit"] as const).map((k) => (
                  <td key={k} className={tdR}>{money(tb.reduce((s, r) => s + r[k], 0))}</td>
                ))}
              </tr>
            </tbody>
          </TableWrap>
        </Card>
      )}
      {tab === "journal" && <JournalList journal={journal} from={from} to={to} />}
      {tab === "ledger" && <AccountLedger journal={journal} from={from} to={to} />}
      {tab === "jv" && <JournalVouchers from={from} to={to} />}
      {tab === "vat" && <VatReport from={from} to={to} />}
      {tab === "register" && <RegisterReport from={from} to={to} />}
      {tab === "checks" && <ChecksReport from={from} to={to} />}
    </>
  );
}

function PLReport({ journal, from, to }: { journal: JournalEntry[]; from: string; to: string }) {
  const today = todayISO();
  const months = Array.from({ length: 6 }, (_, i) => addMonths(today, i - 5));
  const cols = [
    { key: "period", label: "Kỳ đã chọn", lines: incomeStatement(journal, from, to) },
    ...months.map((m) => ({ key: m, label: monthLabel(m), lines: incomeStatement(journal, m, endOfMonth(m)) })),
  ];
  const rows = cols[0].lines;
  const kc = closingEntries(journal, from, to);
  return (
    <>
      <Card
        title="Báo cáo kết quả hoạt động kinh doanh (mẫu B02-DNN)"
        actions={
          <Button size="sm" onClick={() => downloadCsv("ket-qua-kinh-doanh-B02-DNN.csv", ["Mã số", "Chỉ tiêu", ...cols.map((c) => c.label)], rows.map((r, i) => [r.code ?? "", r.label, ...cols.map((c) => Math.round(c.lines[i].amount))]))}>
            <Download size={14} /> CSV
          </Button>
        }
      >
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Mã</th>
              <th className={th}>Chỉ tiêu</th>
              {cols.map((c) => <th key={c.key} className={cx(thR, c.key === "period" && "bg-cream-050")}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={r.bold ? "bg-cream-050/50 font-semibold" : ""}>
                <td className={`${td} font-mono text-xs text-ink-500`}>{r.code}</td>
                <td className={cx(td, r.level === 1 && "pl-8 text-ink-500")}>{r.label}</td>
                {cols.map((c) => {
                  const v = c.lines[i].amount;
                  return <td key={c.key} className={cx(tdR, c.key === "period" && "bg-cream-050", r.bold && v < 0 && "text-flag-red", r.level === 1 && "text-ink-500")}>{moneyShort(v)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <p className="border-t border-line px-4 py-2.5 text-xs text-ink-500">Chi phí thuế TNDN (mã 51) lấy từ TK 821, ghi bằng phiếu kế toán khi kế toán tính thuế.</p>
      </Card>
      <div className="h-4" />
      <Card title={`Bút toán kết chuyển cuối kỳ ${dateVN(from)} – ${dateVN(to)}`}>
        {kc.length ? (
          <TableWrap>
            <thead><tr><th className={th}>Diễn giải</th><th className={th}>Nợ</th><th className={th}>Có</th><th className={thR}>Số tiền</th></tr></thead>
            <tbody>
              {kc.map((e) => (
                <tr key={e.id}>
                  <td className={td}>{e.description}</td>
                  <td className={`${td} font-mono`}>{e.lines.find((l) => l.debit)?.account}</td>
                  <td className={`${td} font-mono`}>{e.lines.find((l) => l.credit)?.account}</td>
                  <td className={tdR}>{money(e.lines[0].debit || e.lines[0].credit)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        ) : (
          <Empty>Không có doanh thu, chi phí trong kỳ.</Empty>
        )}
        <p className="border-t border-line px-4 py-2.5 text-xs text-ink-500">Hệ thống tính sẵn để đối chiếu; không ghi vào sổ, nên báo cáo theo tháng vẫn giữ chi tiết. Lợi nhuận chưa kết chuyển được cộng vào TK 421 trên báo cáo tình hình tài chính.</p>
      </Card>
    </>
  );
}

function StatementTable({ lines, totalLabel, total }: { lines: StatementLine[]; totalLabel: string; total: number }) {
  return (
    // Not TableWrap: its 640px minimum is wider than a half-width card.
    <table className="w-full border-collapse text-sm [&_tbody_tr]:border-t [&_tbody_tr]:border-line">
      <tbody>
        {lines.map((l, i) => (
          <tr key={i} className={l.bold ? "bg-cream-050 font-semibold" : ""}>
            <td className={cx(td, l.level === 1 && "pl-8")}>{l.label}</td>
            <td className={cx(tdR, l.amount < 0 && "text-flag-red", l.level === 1 && !l.amount && "text-ink-300")}>{l.amount ? money(l.amount) : "—"}</td>
          </tr>
        ))}
        <tr className="font-semibold"><td className={td}>{totalLabel}</td><td className={tdR}>{money(total)}</td></tr>
      </tbody>
    </table>
  );
}

function BSReport({ journal, at }: { journal: JournalEntry[]; at: string }) {
  const fp = financialPosition(journal, at);
  const ok = Math.abs(fp.totalAssets - fp.totalSources) < 1;
  const csv = () =>
    downloadCsv(`tinh-hinh-tai-chinh_${at}.csv`, ["Phần", "Chỉ tiêu", "Số tiền"], [
      ...fp.assets.map((l) => ["Tài sản", l.level ? `  ${l.label}` : l.label, Math.round(l.amount)]),
      ["Tài sản", "TỔNG CỘNG TÀI SẢN", Math.round(fp.totalAssets)],
      ...fp.sources.map((l) => ["Nguồn vốn", l.level ? `  ${l.label}` : l.label, Math.round(l.amount)]),
      ["Nguồn vốn", "TỔNG CỘNG NGUỒN VỐN", Math.round(fp.totalSources)],
    ]);
  return (
    <>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={`Tài sản tại ${dateVN(at)}`} actions={<Button size="sm" onClick={csv}><Download size={14} /> CSV</Button>}>
          <StatementTable lines={fp.assets} totalLabel="TỔNG CỘNG TÀI SẢN" total={fp.totalAssets} />
        </Card>
        <Card title={`Nguồn vốn tại ${dateVN(at)}`} actions={<span className={`text-sm ${ok ? "text-green-700" : "text-flag-red"}`}>{ok ? "✓ Tài sản = Nguồn vốn" : "⚠ Lệch"}</span>}>
          <StatementTable lines={fp.sources} totalLabel="TỔNG CỘNG NGUỒN VỐN" total={fp.totalSources} />
        </Card>
      </div>
      <p className="mt-2 text-xs text-ink-500">Báo cáo tình hình tài chính theo nhóm chỉ tiêu của mẫu B01a-DNN (TT133). Kế toán trưởng gán vào mã số trên mẫu khi lập báo cáo nộp cơ quan thuế.</p>
    </>
  );
}

function JournalList({ journal, from, to }: { journal: JournalEntry[]; from: string; to: string }) {
  const [account, setAccount] = useState("");
  const { limit, more } = useLimit(40);
  const list = journal.filter((e) => e.date >= from && e.date <= to && (!account || e.lines.some((l) => l.account === account))).reverse();
  return (
    <Card
      title={
        <select aria-label="Tài khoản" className={`${inputClass} h-9 w-auto font-normal`} value={account} onChange={(e) => setAccount(e.target.value)}>
          <option value="">Mọi tài khoản</option>
          {CHART_OF_ACCOUNTS.map((a) => <option key={a.code} value={a.code}>{a.code} – {a.name}</option>)}
        </select>
      }
      actions={
        <Button
          size="sm"
          onClick={() =>
            downloadCsv("nhat-ky-chung.csv", ["Ngày", "Chứng từ", "Diễn giải", "TK", "Tên TK", "Nợ", "Có"],
              list.flatMap((e) => e.lines.map((l) => [e.date, e.ref, e.description, l.account, ACCOUNT_NAME[l.account] ?? "", l.debit || "", l.credit || ""])))
          }
        >
          <Download size={14} /> CSV
        </Button>
      }
    >
      {list.length ? (
        <>
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Ngày</th>
                <th className={th}>Chứng từ</th>
                <th className={th}>Diễn giải</th>
                <th className={th}>TK</th>
                <th className={thR}>Nợ</th>
                <th className={thR}>Có</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, limit).flatMap((e) =>
                e.lines.map((l, i) => (
                  <tr key={`${e.id}-${i}`} className={i > 0 ? "border-t-0!" : ""}>
                    <td className={td}>{i === 0 ? dateVN(e.date) : ""}</td>
                    <td className={td}>{i === 0 ? e.ref : ""}</td>
                    <td className={`${td} text-ink-700`}>{i === 0 ? e.description : ""}</td>
                    <td className={`${td} font-mono ${l.credit ? "pl-8" : ""}`} title={ACCOUNT_NAME[l.account]}>{l.account}</td>
                    <td className={tdR}>{l.debit ? money(l.debit) : ""}</td>
                    <td className={tdR}>{l.credit ? money(l.credit) : ""}</td>
                  </tr>
                ))
              )}
            </tbody>
          </TableWrap>
          <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
        </>
      ) : (
        <Empty>Không có bút toán trong kỳ.</Empty>
      )}
    </Card>
  );
}

function AccountLedger({ journal, from, to }: { journal: JournalEntry[]; from: string; to: string }) {
  const [account, setAccount] = useState("111");
  const { limit, more } = useLimit(100);
  const acc = CHART_OF_ACCOUNTS.find((a) => a.code === account)!;
  const debitSide = debitNormal(acc);
  let opening = 0;
  const rows: { e: JournalEntry; debit: number; credit: number; bal: number }[] = [];
  for (const e of journal) {
    if (e.date > to) continue;
    for (const l of e.lines) {
      if (l.account !== account) continue;
      const delta = debitSide ? l.debit - l.credit : l.credit - l.debit;
      if (e.date < from) opening += delta;
      else rows.push({ e, debit: l.debit, credit: l.credit, bal: 0 });
    }
  }
  let running = opening;
  for (const r of rows) {
    running += debitSide ? r.debit - r.credit : r.credit - r.debit;
    r.bal = running;
  }
  const td2 = rows.reduce((s, r) => s + r.debit, 0);
  const tc2 = rows.reduce((s, r) => s + r.credit, 0);
  return (
    <Card
      title={
        <select aria-label="Tài khoản" className={`${inputClass} h-9 w-auto font-normal`} value={account} onChange={(e) => setAccount(e.target.value)}>
          {CHART_OF_ACCOUNTS.map((a) => <option key={a.code} value={a.code}>{a.code} – {a.name}</option>)}
        </select>
      }
      actions={<span className="text-sm text-ink-500">Đầu kỳ {money(opening)} · PS Nợ {moneyShort(td2)} · PS Có {moneyShort(tc2)} · Cuối kỳ <strong className="text-ink-900">{money(running)}</strong></span>}
    >
      {rows.length ? (
        <>
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Ngày</th>
                <th className={th}>Chứng từ</th>
                <th className={th}>Diễn giải</th>
                <th className={thR}>Nợ</th>
                <th className={thR}>Có</th>
                <th className={thR}>Số dư</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, limit).map((r, i) => (
                <tr key={`${r.e.id}-${i}`}>
                  <td className={td}>{dateVN(r.e.date)}</td>
                  <td className={td}>{r.e.ref}</td>
                  <td className={td}>{r.e.description}</td>
                  <td className={tdR}>{r.debit ? money(r.debit) : ""}</td>
                  <td className={tdR}>{r.credit ? money(r.credit) : ""}</td>
                  <td className={`${tdR} font-medium`}>{money(r.bal)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <ShowMore shown={Math.min(limit, rows.length)} total={rows.length} onMore={more} />
        </>
      ) : (
        <Empty>Không có phát sinh trong kỳ.</Empty>
      )}
    </Card>
  );
}
