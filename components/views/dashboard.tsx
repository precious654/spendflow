"use client";

import Link from "next/link";
import { can, canApprove, scopeLabel, visibleExpenses } from "@/lib/access";
import { byCategory, counts, delta, departmentOf, monthlyTotals, previousMonth, sum } from "@/lib/analytics";
import { CURRENT_MONTH, TODAY } from "@/lib/data";
import { formatCurrency, formatMonthLong, formatMonthShort, formatShortDate, lastMonths, monthKey } from "@/lib/format";
import { useAppState, useCurrentUser } from "@/lib/store";
import { DEPARTMENTS, type Expense } from "@/lib/types";
import { BarList, BudgetMeter, ChartCard, ColumnChart, ColumnTable, SERIES } from "../charts";
import { ExpenseDrawer } from "../expense-detail";
import { IconArrowRight, IconCheckCircle, IconClock, IconPlus, IconReceipt, IconWallet, IconChart } from "../icons";
import { StatTile } from "../stat-tile";
import { Avatar, ButtonLink, Card, CardHeader, EmptyState, StatusBadge, useTransientState } from "../ui";

export function DashboardView() {
  const state = useAppState();
  const user = useCurrentUser();
  const [openId, setOpenId] = useTransientState<string | null>(null);
  const expenses = visibleExpenses(state, user);
  const isApprover = can(user, "approvals");

  const day = Number(TODAY.slice(8, 10));
  const prevKey = previousMonth();
  const mtd = sum(expenses.filter((e) => counts(e) && monthKey(e.date) === CURRENT_MONTH));
  const prevToDate = sum(
    expenses.filter((e) => counts(e) && monthKey(e.date) === prevKey && Number(e.date.slice(8, 10)) <= day),
  );

  const pending = expenses.filter((e) => e.status === "pending");
  const waitingOnMe = state.expenses.filter((e) => canApprove(user, e, state.users));
  const approvedUnpaid = expenses.filter((e) => e.status === "approved");

  const budget =
    user.role === "owner"
      ? DEPARTMENTS.reduce((s, d) => s + state.settings.monthlyBudgets[d], 0)
      : user.role === "manager"
        ? state.settings.monthlyBudgets[user.department]
        : undefined;

  const months = lastMonths(CURRENT_MONTH, 6);
  const totals = monthlyTotals(expenses, months);
  const columns = months.map((m, i) => ({
    key: m,
    label: formatMonthShort(m),
    fullLabel: m === CURRENT_MONTH ? `${formatMonthLong(m)} (to date)` : formatMonthLong(m),
    values: [totals[i]],
  }));
  const series = [{ name: "Spend", color: SERIES[0] }];
  const sixMonthExpenses = expenses.filter((e) => months.includes(monthKey(e.date)));
  const categories = byCategory(sixMonthExpenses);

  const recent = expenses.slice(0, 6);
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{scopeLabel(user)} · {formatMonthLong(CURRENT_MONTH)}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-fg">Welcome back, {firstName}</h1>
        </div>
        <div className="flex gap-2">
          {isApprover && waitingOnMe.length > 0 && (
            <ButtonLink href="/approvals" variant="secondary">
              Review {waitingOnMe.length} waiting
            </ButtonLink>
          )}
          <ButtonLink href="/expenses/new">
            <IconPlus size={17} /> New expense
          </ButtonLink>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label={user.role === "employee" ? "Your spend this month" : "Spend this month"}
          value={formatCurrency(mtd, { whole: true })}
          icon={IconReceipt}
          delta={delta(mtd, prevToDate)}
          comparison={`vs. ${formatMonthShort(prevKey)} 1–${day}`}
        />
        {isApprover ? (
          <StatTile
            label="Waiting on you"
            value={waitingOnMe.length}
            icon={IconClock}
            footnote={<span>{formatCurrency(sum(waitingOnMe))} to review</span>}
          />
        ) : (
          <StatTile
            label="Pending approval"
            value={pending.length}
            icon={IconClock}
            footnote={<span>{formatCurrency(sum(pending))} in review</span>}
          />
        )}
        <StatTile
          label={user.role === "employee" ? "Approved, to be paid" : "Awaiting reimbursement"}
          value={formatCurrency(sum(approvedUnpaid), { whole: true })}
          icon={IconWallet}
          footnote={<span>{approvedUnpaid.length} approved expenses</span>}
        />
        {budget !== undefined ? (
          <StatTile
            label="Monthly budget used"
            value={`${Math.round((mtd / budget) * 100)}%`}
            icon={IconChart}
            footnote={
              <span>
                {formatCurrency(mtd, { whole: true })} of {formatCurrency(budget, { whole: true })}
              </span>
            }
          />
        ) : (
          <StatTile
            label="Reimbursed to you"
            value={formatCurrency(sum(expenses.filter((e) => e.status === "reimbursed")), { whole: true })}
            icon={IconCheckCircle}
            footnote={<span>Last 6 months</span>}
          />
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Monthly spend"
          description={`Submitted and approved spend, last 6 months${budget ? " · dashed line is the monthly budget" : ""}`}
          chart={
            <ColumnChart
              label="Monthly spend, last 6 months"
              columns={columns}
              series={series}
              reference={budget ? { label: "Budget", value: budget } : undefined}
            />
          }
          table={<ColumnTable columns={columns} series={series} firstHeader="Month" />}
        />
        <ChartCard
          title="Spend by category"
          description="Last 6 months"
          chart={<BarList rows={categories} label="Spend by category" />}
          table={<CategoryTable rows={categories} />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={user.role === "employee" ? "Your recent expenses" : "Recent expenses"}
            action={
              <Link href="/expenses" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-ink hover:underline">
                View all <IconArrowRight size={14} />
              </Link>
            }
          />
          {recent.length === 0 ? (
            <EmptyState
              icon={IconReceipt}
              title="No expenses yet"
              description="Expenses you submit will show up here."
              action={<ButtonLink href="/expenses/new">New expense</ButtonLink>}
            />
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {recent.map((e) => (
                <ExpenseRow key={e.id} expense={e} onOpen={() => setOpenId(e.id)} showPerson={user.role !== "employee"} />
              ))}
            </ul>
          )}
        </Card>

        {isApprover ? (
          <div className="space-y-4">
            <Card>
              <CardHeader
                title="Waiting on you"
                description={waitingOnMe.length ? `${waitingOnMe.length} expenses need a decision` : undefined}
              />
              {waitingOnMe.length === 0 ? (
                <EmptyState icon={IconCheckCircle} title="You're all caught up" description="New submissions will appear here." />
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {waitingOnMe.slice(0, 4).map((e) => (
                    <ExpenseRow key={e.id} expense={e} onOpen={() => setOpenId(e.id)} showPerson compact />
                  ))}
                </ul>
              )}
              {waitingOnMe.length > 0 && (
                <div className="border-t border-border px-5 py-3">
                  <Link href="/approvals" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-ink hover:underline">
                    Open approvals <IconArrowRight size={14} />
                  </Link>
                </div>
              )}
            </Card>
            <BudgetCard />
          </div>
        ) : (
          <Card>
            <CardHeader title="How approval works" />
            <ol className="space-y-4 px-5 pt-3 pb-5 text-sm">
              {[
                ["Submit", "Add the amount, category and a receipt."],
                ["Manager review", "Your manager approves or asks for changes."],
                ["Owner sign-off", `Only for expenses over ${formatCurrency(state.settings.approvalThreshold, { whole: true })}.`],
                ["Reimbursed", "Approved expenses are paid out with the next payroll run."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-medium text-fg">{t}</p>
                    <p className="text-muted">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        )}
      </div>

      <ExpenseDrawer expenseId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function BudgetCard() {
  const state = useAppState();
  const user = useCurrentUser();
  const deptOf = departmentOf(state.users);
  const depts = user.role === "owner" ? DEPARTMENTS : [user.department];
  return (
    <Card>
      <CardHeader title="Budgets this month" description={`${formatMonthLong(CURRENT_MONTH)}, to date`} />
      <div className="space-y-4 px-5 pt-3 pb-5">
        {depts.map((d) => {
          const spent = sum(state.expenses.filter((e) => counts(e) && monthKey(e.date) === CURRENT_MONTH && deptOf(e) === d));
          return <BudgetMeter key={d} label={d} spent={spent} budget={state.settings.monthlyBudgets[d]} />;
        })}
      </div>
    </Card>
  );
}

function CategoryTable({ rows }: { rows: { label: string; value: number }[] }) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted">
          <th scope="col" className="py-2 font-medium">Category</th>
          <th scope="col" className="py-2 text-right font-medium">Spend</th>
          <th scope="col" className="py-2 text-right font-medium">Share</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-b border-border last:border-0">
            <th scope="row" className="py-2 text-left font-normal text-fg">{r.label}</th>
            <td className="py-2 text-right tabular-nums text-fg">{formatCurrency(r.value)}</td>
            <td className="py-2 text-right tabular-nums text-muted">{total ? Math.round((r.value / total) * 100) : 0}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ExpenseRow({
  expense,
  onOpen,
  showPerson,
  compact,
}: {
  expense: Expense;
  onOpen: () => void;
  showPerson?: boolean;
  compact?: boolean;
}) {
  const { users } = useAppState();
  const person = users.find((u) => u.id === expense.userId);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left hover:bg-surface-2 focus-visible:bg-surface-2"
      >
        {showPerson && person ? (
          <Avatar name={person.name} size={34} />
        ) : (
          <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-surface-2 text-muted">
            <IconReceipt size={16} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-fg">{expense.merchant}</span>
          <span className="block truncate text-xs text-muted">
            {showPerson && person ? `${person.name} · ` : ""}
            {expense.category} · {formatShortDate(expense.date)}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-sm font-medium text-fg tabular-nums">{formatCurrency(expense.amount)}</span>
          {!compact && <StatusBadge status={expense.status} stage={expense.stage} />}
        </span>
      </button>
    </li>
  );
}
