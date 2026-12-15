"use client";

import { useState } from "react";
import { can, ROLE_LABEL } from "@/lib/access";
import { formatCurrency } from "@/lib/format";
import { resetDemo, toast, updateProfile, updateSettings, useAppState, useCurrentUser } from "@/lib/store";
import { setTheme, useTheme, type ThemePref } from "@/lib/theme";
import { DEPARTMENTS, type Settings } from "@/lib/types";
import { Dialog } from "../dialog";
import { IconMonitor, IconMoon, IconRefresh, IconSun } from "../icons";
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Toggle, cx, useTransientState } from "../ui";

export function SettingsView() {
  const user = useCurrentUser();
  const { settings: s } = useAppState();
  // Remount the edit forms when their saved values change (e.g. after hydration
  // swaps in the browser's saved state, or a reset), so drafts never go stale.
  const policyKey = JSON.stringify([s.companyName, s.approvalThreshold, s.receiptRequiredOver, s.monthlyBudgets]);
  return (
    <>
      <PageHeader title="Settings" description="Your profile, preferences and — for owners — company policy." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <ProfileCard key={`${user.id}|${user.name}|${user.title}`} />
          {can(user, "policy") && <PolicyCard key={policyKey} />}
        </div>
        <div className="space-y-4">
          <AppearanceCard />
          <NotificationsCard />
          <DemoCard />
        </div>
      </div>
    </>
  );
}

function ProfileCard() {
  const user = useCurrentUser();
  const [name, setName] = useState(user.name);
  const [title, setTitle] = useState(user.title);
  const [error, setError] = useState<string>();
  const dirty = name !== user.name || title !== user.title;
  return (
    <Card>
      <CardHeader
        title="Profile"
        description="How you appear to approvers and teammates."
        action={<Badge tone="brand">{ROLE_LABEL[user.role]}</Badge>}
      />
      <form
        className="grid gap-4 p-5 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) {
            setError("Your name can't be empty.");
            return;
          }
          updateProfile({ name: name.trim(), title: title.trim() });
          toast("Profile saved.");
        }}
      >
        <Field label="Full name" error={error}>
          {(p) => (
            <Input
              {...p}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(undefined);
              }}
            />
          )}
        </Field>
        <Field label="Job title">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="Email" hint="Managed by your company admin.">
          {(p) => <Input {...p} value={user.email} disabled readOnly />}
        </Field>
        <Field label="Department">{(p) => <Input {...p} value={user.department} disabled readOnly />}</Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button
            variant="ghost"
            disabled={!dirty}
            onClick={() => {
              setName(user.name);
              setTitle(user.title);
            }}
          >
            Discard
          </Button>
          <Button type="submit" disabled={!dirty}>
            Save changes
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PolicyCard() {
  const { settings } = useAppState();
  const [draft, setDraft] = useState<Settings>(settings);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const num = (v: string) => (v === "" ? 0 : Math.max(0, Math.round(Number(v.replace(/[^\d]/g, "")))));

  const save = () => {
    const e: Record<string, string> = {};
    if (!draft.companyName.trim()) e.companyName = "Enter a company name.";
    if (draft.approvalThreshold < 1) e.approvalThreshold = "Set a threshold of at least $1.";
    setErrors(e);
    if (Object.keys(e).length) return;
    updateSettings({ ...draft, companyName: draft.companyName.trim() });
    toast("Company policy updated.");
  };

  return (
    <Card>
      <CardHeader title="Company policy" description="Applies to every new submission and approval." action={<Badge>Owner only</Badge>} />
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Company name" error={errors.companyName}>
            {(p) => <Input {...p} value={draft.companyName} onChange={(e) => setDraft({ ...draft, companyName: e.target.value })} />}
          </Field>
        </div>
        <Field
          label="Owner sign-off above"
          hint="Expenses over this need your approval after the manager's."
          error={errors.approvalThreshold}
        >
          {(p) => (
            <MoneyInput {...p} value={draft.approvalThreshold} onChange={(v) => setDraft({ ...draft, approvalThreshold: num(v) })} />
          )}
        </Field>
        <Field label="Receipt required above" hint="Submissions over this must attach a receipt.">
          {(p) => (
            <MoneyInput {...p} value={draft.receiptRequiredOver} onChange={(v) => setDraft({ ...draft, receiptRequiredOver: num(v) })} />
          )}
        </Field>
      </div>
      <div className="border-t border-border p-5">
        <h3 className="text-sm font-semibold text-fg">Monthly budgets</h3>
        <p className="mb-4 text-[13px] text-muted">
          Total {formatCurrency(DEPARTMENTS.reduce((s, d) => s + draft.monthlyBudgets[d], 0), { whole: true })} per month
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {DEPARTMENTS.map((d) => (
            <Field key={d} label={d}>
              {(p) => (
                <MoneyInput
                  {...p}
                  value={draft.monthlyBudgets[d]}
                  onChange={(v) => setDraft({ ...draft, monthlyBudgets: { ...draft.monthlyBudgets, [d]: num(v) } })}
                />
              )}
            </Field>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-border px-5 py-3.5">
        <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(settings)}>
          Discard
        </Button>
        <Button disabled={!dirty} onClick={save}>
          Save policy
        </Button>
      </div>
    </Card>
  );
}

function MoneyInput({
  value,
  onChange,
  ...p
}: { value: number; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-subtle">$</span>
      <Input {...p} inputMode="numeric" className="pl-7 tabular-nums" value={value.toLocaleString("en-US")} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function AppearanceCard() {
  const theme = useTheme();
  const options: { value: ThemePref; label: string; icon: typeof IconSun }[] = [
    { value: "light", label: "Light", icon: IconSun },
    { value: "dark", label: "Dark", icon: IconMoon },
    { value: "system", label: "System", icon: IconMonitor },
  ];
  return (
    <Card>
      <CardHeader title="Appearance" />
      <div className="grid grid-cols-3 gap-2 p-5" role="radiogroup" aria-label="Theme">
        {options.map((o) => {
          const Icon = o.icon;
          const active = theme === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(o.value)}
              className={cx(
                "flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-[13px] font-medium transition-colors",
                active ? "border-brand bg-brand-soft text-brand-ink" : "border-border text-muted hover:text-fg",
              )}
            >
              <Icon size={18} />
              {o.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function NotificationsCard() {
  const { settings } = useAppState();
  return (
    <Card>
      <CardHeader title="Email notifications" />
      <div className="divide-y divide-border px-5 pb-2">
        <Toggle
          label="New submissions"
          description="When someone you approve for submits an expense."
          checked={settings.notifyOnSubmit}
          onChange={(v) => updateSettings({ notifyOnSubmit: v })}
        />
        <Toggle
          label="Decisions"
          description="When your expense is approved, rejected or paid."
          checked={settings.notifyOnDecision}
          onChange={(v) => updateSettings({ notifyOnDecision: v })}
        />
        <Toggle
          label="Weekly digest"
          description="A Monday summary of spend and pending items."
          checked={settings.weeklyDigest}
          onChange={(v) => updateSettings({ weeklyDigest: v })}
        />
      </div>
    </Card>
  );
}

function DemoCard() {
  const [confirming, setConfirming] = useTransientState(false);
  return (
    <Card>
      <CardHeader title="Demo data" description="Everything you change is saved in this browser only." />
      <div className="p-5 pt-3">
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          <IconRefresh size={16} /> Reset demo data
        </Button>
      </div>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        size="sm"
        title="Reset demo data?"
        description="Restores the original expenses, team and policy. This can't be undone."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemo();
                setConfirming(false);
                toast("Demo data restored.");
              }}
            >
              Reset
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">Your theme preference is kept.</p>
      </Dialog>
    </Card>
  );
}
