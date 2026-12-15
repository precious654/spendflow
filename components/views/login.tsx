"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ROLE_LABEL } from "@/lib/access";
import { DEMO_ACCOUNTS } from "@/lib/data";
import { switchUser, useAppState } from "@/lib/store";
import { IconArrowRight, LogoMark } from "../icons";
import { Avatar } from "../ui";

export function LoginView() {
  const router = useRouter();
  const { users, settings } = useAppState();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5 font-semibold tracking-tight text-fg">
        <LogoMark size={32} /> SpendFlow
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight text-fg">Sign in to {settings.companyName}</h1>
        <p className="mt-1 text-sm text-muted">
          This is a demo. Pick an account to explore SpendFlow from that role — you can switch any time from the
          account menu.
        </p>

        <ul className="mt-6 space-y-2.5">
          {DEMO_ACCOUNTS.map((a) => {
            const u = users.find((x) => x.id === a.id);
            if (!u) return null;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => {
                    switchUser(u.id);
                    router.push("/dashboard");
                  }}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border p-3.5 text-left transition-colors hover:border-brand hover:bg-brand-soft/40"
                >
                  <Avatar name={u.name} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="font-medium text-fg">{u.name}</span>
                      <span className="rounded-full bg-brand-soft px-2 py-px text-[11px] font-medium text-brand-ink">
                        {ROLE_LABEL[u.role]}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[13px] text-muted">{a.blurb}</span>
                  </span>
                  <IconArrowRight size={16} className="shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-6 text-xs text-muted">All data is fictional and stored only in this browser.</p>
    </div>
  );
}
