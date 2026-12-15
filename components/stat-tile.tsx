"use client";

import type { ReactNode } from "react";
import { percent } from "@/lib/format";
import { IconArrowDown, IconArrowUp } from "./icons";
import { Card, cx, type Icon } from "./ui";

export function StatTile({
  label,
  value,
  icon: Icon,
  delta,
  upIsGood = false,
  comparison,
  footnote,
}: {
  label: string;
  value: ReactNode;
  icon: Icon;
  delta?: number | null;
  upIsGood?: boolean;
  comparison?: string;
  footnote?: ReactNode;
}) {
  const hasDelta = delta !== undefined && delta !== null && Number.isFinite(delta);
  const up = hasDelta && delta! > 0;
  const good = hasDelta && (up === upIsGood || delta === 0);
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        <span className="grid size-8 place-items-center rounded-lg bg-brand-soft text-brand-ink">
          <Icon size={16} />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-fg tabular-nums">{value}</p>
      <div className="mt-1.5 flex min-h-5 flex-wrap items-center gap-x-1.5 text-xs text-muted">
        {hasDelta && (
          <span className={cx("inline-flex items-center gap-0.5 font-medium", good ? "text-good-ink" : "text-critical-ink")}>
            {up ? <IconArrowUp size={12} /> : <IconArrowDown size={12} />}
            {percent(Math.abs(delta!))}
            <span className="sr-only">{up ? "increase" : "decrease"}</span>
          </span>
        )}
        {hasDelta && comparison && <span>{comparison}</span>}
        {footnote}
      </div>
    </Card>
  );
}
