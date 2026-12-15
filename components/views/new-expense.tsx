"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { needsOwnerSignoff } from "@/lib/access";
import { TODAY } from "@/lib/data";
import { formatCurrency, formatDate } from "@/lib/format";
import { createExpense, toast, useAppState, useCurrentUser } from "@/lib/store";
import { CATEGORIES, type Category } from "@/lib/types";
import { IconAlert, IconCheckCircle, IconFile, IconShield, IconTrash, IconUpload } from "../icons";
import { Button, Card, CardHeader, Field, Input, PageHeader, Textarea, cx } from "../ui";

interface FormState {
  merchant: string;
  amount: string;
  date: string;
  category: Category | "";
  description: string;
  receipt: string;
}

const EMPTY: FormState = { merchant: "", amount: "", date: TODAY, category: "", description: "", receipt: "" };
const MAX_AMOUNT = 50_000;
const MAX_FILE = 10 * 1024 * 1024;

type Errors = Partial<Record<keyof FormState, string>>;

export function NewExpenseView() {
  const router = useRouter();
  const state = useAppState();
  const user = useCurrentUser();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const categoryLabelId = useId();
  const receiptLabelId = useId();
  const { settings } = state;

  const amount = Number.parseFloat(form.amount);
  const validAmount = Number.isFinite(amount) && amount > 0;
  const receiptRequired = validAmount && amount > settings.receiptRequiredOver;
  const ownerSignoff =
    validAmount && needsOwnerSignoff({ amount, userId: user.id }, state.users, settings.approvalThreshold);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function validate(submit: boolean): Errors {
    const e: Errors = {};
    if (!form.merchant.trim()) e.merchant = "Enter where you spent the money.";
    if (!form.amount) e.amount = "Enter the amount.";
    else if (!validAmount) e.amount = "Enter an amount greater than $0.";
    else if (amount > MAX_AMOUNT) e.amount = `Amounts over ${formatCurrency(MAX_AMOUNT, { whole: true })} go through finance directly.`;
    if (!form.date) e.date = "Pick the date of the expense.";
    else if (form.date > TODAY) e.date = "The date can't be in the future.";
    if (!form.category) e.category = "Choose a category.";
    if (submit) {
      if (form.description.trim().length < 3) e.description = "Add a short business reason.";
      if (receiptRequired && !form.receipt)
        e.receipt = `Attach a receipt — required over ${formatCurrency(settings.receiptRequiredOver, { whole: true })}.`;
    }
    return e;
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    const okType = /^(image\/|application\/pdf)/.test(file.type);
    if (!okType) {
      setErrors((e) => ({ ...e, receipt: "Use a PDF, JPG or PNG." }));
      return;
    }
    if (file.size > MAX_FILE) {
      setErrors((e) => ({ ...e, receipt: "That file is over 10 MB." }));
      return;
    }
    set("receipt", file.name);
  }

  function save(submit: boolean) {
    const e = validate(submit);
    setErrors(e);
    const firstError = Object.keys(e)[0];
    if (firstError) {
      document.querySelector<HTMLElement>(`[data-field="${firstError}"] input, [data-field="${firstError}"] textarea, [data-field="${firstError}"] button`)?.focus();
      return;
    }
    const id = createExpense(
      {
        merchant: form.merchant.trim(),
        amount: Math.round(amount * 100) / 100,
        category: form.category as Category,
        date: form.date,
        description: form.description.trim() || "—",
        receipt: form.receipt || undefined,
      },
      submit,
    );
    // Reset so a later visit (this route stays mounted) starts fresh.
    setForm(EMPTY);
    setErrors({});
    toast(
      !submit
        ? `Saved ${id} as a draft.`
        : user.role === "owner"
          ? `${id} recorded and auto-approved.`
          : `${id} submitted. Your manager has been notified.`,
    );
    router.push("/expenses");
  }

  return (
    <>
      <PageHeader title="New expense" description="Add the details and a receipt, then send it for approval." />

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save(true);
        }}
        className="grid gap-4 lg:grid-cols-3"
      >
        <Card className="lg:col-span-2">
          <CardHeader title="Expense details" />
          <div className="grid gap-5 p-5 sm:grid-cols-2">
            <div className="sm:col-span-2" data-field="merchant">
              <Field label="Merchant" error={errors.merchant}>
                {(p) => (
                  <Input
                    {...p}
                    value={form.merchant}
                    onChange={(e) => set("merchant", e.target.value)}
                    placeholder="e.g. Harbor View Hotel"
                    autoComplete="off"
                  />
                )}
              </Field>
            </div>
            <div data-field="amount">
              <Field label="Amount (USD)" error={errors.amount}>
                {(p) => (
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-subtle">$</span>
                    <Input
                      {...p}
                      inputMode="decimal"
                      className="pl-7 tabular-nums"
                      value={form.amount}
                      onChange={(e) => set("amount", e.target.value.replace(/[^\d.]/g, ""))}
                      onBlur={() => validAmount && set("amount", amount.toFixed(2))}
                      placeholder="0.00"
                    />
                  </div>
                )}
              </Field>
            </div>
            <div data-field="date">
              <Field label="Date" error={errors.date}>
                {(p) => (
                  <Input {...p} type="date" max={TODAY} value={form.date} onChange={(e) => set("date", e.target.value)} />
                )}
              </Field>
            </div>

            <fieldset className="sm:col-span-2" data-field="category">
              <legend id={categoryLabelId} className="mb-1.5 text-sm font-medium text-fg">
                Category
              </legend>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={categoryLabelId}>
                {CATEGORIES.map((c) => {
                  const checked = form.category === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      onClick={() => set("category", c)}
                      className={cx(
                        "h-9 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium transition-colors",
                        checked
                          ? "border-brand bg-brand-soft text-brand-ink"
                          : "border-border-strong text-muted hover:border-subtle hover:text-fg",
                      )}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
              {errors.category && <p className="mt-1.5 text-xs font-medium text-critical-ink">{errors.category}</p>}
            </fieldset>

            <div className="sm:col-span-2" data-field="description">
              <Field label="Business reason" hint="What was it for? Approvers see this first." error={errors.description}>
                {(p) => (
                  <Textarea
                    {...p}
                    value={form.description}
                    onChange={(e) => set("description", e.target.value)}
                    placeholder="e.g. Dinner with the Acme team after the renewal meeting"
                  />
                )}
              </Field>
            </div>

            <div className="sm:col-span-2" data-field="receipt">
              <p id={receiptLabelId} className="mb-1.5 flex items-baseline justify-between text-sm font-medium text-fg">
                Receipt
                <span className="text-xs font-normal text-subtle">
                  {receiptRequired ? "Required for this amount" : "Optional"}
                </span>
              </p>
              {form.receipt ? (
                <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 px-4 py-3">
                  <IconFile size={20} className="text-muted" />
                  <span className="min-w-0 flex-1 truncate text-sm text-fg">{form.receipt}</span>
                  <Button variant="ghost" size="sm" onClick={() => set("receipt", "")} aria-label="Remove receipt">
                    <IconTrash size={15} /> Remove
                  </Button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    onFile(e.dataTransfer.files[0]);
                  }}
                  className={cx(
                    "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                    dragging ? "border-brand bg-brand-soft" : errors.receipt ? "border-critical" : "border-border-strong",
                  )}
                >
                  <span className="mb-2 grid size-10 place-items-center rounded-full bg-surface-2 text-muted">
                    <IconUpload size={18} />
                  </span>
                  <p className="text-sm text-fg">
                    Drag a file here or{" "}
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="cursor-pointer font-medium text-brand-ink underline-offset-2 hover:underline"
                      aria-describedby={receiptLabelId}
                    >
                      browse
                    </button>
                  </p>
                  <p className="mt-1 text-xs text-muted">PDF, JPG or PNG, up to 10 MB</p>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*,application/pdf"
                    className="sr-only"
                    tabIndex={-1}
                    aria-labelledby={receiptLabelId}
                    onChange={(e) => {
                      onFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </div>
              )}
              {errors.receipt && <p className="mt-1.5 text-xs font-medium text-critical-ink">{errors.receipt}</p>}
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="lg:sticky lg:top-24">
            <CardHeader title="Summary" />
            <dl className="space-y-3 p-5 text-sm">
              <Row label="Merchant" value={form.merchant.trim() || "—"} />
              <Row label="Category" value={form.category || "—"} />
              <Row label="Date" value={form.date ? formatDate(form.date) : "—"} />
              <div className="flex items-baseline justify-between border-t border-border pt-3">
                <dt className="text-muted">Total</dt>
                <dd className="text-xl font-semibold text-fg tabular-nums">
                  {validAmount ? formatCurrency(amount) : "$0.00"}
                </dd>
              </div>
            </dl>

            <div className="space-y-2 px-5 pb-5">
              <PolicyLine
                ok={!receiptRequired || !!form.receipt}
                text={
                  receiptRequired
                    ? form.receipt
                      ? "Receipt attached"
                      : `Receipt needed (over ${formatCurrency(settings.receiptRequiredOver, { whole: true })})`
                    : "No receipt needed under " + formatCurrency(settings.receiptRequiredOver, { whole: true })
                }
              />
              <PolicyLine
                ok
                info={ownerSignoff || user.role === "owner"}
                text={
                  user.role === "owner"
                    ? "Auto-approved — you're the owner"
                    : ownerSignoff
                      ? `Over ${formatCurrency(settings.approvalThreshold, { whole: true })}: manager + owner approval`
                      : "Manager approval only"
                }
              />
            </div>

            <div className="flex flex-col gap-2 border-t border-border p-5">
              <Button type="submit">Submit for approval</Button>
              <Button variant="secondary" onClick={() => save(false)}>
                Save as draft
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setForm(EMPTY);
                  setErrors({});
                  router.back();
                }}
              >
                Cancel
              </Button>
            </div>
          </Card>
        </div>
      </form>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="truncate text-right text-fg">{value}</dd>
    </div>
  );
}

function PolicyLine({ ok, info, text }: { ok: boolean; info?: boolean; text: string }) {
  const Icon = !ok ? IconAlert : info ? IconShield : IconCheckCircle;
  return (
    <p
      className={cx(
        "flex items-center gap-2 rounded-lg px-3 py-2 text-[13px]",
        !ok ? "bg-warning-soft text-warning-ink" : info ? "bg-info-soft text-info-ink" : "bg-good-soft text-good-ink",
      )}
    >
      <Icon size={15} className="shrink-0" />
      {text}
    </p>
  );
}
