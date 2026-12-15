import { CURRENT_MONTH } from "./data";
import { daysBetween, lastMonths, monthKey } from "./format";
import type { Category, Department, Expense, User } from "./types";
import { CATEGORIES } from "./types";

/** Spend that counts against budget: everything that isn't a draft or rejected. */
export const counts = (e: Expense) => e.status !== "draft" && e.status !== "rejected";

export const sum = (xs: Expense[]) => xs.reduce((s, e) => s + e.amount, 0);

export function previousMonth(key = CURRENT_MONTH) {
  return lastMonths(key, 2)[0];
}

export function spendInMonth(expenses: Expense[], key: string) {
  return sum(expenses.filter((e) => counts(e) && monthKey(e.date) === key));
}

export function monthlyTotals(expenses: Expense[], months: string[]) {
  return months.map((m) => spendInMonth(expenses, m));
}

export function byCategory(expenses: Expense[]) {
  const totals = new Map<Category, number>();
  for (const e of expenses) if (counts(e)) totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount);
  return CATEGORIES.map((c) => ({ label: c, value: totals.get(c) ?? 0 }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function departmentOf(users: User[]) {
  const map = new Map(users.map((u) => [u.id, u.department]));
  return (e: Expense) => map.get(e.userId) as Department | undefined;
}

export function delta(current: number, previous: number) {
  if (previous === 0) return null;
  return (current - previous) / previous;
}

/** Average days from submission to final decision, over decided expenses. */
export function avgApprovalDays(expenses: Expense[]) {
  const spans: number[] = [];
  for (const e of expenses) {
    const sub = e.history.find((h) => h.action === "submitted");
    const dec = e.history.find((h) => h.action === "approved" || h.action === "rejected");
    if (sub && dec) spans.push(Math.max(0, daysBetween(sub.at, dec.at)));
  }
  return spans.length ? spans.reduce((a, b) => a + b, 0) / spans.length : 0;
}

export function toCsv(expenses: Expense[], users: User[]) {
  const name = new Map(users.map((u) => [u.id, u.name]));
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [
    ["ID", "Date", "Employee", "Merchant", "Category", "Description", "Amount (USD)", "Status", "Receipt"],
    ...expenses.map((e) => [
      e.id,
      e.date,
      name.get(e.userId) ?? "",
      e.merchant,
      e.category,
      e.description,
      e.amount.toFixed(2),
      e.status,
      e.receipt ? "yes" : "no",
    ]),
  ];
  return rows.map((r) => r.map(esc).join(",")).join("\n");
}
