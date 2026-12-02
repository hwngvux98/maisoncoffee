"use client";

import { useState } from "react";
import { moneyShort } from "@/lib/erp/format";

export interface Bar {
  key: string;
  label: string;
  value: number;
  detail?: string;
}

/** Single-series column chart with a per-bar hover tooltip. */
export function ColumnChart({ bars, height = 220, ariaLabel }: { bars: Bar[]; height?: number; ariaLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...bars.map((b) => b.value), 1);
  const nice = niceMax(max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * nice);
  return (
    <div className="relative" style={{ height }} role="img" aria-label={ariaLabel}>
      <div className="absolute inset-0 bottom-6 left-12">
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / nice) * 100}%` }}>
            <span className="absolute -left-12 -top-2 w-10 text-right text-[11px] tabular-nums text-ink-500">{moneyShort(t)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end gap-[2px] px-1">
          {bars.map((b, i) => (
            <div
              key={b.key}
              className="relative flex h-full flex-1 items-end justify-center"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              tabIndex={0}
              aria-label={`${b.label}: ${moneyShort(b.value)}`}
            >
              <div
                className="w-full max-w-12 rounded-t transition-colors"
                style={{
                  height: `${(b.value / nice) * 100}%`,
                  background: hover === i ? "var(--green-800)" : "var(--green-600)",
                  minHeight: b.value > 0 ? 2 : 0,
                }}
              />
              {hover === i && (
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md bg-ink-900 px-2.5 py-1.5 text-xs text-white shadow-lg">
                  <div className="font-semibold">{b.label}</div>
                  <div className="tabular-nums">{b.detail ?? moneyShort(b.value)}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 left-12 flex gap-[2px] px-1">
        {bars.map((b) => (
          <span key={b.key} className="flex-1 truncate text-center text-[11px] text-ink-500">
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Horizontal bars with labels and values on the row (for rankings). */
export function BarList({ rows, format = moneyShort }: { rows: { key: string; label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="truncate text-ink-700">{r.label}</span>
            <span className="tabular-nums font-medium">{format(r.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-black/5">
            <div className="h-2 rounded-full bg-green-600" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function niceMax(v: number): number {
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return n * exp;
}
