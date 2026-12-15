"use client";

import { useState, type ReactNode } from "react";
import { formatCurrency, formatTick, niceTicks, percent } from "@/lib/format";
import { IconAlert, IconChart, IconCheckCircle, IconClock, IconTable } from "./icons";
import { Card, CardHeader, cx } from "./ui";

export const SERIES = Array.from({ length: 8 }, (_, i) => `var(--series-${i + 1})`);

export interface Series {
  name: string;
  color: string;
}

export interface Column {
  key: string;
  label: string;
  /** Long label for tooltips and the table view. */
  fullLabel?: string;
  values: number[]; // one per series, same order
}

/* Card wrapper with chart/table toggle ------------------------------ */

export function ChartCard({
  title,
  description,
  chart,
  table,
  legend,
  className,
}: {
  title: string;
  description?: string;
  chart: ReactNode;
  table: ReactNode;
  legend?: ReactNode;
  className?: string;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <Card className={className}>
      <CardHeader
        title={title}
        description={description}
        action={
          <button
            type="button"
            onClick={() => setView(view === "chart" ? "table" : "chart")}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-muted hover:bg-surface-2 hover:text-fg"
            aria-pressed={view === "table"}
          >
            {view === "chart" ? <IconTable size={15} /> : <IconChart size={15} />}
            {view === "chart" ? "Table" : "Chart"}
          </button>
        }
      />
      <div className="px-5 pt-3 pb-5">
        {view === "chart" ? (
          <>
            {legend}
            {chart}
          </>
        ) : (
          <div className="overflow-x-auto">{table}</div>
        )}
      </div>
    </Card>
  );
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Legend">
      {series.map((s) => (
        <li key={s.name} className="flex items-center gap-1.5 text-xs text-muted">
          <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} aria-hidden="true" />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/* Column chart (single or stacked) ---------------------------------- */

export function ColumnChart({
  columns,
  series,
  reference,
  height = 220,
  label,
}: {
  columns: Column[];
  series: Series[];
  reference?: { label: string; value: number };
  height?: number;
  label: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const totals = columns.map((c) => c.values.reduce((a, b) => a + b, 0));
  const { max, ticks } = niceTicks(Math.max(...totals, reference?.value ?? 0, 1));
  const pct = (v: number) => (v / max) * 100;
  const activeCol = active === null ? null : columns[active];

  return (
    <figure aria-label={label} className="m-0">
      <div className="flex">
        {/* Y axis */}
        <div className="relative w-12 shrink-0 text-right" style={{ height }} aria-hidden="true">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-2 translate-y-1/2 text-[11px] text-subtle tabular-nums"
              style={{ bottom: `${pct(t)}%` }}
            >
              {formatTick(t)}
            </span>
          ))}
        </div>

        <div className="relative flex-1" style={{ height }}>
          {/* Grid */}
          {ticks.map((t) => (
            <div
              key={t}
              aria-hidden="true"
              className={cx("absolute inset-x-0 h-px", t === 0 ? "bg-border-strong" : "bg-grid")}
              style={{ bottom: `${pct(t)}%` }}
            />
          ))}

          {/* Columns */}
          <div className="absolute inset-0 flex items-end">
            {columns.map((c, i) => {
              const total = totals[i];
              return (
                <button
                  key={c.key}
                  type="button"
                  className="group relative flex h-full flex-1 cursor-default items-end justify-center focus:outline-none"
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  aria-label={`${c.fullLabel ?? c.label}: ${formatCurrency(total)}`}
                >
                  <span
                    className={cx(
                      "absolute inset-x-1 inset-y-0 rounded-md transition-colors",
                      active === i && "bg-surface-2",
                      "group-focus-visible:ring-2 group-focus-visible:ring-ring",
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className="relative flex w-[45%] max-w-6 flex-col-reverse gap-0.5"
                    style={{ height: `${pct(total)}%` }}
                    aria-hidden="true"
                  >
                    {c.values.map((v, si) => {
                      if (v <= 0) return null;
                      const isTop = c.values.slice(si + 1).every((x) => x <= 0);
                      return (
                        <span
                          key={si}
                          className={cx("block w-full", isTop && "rounded-t-[4px]")}
                          style={{ flexGrow: v, flexBasis: 0, minHeight: 2, background: series[si].color }}
                        />
                      );
                    })}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Reference line */}
          {reference && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-muted"
              style={{ bottom: `${pct(reference.value)}%` }}
            >
              <span className="absolute right-0 bottom-1 rounded bg-surface/90 px-1 text-[11px] font-medium text-muted">
                {reference.label} {formatCurrency(reference.value, { compact: true, whole: true })}
              </span>
            </div>
          )}

          {/* Tooltip */}
          {activeCol && active !== null && (
            <div
              role="presentation"
              className="pointer-events-none absolute z-10 min-w-40 -translate-x-1/2 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-lg"
              style={{
                left: `${((active + 0.5) / columns.length) * 100}%`,
                bottom: `${Math.min(pct(totals[active]) + 4, 70)}%`,
              }}
            >
              <p className="mb-1 font-semibold text-fg">{activeCol.fullLabel ?? activeCol.label}</p>
              {series.length > 1 &&
                series.map((s, si) => (
                  <p key={s.name} className="flex items-center justify-between gap-4 text-muted">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-[2px]" style={{ background: s.color }} />
                      {s.name}
                    </span>
                    <span className="tabular-nums text-fg">{formatCurrency(activeCol.values[si])}</span>
                  </p>
                ))}
              <p className="mt-0.5 flex justify-between gap-4 font-medium text-fg">
                <span>Total</span>
                <span className="tabular-nums">{formatCurrency(totals[active])}</span>
              </p>
              {reference && (
                <p className="mt-0.5 text-muted">
                  {percent(totals[active] / reference.value)} of {reference.label.toLowerCase()}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* X axis */}
      <div className="ml-12 flex pt-2" aria-hidden="true">
        {columns.map((c) => (
          <span key={c.key} className="flex-1 truncate text-center text-[11px] text-subtle">
            {c.label}
          </span>
        ))}
      </div>
    </figure>
  );
}

export function ColumnTable({
  columns,
  series,
  firstHeader,
}: {
  columns: Column[];
  series: Series[];
  firstHeader: string;
}) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted">
          <th scope="col" className="py-2 pr-4 font-medium">
            {firstHeader}
          </th>
          {series.length > 1 &&
            series.map((s) => (
              <th key={s.name} scope="col" className="py-2 pr-4 text-right font-medium">
                {s.name}
              </th>
            ))}
          <th scope="col" className="py-2 text-right font-medium">
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {columns.map((c) => (
          <tr key={c.key} className="border-b border-border last:border-0">
            <th scope="row" className="py-2 pr-4 text-left font-normal text-fg">
              {c.fullLabel ?? c.label}
            </th>
            {series.length > 1 &&
              c.values.map((v, i) => (
                <td key={i} className="py-2 pr-4 text-right tabular-nums text-muted">
                  {formatCurrency(v)}
                </td>
              ))}
            <td className="py-2 text-right font-medium tabular-nums text-fg">
              {formatCurrency(c.values.reduce((a, b) => a + b, 0))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* Horizontal bars ----------------------------------------------------- */

export function BarList({
  rows,
  label,
}: {
  rows: { label: string; value: number; detail?: string }[];
  label: string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-muted">No spend in this period.</p>;
  return (
    <ul aria-label={label} className="space-y-3">
      {rows.map((r) => (
        <li
          key={r.label}
          className="group"
          title={`${r.label}: ${formatCurrency(r.value)} (${percent(total ? r.value / total : 0)} of total)`}
        >
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate text-fg">{r.label}</span>
            <span className="shrink-0 tabular-nums text-muted">
              <span className="font-medium text-fg">{formatCurrency(r.value, { whole: true })}</span>
              <span className="ml-1.5 text-xs">{percent(total ? r.value / total : 0)}</span>
            </span>
          </div>
          <div className="h-2 rounded-full bg-surface-2" aria-hidden="true">
            <div
              className="h-full rounded-r-[4px] rounded-l-full transition-[filter] group-hover:brightness-110"
              style={{ width: `${(r.value / max) * 100}%`, background: SERIES[0] }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* Budget meter ------------------------------------------------------- */

export function budgetStatus(ratio: number) {
  if (ratio > 1) return { label: "Over budget", tone: "critical" as const, icon: IconAlert, color: "var(--critical)" };
  if (ratio >= 0.8) return { label: "Near limit", tone: "warning" as const, icon: IconClock, color: "var(--warning)" };
  return { label: "On track", tone: "good" as const, icon: IconCheckCircle, color: "var(--series-1)" };
}

export function BudgetMeter({ label, spent, budget }: { label: string; spent: number; budget: number }) {
  const ratio = budget > 0 ? spent / budget : 0;
  const s = budgetStatus(ratio);
  const Icon = s.icon;
  const ink = { critical: "text-critical-ink", warning: "text-warning-ink", good: "text-good-ink" }[s.tone];
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-medium text-fg">{label}</span>
        <span className="text-[13px] tabular-nums text-muted">
          <span className="font-medium text-fg">{formatCurrency(spent, { whole: true })}</span> of{" "}
          {formatCurrency(budget, { whole: true })}
        </span>
      </div>
      <div
        className="relative h-2.5 rounded-full bg-surface-2"
        role="meter"
        aria-label={`${label} budget used`}
        aria-valuemin={0}
        aria-valuemax={budget}
        aria-valuenow={Math.round(spent)}
        aria-valuetext={`${percent(ratio)} used, ${s.label.toLowerCase()}`}
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(ratio, 1) * 100}%`, background: s.color }}
        />
      </div>
      <p className={cx("mt-1 flex items-center gap-1 text-xs font-medium", ink)}>
        <Icon size={13} />
        {s.label} · {percent(ratio)} used
      </p>
    </div>
  );
}
