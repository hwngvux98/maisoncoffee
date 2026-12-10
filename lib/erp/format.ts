import type { ISODate } from "./types";

const vnd = new Intl.NumberFormat("vi-VN");
const qtyFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });

export function money(n: number): string {
  return `${vnd.format(Math.round(n))}đ`;
}

/** Compact money for tiles/axes: 12,5 tr · 1,2 tỷ */
export function moneyShort(n: number): string {
  n = n + 0; // normalise -0
  const abs = Math.abs(n);
  const f = (v: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(v);
  if (abs >= 1e9) return `${f(n / 1e9)} tỷ`;
  if (abs >= 1e6) return `${f(n / 1e6)} tr`;
  if (abs >= 1e3) return `${f(n / 1e3)}k`;
  return vnd.format(n);
}

export function qty(n: number): string {
  return qtyFmt.format(n);
}

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function todayISO(): ISODate {
  return toISO(new Date());
}

export function parseISO(s: ISODate): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: ISODate, days: number): ISODate {
  const d = parseISO(s);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function startOfMonth(s: ISODate): ISODate {
  return `${s.slice(0, 7)}-01`;
}

export function endOfMonth(s: ISODate): ISODate {
  const d = parseISO(startOfMonth(s));
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return toISO(d);
}

export function addMonths(s: ISODate, months: number): ISODate {
  const d = parseISO(startOfMonth(s));
  d.setMonth(d.getMonth() + months);
  return toISO(d);
}

export function monthLabel(s: ISODate): string {
  return `T${Number(s.slice(5, 7))}/${s.slice(2, 4)}`;
}

export function dateVN(s: ISODate | undefined): string {
  if (!s) return "—";
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
}

/** Today's business date in Vietnam, whatever the server's time zone. */
export function vnToday(): ISODate {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}
