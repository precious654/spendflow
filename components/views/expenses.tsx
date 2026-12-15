"use client";

import { useState } from "react";
import { visibleExpenses } from "@/lib/access";
import { toCsv } from "@/lib/analytics";
import { formatCurrency, formatDate } from "@/lib/format";
import { useAppState, useCurrentUser } from "@/lib/store";
import { CATEGORIES, type ExpenseStatus } from "@/lib/types";
import { ExpenseDrawer } from "../expense-detail";
import { IconArrowDown, IconArrowUp, IconDownload, IconFile, IconPlus, IconReceipt, IconSearch } from "../icons";
import {
  Avatar,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Segmented,
  Select,
  StatusBadge,
  cx,
  useTransientState,
} from "../ui";

type Tab = "all" | ExpenseStatus;
type SortKey = "date" | "amount";

const PAGE = 25;

export function ExpensesView() {
  const state = useAppState();
  const user = useCurrentUser();
  const [openId, setOpenId] = useTransientState<string | null>(null);
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [person, setPerson] = useState("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  const [limit, setLimit] = useState(PAGE);

  const all = visibleExpenses(state, user);
  const showPerson = user.role !== "employee";
  const people = state.users.filter((u) => all.some((e) => e.userId === u.id));
  const nameOf = (id: string) => state.users.find((u) => u.id === id)?.name ?? "Former employee";

  const q = query.trim().toLowerCase();
  const filtered = all
      .filter((e) => (tab === "all" ? true : e.status === tab))
      .filter((e) => category === "all" || e.category === category)
      .filter((e) => person === "all" || e.userId === person)
      .filter(
        (e) =>
          !q ||
          e.merchant.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.id.toLowerCase().includes(q) ||
          nameOf(e.userId).toLowerCase().includes(q),
      )
      .sort((a, b) => {
        const d = sort.key === "amount" ? a.amount - b.amount : a.date.localeCompare(b.date);
        return sort.dir === "asc" ? d : -d;
      });

  const countFor = (s: Tab) => (s === "all" ? all.length : all.filter((e) => e.status === s).length);
  const tabs: Tab[] = ["all", "draft", "pending", "approved", "rejected", "reimbursed"];
  const tabLabel: Record<Tab, string> = {
    all: "All",
    draft: "Drafts",
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
    reimbursed: "Reimbursed",
  };

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }));

  const exportCsv = () => {
    const blob = new Blob([toCsv(filtered, state.users)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spendflow-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shown = filtered.slice(0, limit);
  const filtersActive = query || category !== "all" || person !== "all";

  return (
    <>
      <PageHeader
        title={user.role === "employee" ? "My expenses" : "Expenses"}
        description={
          user.role === "owner"
            ? "Every expense across the company."
            : user.role === "manager"
              ? `Your expenses and your ${user.department} team's.`
              : "Track what you've submitted and where it is in approval."
        }
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv} disabled={filtered.length === 0}>
              <IconDownload size={16} /> Export CSV
            </Button>
            <ButtonLink href="/expenses/new">
              <IconPlus size={17} /> New expense
            </ButtonLink>
          </>
        }
      />

      <div className="mb-4 overflow-x-auto">
        <Segmented
          label="Filter by status"
          value={tab}
          onChange={(v) => {
            setTab(v);
            setLimit(PAGE);
          }}
          options={tabs.map((t) => ({ value: t, label: tabLabel[t], count: countFor(t) }))}
        />
      </div>

      <Card>
        <div className="flex flex-wrap gap-2 border-b border-border p-4">
          <div className="relative min-w-52 flex-1">
            <IconSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
            <Input
              type="search"
              aria-label="Search expenses"
              placeholder={showPerson ? "Search merchant, description, person or ID" : "Search merchant, description or ID"}
              className="pl-9"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE);
              }}
            />
          </div>
          <Select aria-label="Category" className="w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          {showPerson && (
            <Select aria-label="Person" className="w-auto" value={person} onChange={(e) => setPerson(e.target.value)}>
              <option value="all">Everyone</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          )}
          {filtersActive && (
            <Button
              variant="ghost"
              onClick={() => {
                setQuery("");
                setCategory("all");
                setPerson("all");
              }}
            >
              Clear filters
            </Button>
          )}
        </div>

        <p className="sr-only" aria-live="polite">
          {filtered.length} expenses match
        </p>

        {filtered.length === 0 ? (
          <EmptyState
            icon={IconReceipt}
            title={all.length === 0 ? "No expenses yet" : "No expenses match"}
            description={
              all.length === 0 ? "Submit your first expense to get it approved." : "Try a different search or filter."
            }
            action={all.length === 0 ? <ButtonLink href="/expenses/new">New expense</ButtonLink> : undefined}
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted">
                    <th scope="col" className="px-4 py-3 font-medium">
                      <SortButton label="Date" active={sort.key === "date"} dir={sort.dir} onClick={() => toggleSort("date")} />
                    </th>
                    {showPerson && <th scope="col" className="px-4 py-3 font-medium">Employee</th>}
                    <th scope="col" className="px-4 py-3 font-medium">Merchant</th>
                    <th scope="col" className="px-4 py-3 font-medium">Category</th>
                    <th scope="col" className="px-4 py-3 font-medium">Status</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      <SortButton label="Amount" active={sort.key === "amount"} dir={sort.dir} onClick={() => toggleSort("amount")} align="right" />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((e) => (
                    <tr
                      key={e.id}
                      onClick={() => setOpenId(e.id)}
                      className="cursor-pointer border-b border-border last:border-0 hover:bg-surface-2"
                    >
                      <td className="px-4 py-3 whitespace-nowrap text-muted">{formatDate(e.date)}</td>
                      {showPerson && (
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-2 whitespace-nowrap text-fg">
                            <Avatar name={nameOf(e.userId)} size={24} />
                            {nameOf(e.userId)}
                          </span>
                        </td>
                      )}
                      <td className="max-w-64 px-4 py-3">
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setOpenId(e.id);
                          }}
                          className="block max-w-full cursor-pointer truncate text-left font-medium text-fg hover:underline"
                        >
                          {e.merchant}
                        </button>
                        <span className="flex items-center gap-1 truncate text-xs text-muted">
                          {e.receipt && <IconFile size={12} aria-label="Receipt attached" />}
                          {e.description}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted">{e.category}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={e.status} stage={e.stage} />
                      </td>
                      <td className="px-4 py-3 text-right font-medium whitespace-nowrap text-fg tabular-nums">
                        {formatCurrency(e.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile list */}
            <ul className="divide-y divide-border md:hidden">
              {shown.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(e.id)}
                    className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-surface-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-fg">{e.merchant}</span>
                      <span className="block truncate text-xs text-muted">
                        {showPerson ? `${nameOf(e.userId)} · ` : ""}
                        {e.category} · {formatDate(e.date)}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className="font-medium text-fg tabular-nums">{formatCurrency(e.amount)}</span>
                      <StatusBadge status={e.status} stage={e.stage} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-[13px] text-muted">
              <span>
                Showing {shown.length} of {filtered.length} · Total{" "}
                <span className="font-medium text-fg tabular-nums">
                  {formatCurrency(filtered.reduce((s, e) => s + e.amount, 0))}
                </span>
              </span>
              {filtered.length > limit && (
                <Button variant="secondary" size="sm" onClick={() => setLimit((l) => l + PAGE)}>
                  Show more
                </Button>
              )}
            </div>
          </>
        )}
      </Card>

      <ExpenseDrawer expenseId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function SortButton({
  label,
  active,
  dir,
  onClick,
  align,
}: {
  label: string;
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
  align?: "right";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Sort by ${label.toLowerCase()}${active ? `, currently ${dir === "asc" ? "ascending" : "descending"}` : ""}`}
      className={cx(
        "inline-flex cursor-pointer items-center gap-1 hover:text-fg",
        active && "text-fg",
        align === "right" && "flex-row-reverse",
      )}
    >
      {label}
      {active && (dir === "asc" ? <IconArrowUp size={12} /> : <IconArrowDown size={12} />)}
    </button>
  );
}
