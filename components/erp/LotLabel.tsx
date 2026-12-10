"use client";

import QRCode from "qrcode";
import { dateVN } from "@/lib/erp/format";
import { QC_STATUS } from "@/lib/erp/labels";
import type { ErpData, Item, Lot } from "@/lib/erp/types";
import { toastError } from "./ui";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Roast date of a lot: its own date for a roast lot, else the newest roast lot it was made from. */
function roastDate(data: ErpData, lot: Lot): string | undefined {
  if (lot.source === "roast") return lot.date;
  const byId = new Map(data.lots.map((l) => [l.id, l]));
  let best: string | undefined;
  const walk = (l: Lot, depth: number) => {
    if (depth > 5) return;
    for (const pid of l.parents ?? []) {
      const p = byId.get(pid);
      if (!p) continue;
      if (p.source === "roast") best = !best || p.date > best ? p.date : best;
      else walk(p, depth + 1);
    }
  };
  walk(lot, 0);
  return best;
}

/**
 * Open a print-ready label (60 × 40 mm) for a lot. The QR code links to the
 * lot's trace page in the ERP, so staff can scan any bag to see where it came from.
 */
export async function printLotLabel(lot: Lot, item: Item, data: ErpData) {
  const url = `${window.location.origin}/admin/production?lot=${encodeURIComponent(lot.code)}`;
  const win = window.open("", "_blank", "width=480,height=420");
  if (!win) {
    toastError("Trình duyệt đã chặn cửa sổ in. Hãy cho phép cửa sổ bật lên (pop-up) cho trang này.");
    return;
  }
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
  const roasted = roastDate(data, lot);
  const rows = [
    roasted ? ["Ngày rang", dateVN(roasted)] : null,
    lot.source === "pack" ? ["Ngày đóng gói", dateVN(lot.date)] : lot.source !== "roast" ? ["Ngày nhập", dateVN(lot.date)] : null,
    lot.expiry ? ["Hạn dùng", dateVN(lot.expiry)] : null,
    ["QC", QC_STATUS[lot.qcStatus].label],
  ].filter(Boolean) as string[][];
  win.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Nhãn lô ${esc(lot.code)}</title>
<style>
  @page { size: 60mm 40mm; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #111; }
  .label { width: 60mm; height: 40mm; padding: 2.5mm; display: flex; gap: 2.5mm; }
  .qr { width: 22mm; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .qr svg { width: 22mm; height: 22mm; }
  .info { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; font-size: 7.5pt; line-height: 1.25; }
  .brand { font-weight: 700; letter-spacing: .04em; text-transform: uppercase; font-size: 7pt; }
  .name { font-weight: 600; font-size: 8pt; }
  .code { font-family: ui-monospace, Menlo, monospace; font-weight: 700; font-size: 9pt; }
  table { border-collapse: collapse; }
  td { padding: 0 2mm 0 0; vertical-align: top; }
  td:first-child { white-space: nowrap; }
  .actions { padding: 12px; font: 14px system-ui; }
  @media print { .actions { display: none; } }
</style></head><body>
<div class="label">
  <div class="qr">${svg}</div>
  <div class="info">
    <div class="brand">${esc(data.company.name || "Maison Coffee")}</div>
    <div class="name">${esc(item.name)}</div>
    <div class="code">${esc(lot.code)}</div>
    <table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table>
  </div>
</div>
<div class="actions"><button onclick="window.print()">In nhãn</button> · Khổ 60 × 40 mm (máy in nhãn nhiệt).</div>
</body></html>`);
  win.document.close();
  win.focus();
}
