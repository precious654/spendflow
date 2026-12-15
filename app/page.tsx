import Link from "next/link";
import {
  IconArrowRight,
  IconBolt,
  IconChart,
  IconCheckCircle,
  IconReceipt,
  IconShield,
  IconUsers,
  LogoMark,
} from "@/components/icons";

const FEATURES = [
  {
    icon: IconReceipt,
    title: "Submit in seconds",
    body: "Amount, category, receipt — done. Policy checks run as you type, so nothing bounces back for a missing field.",
  },
  {
    icon: IconCheckCircle,
    title: "Approvals that move",
    body: "Managers approve in bulk. Big tickets route to the owner automatically, with a full activity trail on every expense.",
  },
  {
    icon: IconChart,
    title: "Spend you can see",
    body: "Monthly trends, category breakdowns and budget meters per department — with a table view for every chart.",
  },
  {
    icon: IconUsers,
    title: "Teams and roles",
    body: "Owners, managers and employees each get a workspace that fits their job. Invite people and set approvers in a click.",
  },
];

const ROLES = [
  {
    role: "Owner",
    points: ["Company-wide dashboard and analytics", "Final sign-off above your threshold", "Set budgets, policy and roles", "Mark approved expenses as reimbursed"],
  },
  {
    role: "Manager",
    points: ["A queue of your team's submissions", "Approve or reject with a comment", "Track your department's budget", "Invite people to your team"],
  },
  {
    role: "Employee",
    points: ["Submit expenses with receipts", "Save drafts and finish later", "See exactly where each one stands", "Know when you'll be paid back"],
  },
];

export default function Home() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-fg">
          <LogoMark /> SpendFlow
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-2">
          <a href="#features" className="hidden rounded-lg px-3 py-2 text-sm text-muted hover:text-fg sm:block">
            Features
          </a>
          <a href="#roles" className="hidden rounded-lg px-3 py-2 text-sm text-muted hover:text-fg sm:block">
            Roles
          </a>
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-medium text-fg hover:bg-surface-2"
          >
            Sign in
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pt-14 pb-16 text-center sm:px-6 sm:pt-20">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
            <IconBolt size={14} className="text-brand" /> Expense management for growing teams
          </p>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance text-fg sm:text-6xl">
            Expenses in, approvals out, <span className="text-brand">spending in view.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-pretty text-muted">
            SpendFlow gives employees a fast way to submit, managers a clear queue to approve, and owners a live picture of
            where the money goes.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-brand-fg shadow-sm hover:bg-brand-hover"
            >
              Try the live demo <IconArrowRight size={16} />
            </Link>
            <a
              href="#features"
              className="inline-flex h-11 items-center rounded-lg border border-border-strong bg-surface px-5 text-sm font-medium text-fg hover:bg-surface-2"
            >
              See how it works
            </a>
          </div>

          <ProductPreview />
        </section>

        <section id="features" className="border-t border-border bg-surface py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="max-w-xl text-3xl font-semibold tracking-tight text-fg">
              Everything between the receipt and the reimbursement
            </h2>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div key={title}>
                  <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                    <Icon size={20} />
                  </span>
                  <h3 className="mt-4 font-semibold text-fg">{title}</h3>
                  <p className="mt-1.5 text-sm text-muted">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="roles" className="py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-3xl font-semibold tracking-tight text-fg">One app, three views</h2>
            <p className="mt-2 max-w-xl text-muted">Everyone sees what they need — and nothing they shouldn’t.</p>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {ROLES.map((r) => (
                <div key={r.role} className="rounded-2xl border border-border bg-surface p-6">
                  <h3 className="font-semibold text-fg">{r.role}</h3>
                  <ul className="mt-4 space-y-2.5">
                    {r.points.map((p) => (
                      <li key={p} className="flex gap-2 text-sm text-muted">
                        <IconCheckCircle size={17} className="mt-px shrink-0 text-good-ink" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-20 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-2xl bg-brand px-8 py-10 text-brand-fg sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">See it with real-looking data</h2>
              <p className="mt-1 opacity-85">Switch between owner, manager and employee at any time.</p>
            </div>
            <Link
              href="/login"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-surface px-5 text-sm font-medium text-fg hover:bg-surface-2"
            >
              Open the demo <IconArrowRight size={16} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-sm text-muted sm:px-6">
          <span className="flex items-center gap-2">
            <IconShield size={16} /> Demo app — data stays in your browser.
          </span>
          <span>SpendFlow</span>
        </div>
      </footer>
    </div>
  );
}

/** A static, decorative miniature of the dashboard. */
function ProductPreview() {
  const bars = [62, 74, 58, 81, 69, 44];
  const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return (
    <div aria-hidden="true" className="mx-auto mt-14 max-w-4xl rounded-2xl border border-border bg-surface p-3 text-left shadow-2xl shadow-black/5">
      <div className="rounded-xl border border-border bg-bg p-4 sm:p-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Spend this month", "$14,280"],
            ["Waiting on you", "7"],
            ["To reimburse", "$5,912"],
            ["Budget used", "54%"],
          ].map(([l, v]) => (
            <div key={l} className="rounded-lg border border-border bg-surface p-3">
              <p className="text-[11px] text-muted">{l}</p>
              <p className="mt-1 text-lg font-semibold text-fg">{v}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface p-4 sm:col-span-2">
            <p className="text-xs font-medium text-fg">Monthly spend</p>
            <div className="mt-3 flex h-32 items-end gap-3 border-b border-border-strong">
              {bars.map((h, i) => (
                <div key={i} className="flex flex-1 justify-center">
                  <div className="w-1/2 max-w-6 rounded-t-[4px]" style={{ height: `${h * 1.4}px`, background: "var(--series-1)" }} />
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex gap-3">
              {months.map((m) => (
                <span key={m} className="flex-1 text-center text-[10px] text-subtle">
                  {m}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-2.5 rounded-lg border border-border bg-surface p-4">
            <p className="text-xs font-medium text-fg">Waiting on you</p>
            {[
              ["Harbor View Hotel", "$642.10"],
              ["CloudForge", "$219.00"],
              ["Saffron Table", "$88.40"],
            ].map(([m, a]) => (
              <div key={m} className="flex items-center justify-between text-[11px]">
                <span className="text-fg">{m}</span>
                <span className="text-muted">{a}</span>
              </div>
            ))}
            <div className="flex gap-1.5 pt-1">
              <span className="rounded-md bg-good-soft px-2 py-0.5 text-[10px] font-medium text-good-ink">Approve</span>
              <span className="rounded-md bg-critical-soft px-2 py-0.5 text-[10px] font-medium text-critical-ink">Reject</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
