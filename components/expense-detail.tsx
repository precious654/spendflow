"use client";

import { useState } from "react";
import { can, canApprove, needsOwnerSignoff } from "@/lib/access";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  approveExpense,
  deleteExpense,
  markReimbursed,
  rejectExpense,
  submitDraft,
  toast,
  useAppState,
  useCurrentUser,
} from "@/lib/store";
import type { Expense, HistoryEvent, Settings, User } from "@/lib/types";
import { Dialog } from "./dialog";
import { IconAlert, IconCheck, IconFile, IconShield, IconX } from "./icons";
import { Avatar, Button, Field, StatusBadge, Textarea, cx } from "./ui";

export function policyFlags(e: Expense, settings: Settings, users: User[]) {
  const flags: { label: string; tone: "warning" | "info" }[] = [];
  if (!e.receipt && e.amount > settings.receiptRequiredOver)
    flags.push({ label: `No receipt (required over ${formatCurrency(settings.receiptRequiredOver, { whole: true })})`, tone: "warning" });
  if (e.status === "pending" && needsOwnerSignoff(e, users, settings.approvalThreshold))
    flags.push({ label: `Over ${formatCurrency(settings.approvalThreshold, { whole: true })} — needs owner sign-off`, tone: "info" });
  return flags;
}

export function PolicyFlags({ expense }: { expense: Expense }) {
  const { settings, users } = useAppState();
  const flags = policyFlags(expense, settings, users);
  if (!flags.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {flags.map((f) => (
        <li
          key={f.label}
          className={cx(
            "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs",
            f.tone === "warning" ? "bg-warning-soft text-warning-ink" : "bg-info-soft text-info-ink",
          )}
        >
          {f.tone === "warning" ? <IconAlert size={12} /> : <IconShield size={12} />}
          {f.label}
        </li>
      ))}
    </ul>
  );
}

const ACTION_TEXT: Record<HistoryEvent["action"], string> = {
  submitted: "submitted for approval",
  approved: "approved",
  rejected: "rejected",
  reimbursed: "marked as reimbursed",
  escalated: "approved and sent for owner sign-off",
};

/** Reject needs a reason; this is the shared dialog for it. */
export function RejectDialog({
  expense,
  onClose,
  onDone,
}: {
  expense: Expense | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const close = () => {
    setReason("");
    setError(undefined);
    onClose();
  };
  return (
    <Dialog
      open={expense !== null}
      onClose={close}
      size="sm"
      title="Reject expense"
      description={expense ? `${expense.merchant} · ${formatCurrency(expense.amount)}` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (reason.trim().length < 5) {
                setError("Tell the submitter why, in at least a few words.");
                return;
              }
              if (expense) rejectExpense(expense.id, reason);
              toast(`Rejected ${expense?.id}. The submitter will see your reason.`);
              close();
              onDone?.();
            }}
          >
            Reject expense
          </Button>
        </>
      }
    >
      <Field label="Reason" hint="Shared with the submitter so they can fix and resubmit." error={error}>
        {(p) => (
          <Textarea
            {...p}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Please attach an itemized receipt."
            autoFocus
          />
        )}
      </Field>
    </Dialog>
  );
}

export function ExpenseDrawer({ expenseId, onClose }: { expenseId: string | null; onClose: () => void }) {
  const state = useAppState();
  const user = useCurrentUser();
  const expense = state.expenses.find((e) => e.id === expenseId) ?? null;
  const [rejecting, setRejecting] = useState<Expense | null>(null);
  const [comment, setComment] = useState("");
  const userById = (id: string) => state.users.find((u) => u.id === id);
  const submitter = expense ? userById(expense.userId) : undefined;

  const isOwn = expense?.userId === user.id;
  const approvable = expense ? canApprove(user, expense, state.users) : false;

  let footer: React.ReactNode = null;
  if (expense && approvable) {
    footer = (
      <>
        <Button variant="secondary" onClick={() => setRejecting(expense)}>
          <IconX size={16} /> Reject
        </Button>
        <Button
          variant="success"
          onClick={() => {
            approveExpense(expense.id, comment);
            setComment("");
            const escalates =
              user.role !== "owner" && needsOwnerSignoff(expense, state.users, state.settings.approvalThreshold);
            toast(escalates ? `Approved ${expense.id} and sent it to the owner for sign-off.` : `Approved ${expense.id}.`);
            onClose();
          }}
        >
          <IconCheck size={16} /> Approve
        </Button>
      </>
    );
  } else if (expense && isOwn && expense.status === "draft") {
    footer = (
      <>
        <Button
          variant="ghost"
          onClick={() => {
            deleteExpense(expense.id);
            toast("Draft deleted.");
            onClose();
          }}
        >
          Delete draft
        </Button>
        <Button
          onClick={() => {
            submitDraft(expense.id);
            toast(`${expense.id} submitted for approval.`);
            onClose();
          }}
        >
          Submit for approval
        </Button>
      </>
    );
  } else if (expense && expense.status === "approved" && can(user, "reimburse")) {
    footer = (
      <Button
        onClick={() => {
          markReimbursed([expense.id]);
          toast(`${expense.id} marked as reimbursed.`);
          onClose();
        }}
      >
        Mark as reimbursed
      </Button>
    );
  }

  return (
    <>
      <Dialog
        open={expense !== null}
        onClose={onClose}
        variant="drawer"
        title={expense ? expense.merchant : ""}
        description={expense ? `${expense.id} · ${expense.category}` : undefined}
        footer={footer}
      >
        {expense && (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-3xl font-semibold tracking-tight text-fg tabular-nums">
                  {formatCurrency(expense.amount)}
                </p>
                <p className="mt-1 text-sm text-muted">Spent on {formatDate(expense.date)}</p>
              </div>
              <StatusBadge status={expense.status} stage={expense.stage} />
            </div>

            <PolicyFlags expense={expense} />

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl border border-border p-4 text-sm">
              <div className="col-span-2 flex items-center gap-3">
                {submitter && <Avatar name={submitter.name} size={32} />}
                <div>
                  <dt className="text-xs text-muted">Submitted by</dt>
                  <dd className="font-medium text-fg">
                    {submitter?.name ?? "Former employee"}
                    {submitter && <span className="font-normal text-muted"> · {submitter.department}</span>}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-xs text-muted">Category</dt>
                <dd className="text-fg">{expense.category}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Date</dt>
                <dd className="text-fg">{formatDate(expense.date)}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-muted">Description</dt>
                <dd className="text-fg">{expense.description}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-muted">Receipt</dt>
                <dd className="mt-1">
                  {expense.receipt ? (
                    <span className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-[13px] text-fg">
                      <IconFile size={15} className="text-muted" />
                      {expense.receipt}
                    </span>
                  ) : (
                    <span className="text-muted">No receipt attached</span>
                  )}
                </dd>
              </div>
            </dl>

            <section aria-labelledby="timeline-heading">
              <h3 id="timeline-heading" className="mb-3 text-sm font-semibold text-fg">
                Activity
              </h3>
              {expense.history.length === 0 ? (
                <p className="text-sm text-muted">Draft — not submitted yet.</p>
              ) : (
                <ol className="relative space-y-4 border-l border-border pl-5">
                  {expense.history.map((h) => {
                    const actor = userById(h.actorId);
                    return (
                      <li key={h.id} className="relative">
                        <span
                          aria-hidden="true"
                          className={cx(
                            "absolute top-1 -left-[25px] size-2.5 rounded-full ring-4 ring-surface",
                            h.action === "rejected"
                              ? "bg-critical"
                              : h.action === "submitted"
                                ? "bg-border-strong"
                                : "bg-good",
                          )}
                        />
                        <p className="text-sm text-fg">
                          <span className="font-medium">{actor?.name ?? "Someone"}</span> {ACTION_TEXT[h.action]}
                        </p>
                        <p className="text-xs text-muted">{formatDate(h.at)}</p>
                        {h.comment && (
                          <p className="mt-1.5 rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-fg">
                            “{h.comment}”
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            {approvable && (
              <Field label="Comment" optional hint="Added to the activity log when you approve.">
                {(p) => (
                  <Textarea
                    {...p}
                    className="min-h-16"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Looks good — thanks for attaching the receipt."
                  />
                )}
              </Field>
            )}
          </div>
        )}
      </Dialog>
      <RejectDialog expense={rejecting} onClose={() => setRejecting(null)} onDone={onClose} />
    </>
  );
}
