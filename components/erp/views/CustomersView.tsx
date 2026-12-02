"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Pencil, Plus, Search } from "lucide-react";
import { useData } from "@/lib/erp/store";
import { dateVN, daysBetween, money, moneyShort, todayISO } from "@/lib/erp/format";
import { CHANNELS, CUSTOMER_TYPES, ORDER_STATUS } from "@/lib/erp/labels";
import { customerStats, orderRows } from "@/lib/erp/selectors";
import { downloadCsv } from "@/lib/erp/csv";
import type { CustomerType } from "@/lib/erp/types";
import { CustomerModal } from "../forms";
import { Badge, Button, Card, Empty, PageHeader, ShowMore, Stat, TableWrap, inputClass, td, tdR, th, thR, useLimit } from "../ui";
import { PAY_STATUS } from "./OrdersView";

export function CustomersView() {
  const data = useData();
  const stats = useMemo(() => customerStats(orderRows(data)), [data]);
  const [q, setQ] = useState("");
  const [type, setType] = useState<CustomerType | "">("");
  const [sort, setSort] = useState<"revenue" | "due" | "recent" | "name">("revenue");
  const [open, setOpen] = useState(false);
  const { limit, more } = useLimit();
  const today = todayISO();

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = data.customers
      .filter((c) => (!type || c.type === type) && (!needle || c.name.toLowerCase().includes(needle) || c.phone.includes(needle) || c.code.toLowerCase().includes(needle)))
      .map((c) => ({ c, s: stats.get(c.id) ?? { orders: 0, revenue: 0, due: 0 } }));
    rows.sort((a, b) =>
      sort === "name" ? a.c.name.localeCompare(b.c.name, "vi") : sort === "due" ? b.s.due - a.s.due : sort === "recent" ? (b.s.lastOrder ?? "").localeCompare(a.s.lastOrder ?? "") : b.s.revenue - a.s.revenue
    );
    return rows;
  }, [data.customers, stats, q, type, sort]);

  const active90 = data.customers.filter((c) => {
    const s = stats.get(c.id);
    return s?.lastOrder && daysBetween(s.lastOrder, today) <= 90;
  }).length;
  const totalDue = [...stats.values()].reduce((s, x) => s + x.due, 0);
  const b2b = data.customers.filter((c) => c.type !== "retail").length;

  return (
    <>
      <PageHeader
        title="Khách hàng"
        subtitle="Danh bạ khách lẻ, quán cà phê, đại lý và khách sỉ cùng lịch sử mua và công nợ."
        actions={
          <>
            <Button
              onClick={() =>
                downloadCsv(
                  "khach-hang.csv",
                  ["Mã", "Tên", "Phân loại", "SĐT", "Email", "Địa chỉ", "MST", "Số đơn", "Doanh số", "Công nợ", "Mua gần nhất"],
                  list.map(({ c, s }) => [c.code, c.name, CUSTOMER_TYPES[c.type], c.phone, c.email, c.address, c.taxCode, s.orders, s.revenue, s.due, s.lastOrder ?? ""])
                )
              }
            >
              <Download size={16} /> Xuất CSV
            </Button>
            <Button variant="primary" onClick={() => setOpen(true)}><Plus size={16} /> Thêm khách hàng</Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Tổng khách hàng" value={data.customers.length} />
        <Stat label="Mua trong 90 ngày" value={active90} />
        <Stat label="Khách B2B" value={b2b} sub="Quán, đại lý, khách sỉ" />
        <Stat label="Tổng công nợ phải thu" value={moneyShort(totalDue)} tone={totalDue ? "warn" : undefined} sub={totalDue ? "Xem chi tiết tại Tài chính" : undefined} />
      </div>
      <Card>
        <div className="grid gap-2 border-b border-line p-3 sm:grid-cols-4">
          <label className="relative sm:col-span-2">
            <span className="sr-only">Tìm kiếm</span>
            <Search size={16} className="absolute left-3 top-3 text-ink-500" />
            <input className={`${inputClass} pl-9`} placeholder="Tên, SĐT, mã KH…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <select aria-label="Phân loại" className={inputClass} value={type} onChange={(e) => setType(e.target.value as CustomerType | "")}>
            <option value="">Mọi phân loại</option>
            {Object.entries(CUSTOMER_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select aria-label="Sắp xếp" className={inputClass} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="revenue">Doanh số cao nhất</option>
            <option value="due">Công nợ cao nhất</option>
            <option value="recent">Mua gần đây</option>
            <option value="name">Tên A→Z</option>
          </select>
        </div>
        {list.length ? (
          <>
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Khách hàng</th>
                  <th className={th}>Phân loại</th>
                  <th className={th}>Liên hệ</th>
                  <th className={thR}>Số đơn</th>
                  <th className={thR}>Doanh số</th>
                  <th className={thR}>Công nợ</th>
                  <th className={th}>Mua gần nhất</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, limit).map(({ c, s }) => (
                  <tr key={c.id}>
                    <td className={td}>
                      <Link href={`/admin/customers/${c.id}`} className="font-medium text-green-700 hover:underline">{c.name}</Link>
                      <div className="text-xs text-ink-500">{c.code}</div>
                    </td>
                    <td className={td}><Badge tone={c.type === "retail" ? "neutral" : "accent"}>{CUSTOMER_TYPES[c.type]}</Badge></td>
                    <td className={td}>{c.phone || "—"}</td>
                    <td className={tdR}>{s.orders}</td>
                    <td className={tdR}>{money(s.revenue)}</td>
                    <td className={tdR}>{s.due > 0 ? <span className="text-amber-700">{money(s.due)}</span> : "—"}</td>
                    <td className={td}>{dateVN(s.lastOrder)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <ShowMore shown={Math.min(limit, list.length)} total={list.length} onMore={more} />
          </>
        ) : (
          <Empty>Không có khách hàng phù hợp.</Empty>
        )}
      </Card>
      <CustomerModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function CustomerDetailView({ id }: { id: string }) {
  const data = useData();
  const [edit, setEdit] = useState(false);
  const customer = data.customers.find((c) => c.id === id);
  const rows = orderRows(data).filter((r) => r.order.customerId === id).sort((a, b) => (a.order.date < b.order.date ? 1 : -1));
  if (!customer) return <Empty>Không tìm thấy khách hàng.</Empty>;
  const s = customerStats(rows).get(id) ?? { orders: 0, revenue: 0, due: 0 };
  const avg = s.orders ? s.revenue / s.orders : 0;

  return (
    <>
      <div className="mb-3">
        <Link href="/admin/customers" className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-900">
          <ArrowLeft size={16} /> Khách hàng
        </Link>
      </div>
      <PageHeader
        title={customer.name}
        subtitle={`${customer.code} · ${CUSTOMER_TYPES[customer.type]} · khách từ ${dateVN(customer.createdAt)}`}
        actions={
          <>
            <Button onClick={() => setEdit(true)}><Pencil size={16} /> Sửa</Button>
            <Link href="/admin/orders/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-green-700 px-4 text-sm font-medium text-cream-050 hover:bg-green-800">
              <Plus size={16} /> Tạo đơn
            </Link>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Số đơn" value={s.orders} />
        <Stat label="Tổng mua" value={moneyShort(s.revenue)} />
        <Stat label="Giá trị TB / đơn" value={moneyShort(avg)} />
        <Stat label="Công nợ" value={money(s.due)} tone={s.due ? "warn" : undefined} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Thông tin liên hệ">
          <dl className="grid grid-cols-[110px_1fr] gap-y-2 p-4 text-sm">
            <dt className="text-ink-500">Điện thoại</dt><dd>{customer.phone || "—"}</dd>
            <dt className="text-ink-500">Email</dt><dd className="break-all">{customer.email || "—"}</dd>
            <dt className="text-ink-500">Địa chỉ</dt><dd>{customer.address || "—"}</dd>
            <dt className="text-ink-500">Mã số thuế</dt><dd>{customer.taxCode || "—"}</dd>
            <dt className="text-ink-500">Ghi chú</dt><dd>{customer.note || "—"}</dd>
          </dl>
        </Card>
        <Card title={`Lịch sử đơn hàng (${rows.length})`} className="xl:col-span-2">
          {rows.length ? (
            <TableWrap>
              <thead>
                <tr>
                  <th className={th}>Mã đơn</th>
                  <th className={th}>Ngày</th>
                  <th className={th}>Kênh</th>
                  <th className={th}>Trạng thái</th>
                  <th className={th}>Thanh toán</th>
                  <th className={thR}>Tổng</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 100).map((r) => (
                  <tr key={r.order.id}>
                    <td className={td}><Link href={`/admin/orders/${r.order.id}`} className="font-medium text-green-700 hover:underline">{r.order.code}</Link></td>
                    <td className={td}>{dateVN(r.order.date)}</td>
                    <td className={td}>{CHANNELS[r.order.channel]}</td>
                    <td className={td}><Badge tone={ORDER_STATUS[r.order.status].tone}>{ORDER_STATUS[r.order.status].label}</Badge></td>
                    <td className={td}><Badge tone={PAY_STATUS[r.payStatus].tone}>{PAY_STATUS[r.payStatus].label}</Badge></td>
                    <td className={tdR}>{money(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          ) : (
            <Empty>Khách chưa có đơn hàng.</Empty>
          )}
        </Card>
      </div>
      <CustomerModal open={edit} onClose={() => setEdit(false)} customer={customer} />
    </>
  );
}
