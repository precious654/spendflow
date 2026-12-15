"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { can, canApprove, ROLE_LABEL, type Feature } from "@/lib/access";
import { DEMO_ACCOUNTS } from "@/lib/data";
import { switchUser, toast, useAppState, useCurrentUser } from "@/lib/store";
import { setTheme, useResolvedTheme } from "@/lib/theme";
import {
  IconChart,
  IconCheck,
  IconCheckCircle,
  IconChevronDown,
  IconDashboard,
  IconLogout,
  IconMenu,
  IconMoon,
  IconPlus,
  IconReceipt,
  IconSettings,
  IconSun,
  IconUsers,
  IconX,
  LogoMark,
} from "./icons";
import { Toaster } from "./toaster";
import { Avatar, buttonClass, cx, useTransientState, type Icon } from "./ui";

interface NavItem {
  href: string;
  label: string;
  icon: Icon;
  feature?: Feature;
}

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: IconDashboard },
  { href: "/expenses", label: "Expenses", icon: IconReceipt },
  { href: "/approvals", label: "Approvals", icon: IconCheckCircle, feature: "approvals" },
  { href: "/team", label: "Team", icon: IconUsers, feature: "team" },
  { href: "/analytics", label: "Analytics", icon: IconChart, feature: "analytics" },
  { href: "/settings", label: "Settings", icon: IconSettings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useTransientState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, setMobileOpen]);

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-brand px-3 py-2 text-brand-fg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border bg-surface lg:block">
        <Sidebar />
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            id="mobile-nav"
            className="absolute inset-y-0 left-0 w-72 max-w-[85%] border-r border-border bg-surface shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute top-4 right-3 grid size-8 cursor-pointer place-items-center rounded-lg text-muted hover:bg-surface-2"
            >
              <IconX size={18} />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <Topbar onOpenMenu={() => setMobileOpen(true)} menuOpen={mobileOpen} />
        <main id="main" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
      <Toaster />
    </div>
  );
}

function useApprovalCount() {
  const state = useAppState();
  const user = useCurrentUser();
  return state.expenses.filter((e) => canApprove(user, e, state.users)).length;
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const user = useCurrentUser();
  const { settings } = useAppState();
  const approvals = useApprovalCount();
  const items = NAV.filter((n) => !n.feature || can(user, n.feature));

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <LogoMark />
        <div className="leading-tight">
          <p className="font-semibold tracking-tight text-fg">SpendFlow</p>
          <p className="text-xs text-muted">{settings.companyName}</p>
        </div>
      </div>

      <div className="px-4 pt-2 pb-4">
        <Link
          href="/expenses/new"
          onNavigate={onNavigate}
          className={buttonClass("primary", "md", "w-full")}
        >
          <IconPlus size={17} />
          New expense
        </Link>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (pathname.startsWith(`${item.href}/`) && item.href !== "/expenses") ||
            (item.href === "/expenses" && pathname === "/expenses");
          const Icon = item.icon;
          const label = item.href === "/expenses" && user.role === "employee" ? "My expenses" : item.label;
          return (
            <Link
              key={item.href}
              href={item.href}
              onNavigate={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                active ? "bg-brand-soft text-brand-ink" : "text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              <Icon size={18} />
              <span className="flex-1">{label}</span>
              {item.href === "/approvals" && approvals > 0 && (
                <span
                  className="rounded-full bg-brand px-1.5 py-px text-[11px] font-semibold text-brand-fg tabular-nums"
                  aria-label={`${approvals} waiting`}
                >
                  {approvals}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} size={36} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-fg">{user.name}</p>
            <p className="truncate text-xs text-muted">
              {ROLE_LABEL[user.role]} · {user.department}
            </p>
          </div>
          <Link
            href="/login"
            onNavigate={onNavigate}
            aria-label="Sign out"
            title="Sign out"
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
          >
            <IconLogout size={17} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function Topbar({ onOpenMenu, menuOpen }: { onOpenMenu: () => void; menuOpen: boolean }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-surface/85 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open navigation"
        aria-expanded={menuOpen}
        aria-controls="mobile-nav"
        className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted hover:bg-surface-2 lg:hidden"
      >
        <IconMenu size={20} />
      </button>
      <Link href="/dashboard" className="flex items-center gap-2 lg:hidden" aria-label="SpendFlow home">
        <LogoMark size={26} />
      </Link>
      <div className="flex-1" />
      <ThemeToggle />
      <AccountMenu />
    </header>
  );
}

function ThemeToggle() {
  const resolved = useResolvedTheme();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
    >
      {resolved === "dark" ? <IconSun size={18} /> : <IconMoon size={18} />}
    </button>
  );
}

function AccountMenu() {
  const [open, setOpen] = useTransientState(false);
  const ref = useRef<HTMLDivElement>(null);
  const user = useCurrentUser();
  const { users } = useAppState();
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="true"
        className="flex h-10 cursor-pointer items-center gap-2 rounded-lg pr-2 pl-1 hover:bg-surface-2"
      >
        <Avatar name={user.name} size={30} />
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium text-fg">{user.name.split(" ")[0]}</span>
          <span className="block text-[11px] text-muted">{ROLE_LABEL[user.role]}</span>
        </span>
        <IconChevronDown size={16} className="text-muted" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-border bg-surface shadow-xl">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-medium text-fg">{user.name}</p>
            <p className="text-xs text-muted">{user.email}</p>
          </div>
          <div className="p-2">
            <p className="px-2 pt-1 pb-2 text-[11px] font-semibold tracking-wide text-subtle uppercase">
              Switch demo account
            </p>
            <ul>
              {DEMO_ACCOUNTS.map((a) => {
                const u = users.find((x) => x.id === a.id);
                if (!u) return null;
                const current = u.id === user.id;
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        if (current) return;
                        switchUser(u.id);
                        toast(`Now viewing as ${u.name} (${ROLE_LABEL[u.role]})`, "info");
                        router.push("/dashboard");
                      }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-2"
                    >
                      <Avatar name={u.name} size={28} />
                      <span className="flex-1 leading-tight">
                        <span className="block text-sm text-fg">{u.name}</span>
                        <span className="block text-xs text-muted">{ROLE_LABEL[u.role]}</span>
                      </span>
                      {current && <IconCheck size={16} className="text-brand" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="border-t border-border p-2">
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-fg hover:bg-surface-2"
            >
              <IconSettings size={16} className="text-muted" /> Settings
            </Link>
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-fg hover:bg-surface-2"
            >
              <IconLogout size={16} className="text-muted" /> Sign out
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
