"use client";

import { useState } from "react";
import { can, canApprove, needsOwnerSignoff, visibleExpenses } from "@/lib/access";
import { sum } from "@/lib/analytics";
import { formatCurrency, formatDate, formatShortDate } from "@/lib/format";
import { approveExpense, markReimbursed, toast, useAppState, useCurrentUser } from "@/lib/store";
import type { Expense } from "@/lib/types";
import { ExpenseDrawer, PolicyFlags, RejectDialog } from "../expense-detail";
import { IconCheck, IconCheckCircle, IconClock, IconWallet, IconX } from "../icons";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  NoAccess,
  PageHeader,
  Segmented,
  StatusBadge,
  cx,
  useTransientState,
} from "../ui";

type Tab = "review" | "owner" | "reimburse" | "decided";

export function ApprovalsView() {
  const state = useAppState();
  const user = useCurrentUser();
  const [tab, setTab] = useState<Tab>("review");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useTransientState<string | null>(null);
  const [rejecting, setRejecting] = useTransientState<Expense | null>(null);

  if (!can(user, "approvals")) {
    return (
      <>
        <PageHeader title="Approvals" />
        <NoAccess
          title="Approvals are for managers and owners"
          description="You can follow your own expenses' approval status on the Expenses page."
        />
      </>
    );
  }

  const review = state.expenses.filter((e) => canApprove(user, e, state.users));
  const awaitingOwner = visibleExpenses(state, user).filter(
    (e) => e.status === "pending" && e.stage === "owner",
  );
  const toReimburse = can(user, "reimburse") ? state.expenses.filter((e) => e.status === "approved") : [];
  const decided = state.expenses
    .map((e) => ({ e, ev: [...e.history].reverse().find((h) => h.actorId === user.id && h.action !== "submitted" && e.userId !== user.id) }))
    .filter((x) => x.ev)
    .sort((a, b) => b.ev!.at.localeCompare(a.ev!.at))
    .slice(0, 30)
    .map((x) => x.e);

  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: "review", label: "Needs your review", count: review.length },
    ...(user.role === "manager" ? [{ value: "owner" as Tab, label: "Awaiting owner", count: awaitingOwner.length }] : []),
    ...(can(user, "reimburse") ? [{ value: "reimburse" as Tab, label: "To reimburse", count: toReimburse.length }] : []),
    { value: "decided", label: "Recently decided" },
  ];

  const list =
    tab === "review" ? review : tab === "owner" ? awaitingOwner : tab === "reimburse" ? toReimburse : decided;
  const selectable = tab === "review" || tab === "reimburse";
  const selectedInList = list.filter((e) => selected.has(e.id));
  const allSelected = selectable && list.length > 0 && selectedInList.length === list.length;

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulkApprove = () => {
    let escalated = 0;
    for (const e of selectedInList) {
      if (user.role !== "owner" && needsOwnerSignoff(e, state.users, state.settings.approvalThreshold)) escalated++;
      approveExpense(e.id);
    }
    toast(
      `Approved ${selectedInList.length} expense${selectedInList.length === 1 ? "" : "s"}` +
        (escalated ? ` · ${escalated} sent for owner sign-off` : "."),
    );
    setSelected(new Set());
  };

  const bulkReimburse = () => {
    markReimbursed(selectedInList.map((e) => e.id));
    toast(`Marked ${selectedInList.length} as reimbursed · ${formatCurrency(sum(selectedInList))} paid out.`);
    setSelected(new Set());
  };

  const empty = {
    review: { icon: IconCheckCircle, title: "Nothing waiting on you", description: "When your team submits expenses, they'll show up here." },
    owner: { icon: IconClock, title: "Nothing awaiting the owner", description: "Expenses you approve over the threshold wait here for owner sign-off." },
    reimburse: { icon: IconWallet, title: "Nothing to reimburse", description: "Approved expenses will queue here for payout." },
    decided: { icon: IconClock, title: "No decisions yet", description: "Expenses you approve or reject will be listed here." },
  }[tab];

  return (
    <>
      <PageHeader
        title="Approvals"
        description={
          user.role === "owner"
            ? `Final sign-off for expenses over ${formatCurrency(state.settings.approvalThreshold, { whole: true })}, plus your direct reports.`
            : `Review expenses from your ${user.department} team.`
        }
      />

      <div className="mb-4 overflow-x-auto">
        <Segmented
          label="Approval queues"
          value={tab}
          onChange={(v) => {
            setTab(v);
            setSelected(new Set());
          }}
          options={tabs}
        />
      </div>

      <Card>
        {selectable && list.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                className="size-4 cursor-pointer accent-[var(--brand)]"
                checked={allSelected}
                ref={(el) => {
                  if (el) el.indeterminate = selectedInList.length > 0 && !allSelected;
                }}
                onChange={() => setSelected(allSelected ? new Set() : new Set(list.map((e) => e.id)))}
              />
              {selectedInList.length ? `${selectedInList.length} selected · ${formatCurrency(sum(selectedInList))}` : "Select all"}
            </label>
            <div className="flex-1" />
            {tab === "review" ? (
              <Button size="sm" variant="success" disabled={!selectedInList.length} onClick={bulkApprove}>
                <IconCheck size={15} /> Approve selected
              </Button>
            ) : (
              <Button size="sm" disabled={!selectedInList.length} onClick={bulkReimburse}>
                <IconWallet size={15} /> Mark reimbursed
              </Button>
            )}
          </div>
        )}

        {list.length === 0 ? (
          <EmptyState icon={empty.icon} title={empty.title} description={empty.description} />
        ) : (
          <ul className="divide-y divide-border">
            {list.map((e) => (
              <ApprovalItem
                key={e.id}
                expense={e}
                selectable={selectable}
                selected={selected.has(e.id)}
                onToggle={() => toggle(e.id)}
                onOpen={() => setOpenId(e.id)}
                actions={
                  tab === "review" ? (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => setRejecting(e)}>
                        <IconX size={15} /> Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => {
                          const esc =
                            user.role !== "owner" &&
                            needsOwnerSignoff(e, state.users, state.settings.approvalThreshold);
                          approveExpense(e.id);
                          toast(esc ? `Approved ${e.id} and sent it for owner sign-off.` : `Approved ${e.id}.`);
                        }}
                      >
                        <IconCheck size={15} /> Approve
                      </Button>
                    </>
                  ) : tab === "reimburse" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        markReimbursed([e.id]);
                        toast(`${e.id} marked as reimbursed.`);
                      }}
                    >
                      <IconWallet size={15} /> Reimburse
                    </Button>
                  ) : (
                    <StatusBadge status={e.status} stage={e.stage} />
                  )
                }
              />
            ))}
          </ul>
        )}
      </Card>

      <ExpenseDrawer expenseId={openId} onClose={() => setOpenId(null)} />
      <RejectDialog expense={rejecting} onClose={() => setRejecting(null)} />
    </>
  );
}

function ApprovalItem({
  expense: e,
  selectable,
  selected,
  onToggle,
  onOpen,
  actions,
}: {
  expense: Expense;
  selectable: boolean;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  actions: React.ReactNode;
}) {
  const { users } = useAppState();
  const person = users.find((u) => u.id === e.userId);
  const submittedAt = e.history.find((h) => h.action === "submitted")?.at;
  return (
    <li className={cx("flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center", selected && "bg-brand-soft/50")}>
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {selectable && (
          <input
            type="checkbox"
            className="mt-2.5 size-4 shrink-0 cursor-pointer accent-[var(--brand)]"
            checked={selected}
            onChange={onToggle}
            aria-label={`Select ${e.merchant}, ${formatCurrency(e.amount)}`}
          />
        )}
        {person && <Avatar name={person.name} size={36} />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <button
              type="button"
              onClick={onOpen}
              className="cursor-pointer truncate text-left font-medium text-fg hover:underline"
            >
              {e.merchant}
            </button>
            <span className="text-sm font-semibold text-fg tabular-nums">{formatCurrency(e.amount)}</span>
          </div>
          <p className="truncate text-[13px] text-muted">
            {person?.name ?? "Former employee"} · {e.category} · {formatDate(e.date)}
            {submittedAt && <> · submitted {formatShortDate(submittedAt)}</>}
          </p>
          <p className="mt-1 line-clamp-2 text-[13px] text-fg">{e.description}</p>
          <div className="mt-2">
            <PolicyFlags expense={e} />
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">{actions}</div>
    </li>
  );
}
