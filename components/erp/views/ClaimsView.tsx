"use client";

import { useState } from "react";
import { Check, Download, HandCoins, Plus, Trash2, Undo2, X } from "lucide-react";
import { useData, useErp, useRole } from "@/lib/erp/store";
import { ACCOUNT_NAME, CLAIM_ACCOUNTS, NON_CASH_THRESHOLD, VAT_RATES } from "@/lib/erp/accounts";
import {
  claimTotals,
  personBalances,
  personKey,
  purchasePaid,
  purchaseTotal,
  type ClaimInput,
  type PersonBalance,
} from "@/lib/erp/ops";
import { dateVN, money, todayISO } from "@/lib/erp/format";
import { downloadCsv } from "@/lib/erp/csv";
import type { ExpenseClaim, ExpenseClaimLine, VoucherCategory } from "@/lib/erp/types";
import { Badge, Button, Card, Empty, Field, Modal, NumberInput, PageHeader, ShowMore, Stat, TableWrap, act, inputClass, td, tdR, th, thR, useLimit } from "../ui";

const canPost = (role: string) => role === "admin" || role === "accountant";

export function ClaimsView() {
  const data = useData();
  const role = useRole();
  const me = useErp((s) => s.user?.name) ?? "";
  const accountant = canPost(role);
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState<{ category: VoucherCategory; person?: PersonBalance } | null>(null);
  const [rejecting, setRejecting] = useState<ExpenseClaim | null>(null);
  const [voiding, setVoiding] = useState<ExpenseClaim | null>(null);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const { limit, more } = useLimit(40);

  const mine = (name: string) => personKey(name) === personKey(me);
  const all = (data.expenseClaims ?? []).filter((c) => accountant || mine(c.employee) || mine(c.preparedBy));
  const pending = all.filter((c) => c.status === "draft");
  const balances = personBalances(data).filter((b) => (accountant || mine(b.name)) && (b.advance || b.owed));
  const list = all
    .filter((c) => filter === "all" || c.status === "draft" || (claimOwedOpen(c, balances)))
    .slice()
    .sort((a, b) => (a.date === b.date ? b.code.localeCompare(a.code) : a.date < b.date ? 1 : -1));

  return (
    <>
      <PageHeader
        title="Đề nghị thanh toán & tạm ứng"
        subtitle="Ai tự bỏ tiền chi cho công ty thì lập đề nghị; kế toán duyệt, rồi hoàn tiền. Tạm ứng trước thì quyết toán bằng đề nghị và nộp lại tiền thừa."
        actions={
          <>
            {accountant && (
              <Button onClick={() => setPaying({ category: "advance_out" })}>
                <HandCoins size={15} /> Chi tạm ứng
              </Button>
            )}
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus size={15} /> Lập đề nghị
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Đề nghị chờ duyệt" value={pending.length} sub={pending.length ? money(pending.reduce((s, c) => s + claimTotals(c).total, 0)) : undefined} tone={pending.length ? "warn" : undefined} />
        <Stat label="Công ty còn nợ người đã chi (338)" value={money(balances.reduce((s, b) => s + Math.max(0, b.owed), 0))} />
        <Stat label="Tạm ứng chưa quyết toán (141)" value={money(balances.reduce((s, b) => s + Math.max(0, b.advance), 0))} />
      </div>

      <Card
        title="Công nợ theo người"
        actions={
          accountant && balances.length > 0 && (
            <Button size="sm" onClick={() => downloadCsv(`cong-no-ca-nhan_${todayISO()}.csv`, ["Người", "Tạm ứng còn giữ", "Công ty còn nợ", "Từ ngày"], balances.map((b) => [b.name, b.advance, b.owed, b.since ?? ""]))}>
              <Download size={14} /> CSV
            </Button>
          )
        }
      >
        {balances.length ? (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Người</th>
                <th className={thR}>Tạm ứng còn giữ (141)</th>
                <th className={thR}>Công ty còn nợ (338)</th>
                <th className={th}>Mở từ ngày</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {balances.map((b) => (
                <tr key={b.name}>
                  <td className={`${td} font-medium`}>{b.name}</td>
                  <td className={tdR}>{b.advance ? money(b.advance) : "—"}</td>
                  <td className={tdR}>{b.owed ? money(b.owed) : "—"}</td>
                  <td className={td}>{b.since ? dateVN(b.since) : "—"}</td>
                  <td className={`${td} whitespace-nowrap text-right`}>
                    {accountant && (
                      <div className="flex justify-end gap-1">
                        {b.owed > 0 && (
                          <Button size="sm" variant="primary" onClick={() => setPaying({ category: "reimbursement", person: b })}>
                            Hoàn tiền
                          </Button>
                        )}
                        {b.advance > 0 && (
                          <Button size="sm" onClick={() => setPaying({ category: "advance_return", person: b })}>
                            Thu lại tạm ứng
                          </Button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        ) : (
          <Empty>Không ai đang giữ tạm ứng hay chờ hoàn tiền.</Empty>
        )}
      </Card>

      <div className="mt-4" />
      <Card
        title="Đề nghị thanh toán"
        actions={
          <select className={`${inputClass} w-auto py-1 text-sm`} value={filter} onChange={(e) => setFilter(e.target.value as "open" | "all")} aria-label="Lọc đề nghị">
            <option value="open">Chờ duyệt / chưa hoàn tiền</option>
            <option value="all">Tất cả</option>
          </select>
        }
      >
        {list.length ? (
          <>
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Số</th>
                  <th className={th}>Ngày chi</th>
                  <th className={th}>Người chi</th>
                  <th className={th}>Nội dung · Định khoản</th>
                  <th className={thR}>Số tiền</th>
                  <th className={th}>Lập / duyệt</th>
                  <th className={th}></th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, limit).map((c) => (
                  <ClaimRow
                    key={c.id}
                    c={c}
                    me={me}
                    accountant={accountant}
                    onReject={() => setRejecting(c)}
                    onVoid={() => setVoiding(c)}
                  />
                ))}
              </tbody>
            </TableWrap>
            <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
          </>
        ) : (
          <Empty>{filter === "open" ? "Không có đề nghị nào đang mở." : "Chưa có đề nghị thanh toán."}</Empty>
        )}
      </Card>

      <p className="mt-4 text-xs text-ink-500">
        Hóa đơn phải ghi tên, MST công ty. Khoản từ {money(NON_CASH_THRESHOLD)} trở lên nên trả người bán bằng thẻ hoặc chuyển khoản (Nghị định 320/2025), và nên hoàn tiền cho
        người chi bằng chuyển khoản. Giữ bản gốc hóa đơn, biên lai kèm đề nghị đã ký để lưu chứng từ.
      </p>

      {creating && <ClaimModal me={me} accountant={accountant} onClose={() => setCreating(false)} />}
      {paying && <PersonVoucherModal category={paying.category} person={paying.person} onClose={() => setPaying(null)} />}
      {rejecting && <ReasonModal title={`Từ chối ${rejecting.code}`} label="Lý do từ chối *" confirm="Từ chối" onClose={() => setRejecting(null)} onSave={(reason) => act({ type: "rejectClaim", id: rejecting.id, reason }, `Đã từ chối ${rejecting.code}.`)} />}
      {voiding && (
        <ReasonModal
          title={`Hủy ${voiding.code}`}
          label="Lý do hủy *"
          confirm="Hủy đề nghị"
          withDate={voiding.date}
          note="Đề nghị không bị xóa: sổ cái ghi bút toán đảo vào ngày hủy."
          onClose={() => setVoiding(null)}
          onSave={(reason, date) => act({ type: "voidClaim", id: voiding.id, reason, date: date! }, `Đã hủy ${voiding.code}.`)}
        />
      )}
    </>
  );
}

/** Approved claim whose person is still owed money: still worth showing. */
function claimOwedOpen(c: ExpenseClaim, balances: PersonBalance[]): boolean {
  if (c.status !== "approved" || c.voidedAt) return false;
  const b = balances.find((x) => personKey(x.name) === personKey(c.employee));
  return Boolean(b && b.owed > 0);
}

function ClaimRow({ c, me, accountant, onReject, onVoid }: { c: ExpenseClaim; me: string; accountant: boolean; onReject: () => void; onVoid: () => void }) {
  const data = useData();
  const t = claimTotals(c);
  const purchase = c.purchaseId ? data.purchases.find((p) => p.id === c.purchaseId) : undefined;
  const own = personKey(c.preparedBy) === personKey(me);
  const entries = [
    ...c.lines.map((l) => `Nợ ${l.account}`),
    ...(t.vat ? ["Nợ 133"] : []),
    ...(t.purchase ? ["Nợ 331"] : []),
    ...(c.status === "approved" && c.toAdvance ? ["Có 141"] : []),
    ...(c.status !== "approved" || t.total - (c.toAdvance ?? 0) > 0 ? ["Có 338"] : []),
  ];
  return (
    <tr>
      <td className={`${td} font-medium`}>{c.code}</td>
      <td className={td}>{dateVN(c.date)}</td>
      <td className={td}>{c.employee}</td>
      <td className={td}>
        <div>{c.description}</div>
        <div className="text-xs text-ink-500">
          {purchase ? `Trả ${purchase.code} · ` : ""}
          {c.seller}
          {c.invoice ? ` · HĐ ${c.invoice.symbol ? `${c.invoice.symbol}-` : ""}${c.invoice.no}` : " · không hóa đơn"}
          {" · "}
          {c.paidBy === "cash" ? "trả tiền mặt" : "trả thẻ/chuyển khoản"}
        </div>
        <div className="font-mono text-xs text-ink-500">{entries.join(" · ")}</div>
        {c.rejectReason && <div className="text-xs text-flag-red">Từ chối: {c.rejectReason}</div>}
        {c.voidReason && <div className="text-xs text-flag-red">Hủy ngày {dateVN(c.voidedAt)}: {c.voidReason}</div>}
      </td>
      <td className={tdR}>
        {money(t.total)}
        {t.vat > 0 && <div className="text-xs text-ink-500">VAT {money(t.vat)}</div>}
        {c.paidBy === "cash" && t.total >= NON_CASH_THRESHOLD && <div className="text-xs text-flag-red">tiền mặt ≥ 5 triệu</div>}
      </td>
      <td className={`${td} text-xs`}>
        <div>{c.preparedBy}</div>
        <div className="text-ink-500">{c.approvedBy ? `${c.status === "rejected" ? "Từ chối" : "Duyệt"}: ${c.approvedBy}` : "Chưa duyệt"}</div>
      </td>
      <td className={`${td} whitespace-nowrap text-right`}>
        <div className="flex items-center justify-end gap-1">
          {c.status === "draft" && <Badge tone="warn">Chờ duyệt</Badge>}
          {c.status === "rejected" && <Badge tone="bad">Từ chối</Badge>}
          {c.voidedAt && <Badge tone="bad">Đã hủy</Badge>}
          {c.status === "approved" && !c.voidedAt && <Badge tone="good">Đã duyệt</Badge>}
          {c.status === "draft" && accountant && !own && (
            <>
              <Button size="sm" variant="primary" onClick={() => act({ type: "approveClaim", id: c.id }, `Đã duyệt ${c.code}.`)}>
                <Check size={14} /> Duyệt
              </Button>
              <Button size="sm" variant="ghost" aria-label={`Từ chối ${c.code}`} title="Từ chối" onClick={onReject}>
                <X size={15} />
              </Button>
            </>
          )}
          {c.status !== "approved" && own && (
            <Button size="sm" variant="ghost" aria-label={`Xóa ${c.code}`} onClick={() => confirm(`Xóa đề nghị ${c.code}?`) && act({ type: "deleteClaim", id: c.id }, `Đã xóa ${c.code}.`)}>
              <Trash2 size={15} />
            </Button>
          )}
          {c.status === "approved" && !c.voidedAt && accountant && (
            <Button size="sm" variant="ghost" aria-label={`Hủy ${c.code}`} title="Hủy đề nghị (bút toán đảo)" onClick={onVoid}>
              <Undo2 size={15} />
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}

/* ---------------------------------------------------------- lập đề nghị */

const blankLine = (): ExpenseClaimLine => ({ account: "6422", label: "", amount: 0, vatRate: 0 });

function ClaimModal({ me, accountant, onClose }: { me: string; accountant: boolean; onClose: () => void }) {
  const data = useData();
  const [date, setDate] = useState(todayISO());
  const [employee, setEmployee] = useState(me);
  const [description, setDescription] = useState("");
  const [seller, setSeller] = useState("");
  const [sellerTaxCode, setSellerTaxCode] = useState("");
  const [paidBy, setPaidBy] = useState<"cash" | "bank">("bank");
  const [mode, setMode] = useState<"expense" | "purchase">("expense");
  const [lines, setLines] = useState<ExpenseClaimLine[]>([blankLine()]);
  const [purchaseId, setPurchaseId] = useState("");
  const [purchaseAmount, setPurchaseAmount] = useState(0);
  const [invoice, setInvoice] = useState({ no: "", symbol: "", date: "" });
  const setLine = (i: number, p: Partial<ExpenseClaimLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));

  const open = data.purchases
    .filter((p) => p.status !== "cancelled")
    .map((p) => ({ p, due: purchaseTotal(p) - purchasePaid(data, p.id) }))
    .filter((x) => x.due > 0.5);
  const supplierName = (id: string) => data.suppliers.find((s) => s.id === id)?.name ?? "";
  const people = [...new Set([me, ...personBalances(data).map((b) => b.name)].filter(Boolean))];
  const t = claimTotals(mode === "purchase" ? { lines: [], purchaseAmount } : { lines });

  const pickPurchase = (id: string) => {
    setPurchaseId(id);
    const x = open.find((o) => o.p.id === id);
    if (x) {
      setPurchaseAmount(Math.round(x.due));
      if (!seller) setSeller(supplierName(x.p.supplierId));
      if (!description) setDescription(`Thanh toán ${x.p.code}`);
    }
  };

  const save = async () => {
    const input: ClaimInput = {
      date, employee, description, seller, sellerTaxCode, paidBy,
      lines: mode === "expense" ? lines : [],
      ...(mode === "purchase" ? { purchaseId, purchaseAmount } : {}),
      ...(invoice.no.trim() ? { invoice: { no: invoice.no, symbol: invoice.symbol, date: invoice.date || date } } : {}),
    };
    if (await act({ type: "createClaim", input }, "Đã gửi đề nghị, chờ kế toán duyệt.")) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title="Lập đề nghị thanh toán"
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save} disabled={!t.total}>Gửi đề nghị · {money(t.total)}</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Ngày chi">{(id) => <input id={id} type="date" className={inputClass} value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Người đã chi *" hint={accountant ? undefined : "Bạn chỉ lập đề nghị cho khoản mình đã chi."}>
          {(id) => (
            <>
              <input id={id} list="claim-people" className={inputClass} value={employee} disabled={!accountant} onChange={(e) => setEmployee(e.target.value)} />
              <datalist id="claim-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
            </>
          )}
        </Field>
        <Field label="Nội dung *" className="sm:col-span-2">
          {(id) => <input id={id} className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="VD: Mua túi zip, phí gửi mẫu DHL" maxLength={200} />}
        </Field>
        <Field label="Người bán / nơi mua *" className="sm:col-span-2">
          {(id) => <input id={id} className={inputClass} value={seller} onChange={(e) => setSeller(e.target.value)} maxLength={120} />}
        </Field>
        <Field label="MST người bán">{(id) => <input id={id} className={inputClass} value={sellerTaxCode} onChange={(e) => setSellerTaxCode(e.target.value)} maxLength={20} />}</Field>
        <Field label="Đã trả người bán bằng">
          {(id) => (
            <select id={id} className={inputClass} value={paidBy} onChange={(e) => setPaidBy(e.target.value as "cash" | "bank")}>
              <option value="bank">Thẻ / chuyển khoản cá nhân</option>
              <option value="cash">Tiền mặt cá nhân</option>
            </select>
          )}
        </Field>
      </div>

      <div className="mb-2 mt-5 flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-1.5"><input type="radio" checked={mode === "expense"} onChange={() => setMode("expense")} /> Chi phí (VPP, ship, mẫu, công tác…)</label>
        <label className="flex items-center gap-1.5"><input type="radio" checked={mode === "purchase"} onChange={() => setMode("purchase")} /> Trả tiền một phiếu nhập hàng</label>
      </div>

      {mode === "expense" ? (
        <div className="grid gap-2">
          {lines.map((l, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[180px_1fr_150px_90px_32px]">
              <select className={inputClass} value={l.account} onChange={(e) => setLine(i, { account: e.target.value })} aria-label="Tài khoản chi phí">
                {CLAIM_ACCOUNTS.map((a) => <option key={a} value={a}>{a} · {ACCOUNT_NAME[a]}</option>)}
              </select>
              <input className={inputClass} value={l.label} onChange={(e) => setLine(i, { label: e.target.value })} placeholder="Chi tiết (để trống = nội dung)" aria-label="Chi tiết" maxLength={120} />
              <NumberInput value={l.amount} min={0} onChange={(n) => setLine(i, { amount: n })} placeholder="Tiền chưa thuế" />
              <select className={inputClass} value={l.vatRate ?? 0} onChange={(e) => setLine(i, { vatRate: Number(e.target.value) })} aria-label="Thuế suất">
                {VAT_RATES.map((r) => <option key={r} value={r}>{r ? `VAT ${r}%` : "Không VAT"}</option>)}
              </select>
              <Button size="sm" variant="ghost" aria-label="Xóa dòng" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                <Trash2 size={15} />
              </Button>
            </div>
          ))}
          <div>
            <Button size="sm" onClick={() => setLines((ls) => [...ls, blankLine()])}><Plus size={14} /> Thêm dòng</Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Phiếu nhập còn nợ" className="sm:col-span-2">
            {(id) => (
              <select id={id} className={inputClass} value={purchaseId} onChange={(e) => pickPurchase(e.target.value)}>
                <option value="">— Chọn phiếu nhập —</option>
                {open.map(({ p, due }) => <option key={p.id} value={p.id}>{p.code} · {supplierName(p.supplierId)} · còn nợ {money(due)}</option>)}
              </select>
            )}
          </Field>
          <Field label="Số tiền đã trả">{(id) => <NumberInput id={id} value={purchaseAmount} min={0} onChange={setPurchaseAmount} />}</Field>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Field label="Số hóa đơn" hint={t.vat ? "Bắt buộc khi có VAT." : "Để trống nếu chỉ có biên lai."}>
          {(id) => <input id={id} className={inputClass} value={invoice.no} onChange={(e) => setInvoice({ ...invoice, no: e.target.value })} maxLength={20} />}
        </Field>
        <Field label="Ký hiệu">{(id) => <input id={id} className={inputClass} value={invoice.symbol} onChange={(e) => setInvoice({ ...invoice, symbol: e.target.value })} maxLength={20} placeholder="1C26TAA" />}</Field>
        <Field label="Ngày hóa đơn">{(id) => <input id={id} type="date" className={inputClass} value={invoice.date} onChange={(e) => setInvoice({ ...invoice, date: e.target.value })} />}</Field>
      </div>

      <div className="mt-4 flex flex-wrap justify-end gap-x-6 text-sm">
        {mode === "expense" && <span>Chưa thuế: <strong>{money(t.subtotal)}</strong></span>}
        {t.vat > 0 && <span>VAT: <strong>{money(t.vat)}</strong></span>}
        <span>Tổng đề nghị: <strong>{money(t.total)}</strong></span>
      </div>
      {paidBy === "cash" && t.total >= NON_CASH_THRESHOLD && (
        <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-flag-red">
          Trả người bán bằng tiền mặt từ {money(NON_CASH_THRESHOLD)} trở lên: khoản này không được tính vào chi phí được trừ thuế TNDN (Nghị định 320/2025), và thuế GTGT
          đầu vào cũng không được khấu trừ. Lần sau hãy trả bằng thẻ hoặc chuyển khoản.
        </p>
      )}
    </Modal>
  );
}

/* --------------------------------------------- phiếu chi/thu theo người */

const PERSON_TEXT: Partial<Record<VoucherCategory, { title: string; who: string; hint: string }>> = {
  advance_out: { title: "Chi tạm ứng", who: "Người nhận tạm ứng", hint: "Nợ 141 / Có 111, 112. Sau khi chi, người nhận lập đề nghị thanh toán để quyết toán." },
  advance_return: { title: "Thu lại tiền tạm ứng thừa", who: "Người nộp lại", hint: "Nợ 111, 112 / Có 141." },
  reimbursement: { title: "Chi hoàn tiền cho người đã chi", who: "Người được hoàn", hint: "Nợ 338 / Có 111, 112." },
};

function PersonVoucherModal({ category, person, onClose }: { category: VoucherCategory; person?: PersonBalance; onClose: () => void }) {
  const data = useData();
  const text = PERSON_TEXT[category]!;
  const due = category === "reimbursement" ? person?.owed : category === "advance_return" ? person?.advance : undefined;
  const bank = data.cashAccounts.find((a) => a.kind !== "cash") ?? data.cashAccounts[0];
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState(bank?.id ?? "");
  const [party, setParty] = useState(person?.name ?? "");
  const [amount, setAmount] = useState(due ?? 0);
  const [note, setNote] = useState("");
  const people = personBalances(data).map((b) => b.name);
  const isCash = data.cashAccounts.find((a) => a.id === accountId)?.kind === "cash";
  const save = async () => {
    const direction = category === "advance_return" ? "in" : "out";
    if (
      await act(
        { type: "createVoucher", input: { date, direction, accountId, amount, category, label: text.title, party, note } },
        `Đã lập phiếu ${direction === "in" ? "thu" : "chi"}.`
      )
    )
      onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={text.title}
      footer={<><Button onClick={onClose}>Hủy</Button><Button variant="primary" onClick={save} disabled={!(amount > 0) || !party.trim() || !accountId}>Lập phiếu · {money(amount || 0)}</Button></>}
    >
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <Field label={`${text.who} *`}>
          {(id) => (
            <>
              <input id={id} list="voucher-people" className={inputClass} value={party} disabled={Boolean(person)} onChange={(e) => setParty(e.target.value)} />
              <datalist id="voucher-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
            </>
          )}
        </Field>
        <Field label="Ngày">{(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Tài khoản tiền">
          {(id) => (
            <select id={id} className={inputClass} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {data.cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          )}
        </Field>
        <Field label="Số tiền" hint={due !== undefined ? `Còn ${money(due)}` : undefined}>{(id) => <NumberInput id={id} value={amount} min={0} onChange={setAmount} />}</Field>
        <Field label="Ghi chú" className="sm:col-span-2">{(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />}</Field>
      </div>
      <p className="mt-3 text-xs text-ink-500">{text.hint}</p>
      {isCash && amount >= NON_CASH_THRESHOLD && category !== "advance_return" && (
        <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Từ {money(NON_CASH_THRESHOLD)} trở lên nên chuyển khoản vào tài khoản của người nhận để có chứng từ ngân hàng.</p>
      )}
    </Modal>
  );
}

function ReasonModal({
  title, label, confirm, note, withDate, onClose, onSave,
}: {
  title: string;
  label: string;
  confirm: string;
  note?: string;
  withDate?: string;
  onClose: () => void;
  onSave: (reason: string, date?: string) => Promise<unknown>;
}) {
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(() => (withDate && todayISO() < withDate ? withDate : todayISO()));
  const save = async () => {
    if (await onSave(reason, withDate ? date : undefined)) onClose();
  };
  return (
    <Modal open onClose={onClose} title={title} footer={<><Button onClick={onClose}>Đóng</Button><Button variant="danger" onClick={save} disabled={!reason.trim()}>{confirm}</Button></>}>
      <div className="grid gap-3 text-sm">
        {note && <p className="text-ink-700">{note}</p>}
        {withDate && <Field label="Ngày hủy">{(id) => <input id={id} type="date" className={inputClass} value={date} min={withDate} onChange={(e) => setDate(e.target.value)} />}</Field>}
        <Field label={label}>{(id) => <input id={id} className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />}</Field>
      </div>
    </Modal>
  );
}
