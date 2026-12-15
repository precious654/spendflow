"use client";

import { useState } from "react";
import { can, visibleExpenses } from "@/lib/access";
import { avgApprovalDays, byCategory, counts, departmentOf, sum } from "@/lib/analytics";
import { CURRENT_MONTH } from "@/lib/data";
import { formatCurrency, formatMonthLong, formatMonthShort, lastMonths, monthKey, percent } from "@/lib/format";
import { useAppState, useCurrentUser } from "@/lib/store";
import { DEPARTMENTS } from "@/lib/types";
import { BarList, BudgetMeter, ChartCard, ColumnChart, ColumnTable, Legend, SERIES, type Series } from "../charts";
import { IconCheckCircle, IconClock, IconReceipt, IconWallet } from "../icons";
import { StatTile } from "../stat-tile";
import { Avatar, Card, CardHeader, NoAccess, PageHeader, Segmented } from "../ui";

type Period = "3" | "6";

export function AnalyticsView() {
  const state = useAppState();
  const user = useCurrentUser();
  const [period, setPeriod] = useState<Period>("6");

  if (!can(user, "analytics")) {
    return (
      <>
        <PageHeader title="Analytics" />
        <NoAccess title="Analytics are for managers and owners" description="Your own spending summary is on the dashboard." />
      </>
    );
  }

  const isOwner = user.role === "owner";
  const months = lastMonths(CURRENT_MONTH, Number(period));
  const scoped = visibleExpenses(state, user).filter((e) => months.includes(monthKey(e.date)));
  const counted = scoped.filter(counts);
  const deptOf = departmentOf(state.users);

  // Stack by department for the owner, by person for a manager's team.
  let series: Series[];
  let keyOf: (e: (typeof scoped)[number]) => string;
  if (isOwner) {
    series = DEPARTMENTS.map((d, i) => ({ name: d, color: SERIES[i] }));
    keyOf = (e) => deptOf(e) ?? "Other";
  } else {
    const people = state.users.filter((u) => u.id === user.id || u.managerId === user.id).slice(0, 8);
    series = people.map((p, i) => ({ name: p.name, color: SERIES[i] }));
    keyOf = (e) => state.users.find((u) => u.id === e.userId)?.name ?? "Other";
  }
  const columns = months.map((m) => ({
    key: m,
    label: formatMonthShort(m),
    fullLabel: m === CURRENT_MONTH ? `${formatMonthLong(m)} (to date)` : formatMonthLong(m),
    values: series.map((s) => sum(counted.filter((e) => monthKey(e.date) === m && keyOf(e) === s.name))),
  }));

  const decided = scoped.filter((e) => e.status === "approved" || e.status === "reimbursed" || e.status === "rejected");
  const approvalRate = decided.length ? decided.filter((e) => e.status !== "rejected").length / decided.length : 0;

  const spenders = Object.entries(
    counted.reduce<Record<string, { total: number; n: number }>>((acc, e) => {
      acc[e.userId] ??= { total: 0, n: 0 };
      acc[e.userId].total += e.amount;
      acc[e.userId].n++;
      return acc;
    }, {}),
  )
    .map(([id, v]) => ({ user: state.users.find((u) => u.id === id), ...v }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const merchants = Object.entries(
    counted.reduce<Record<string, number>>((acc, e) => {
      acc[e.merchant] = (acc[e.merchant] ?? 0) + e.amount;
      return acc;
    }, {}),
  )
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const depts = isOwner ? DEPARTMENTS : [user.department];
  const total = sum(counted);

  return (
    <>
      <PageHeader
        title="Analytics"
        description={isOwner ? "Company spending, budgets and approval health." : `${user.department} team spending and budget.`}
        actions={
          <Segmented
            label="Period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "3", label: "3 months" },
              { value: "6", label: "6 months" },
            ]}
          />
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Total spend" value={formatCurrency(total, { whole: true })} icon={IconWallet} footnote={<span>{formatMonthShort(months[0])} – {formatMonthShort(CURRENT_MONTH)}</span>} />
        <StatTile label="Average expense" value={formatCurrency(counted.length ? total / counted.length : 0)} icon={IconReceipt} footnote={<span>{counted.length} expenses</span>} />
        <StatTile label="Approval rate" value={percent(approvalRate)} icon={IconCheckCircle} footnote={<span>{decided.length} decided</span>} />
        <StatTile label="Time to decision" value={`${avgApprovalDays(scoped).toFixed(1)} days`} icon={IconClock} footnote={<span>Average, submit → decision</span>} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title={isOwner ? "Spend by department" : "Spend by team member"}
          description="Monthly, excluding drafts and rejected expenses"
          legend={<Legend series={series} />}
          chart={<ColumnChart label={isOwner ? "Monthly spend by department" : "Monthly spend by team member"} columns={columns} series={series} height={240} />}
          table={<ColumnTable columns={columns} series={series} firstHeader="Month" />}
        />
        <Card>
          <CardHeader title="Budget vs. actual" description={`${formatMonthLong(CURRENT_MONTH)}, to date`} />
          <div className="space-y-5 px-5 pt-3 pb-5">
            {depts.map((d) => (
              <BudgetMeter
                key={d}
                label={d}
                spent={sum(state.expenses.filter((e) => counts(e) && monthKey(e.date) === CURRENT_MONTH && deptOf(e) === d))}
                budget={state.settings.monthlyBudgets[d]}
              />
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ChartCard
          title="By category"
          description={`Last ${period} months`}
          chart={<BarList rows={byCategory(scoped)} label="Spend by category" />}
          table={<SimpleTable rows={byCategory(scoped)} header="Category" />}
        />
        <ChartCard
          title="Top merchants"
          description={`Last ${period} months`}
          chart={<BarList rows={merchants} label="Top merchants by spend" />}
          table={<SimpleTable rows={merchants} header="Merchant" />}
        />
        <Card>
          <CardHeader title="Top spenders" description={`Last ${period} months`} />
          <ol className="mt-2 divide-y divide-border">
            {spenders.map((s, i) => (
              <li key={s.user?.id ?? i} className="flex items-center gap-3 px-5 py-2.5">
                <span className="w-4 text-xs text-subtle tabular-nums">{i + 1}</span>
                <Avatar name={s.user?.name ?? "?"} size={30} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-fg">{s.user?.name ?? "Former employee"}</span>
                  <span className="block text-xs text-muted">
                    {s.user?.department} · {s.n} expenses
                  </span>
                </span>
                <span className="text-sm font-medium text-fg tabular-nums">{formatCurrency(s.total, { whole: true })}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}

function SimpleTable({ rows, header }: { rows: { label: string; value: number }[]; header: string }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted">
          <th scope="col" className="py-2 font-medium">{header}</th>
          <th scope="col" className="py-2 text-right font-medium">Spend</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-b border-border last:border-0">
            <th scope="row" className="py-2 text-left font-normal text-fg">{r.label}</th>
            <td className="py-2 text-right tabular-nums text-fg">{formatCurrency(r.value)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
