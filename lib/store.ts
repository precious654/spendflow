"use client";

import { useSyncExternalStore } from "react";
import { createSeedState } from "./data";
import { needsOwnerSignoff } from "./access";
import type {
  AppState,
  Category,
  Department,
  Expense,
  HistoryEvent,
  Role,
  Settings,
  User,
} from "./types";

/*
 * A tiny client store persisted to localStorage.
 *
 * The server (and the first client render during hydration) always sees the
 * deterministic seed, so markup matches. useSyncExternalStore then swaps in
 * the browser's saved state right after hydration.
 */

const STORAGE_KEY = "spendflow:state:v1";
const SEED = createSeedState();

let state: AppState = SEED;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...SEED, ...(JSON.parse(raw) as Partial<AppState>) };
  } catch {
    // Corrupt or unavailable storage: fall back to the seed.
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    try {
      state = e.newValue ? { ...SEED, ...(JSON.parse(e.newValue) as Partial<AppState>) } : SEED;
      emit();
    } catch {}
  });
}

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  load();
  return state;
}

const getServerSnapshot = () => SEED;

function setState(update: (s: AppState) => AppState) {
  state = update(state);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
  emit();
}

export function useAppState() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useCurrentUser(): User {
  const s = useAppState();
  return s.users.find((u) => u.id === s.currentUserId) ?? s.users[0];
}

/* ------------------------------------------------------------------ */
/* Actions                                                            */
/* ------------------------------------------------------------------ */

const now = () => new Date().toISOString();
const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const event = (actorId: string, action: HistoryEvent["action"], comment?: string): HistoryEvent => ({
  id: uid(),
  actorId,
  action,
  at: now(),
  comment: comment?.trim() || undefined,
});

function nextExpenseId(expenses: Expense[]) {
  const max = expenses.reduce((m, e) => Math.max(m, Number(e.id.split("-")[1]) || 0), 1000);
  return `EXP-${max + 1}`;
}

function patchExpense(id: string, patch: (e: Expense) => Expense) {
  setState((s) => ({ ...s, expenses: s.expenses.map((e) => (e.id === id ? patch(e) : e)) }));
}

export interface ExpenseInput {
  merchant: string;
  amount: number;
  category: Category;
  date: string;
  description: string;
  receipt?: string;
}

/** Saves an expense as a draft or submits it. Returns the new id. */
export function createExpense(input: ExpenseInput, submit: boolean): string {
  let id = "";
  setState((s) => {
    id = nextExpenseId(s.expenses);
    const actor = s.users.find((u) => u.id === s.currentUserId)!;
    const base: Expense = { ...input, id, userId: actor.id, status: "draft", history: [] };
    const expense = submit ? submitted(base, actor) : base;
    return { ...s, expenses: [expense, ...s.expenses] };
  });
  return id;
}

function submitted(e: Expense, actor: User): Expense {
  // Owners have no approver above them: their expenses are approved on submit.
  if (actor.role === "owner")
    return {
      ...e,
      status: "approved",
      stage: undefined,
      history: [...e.history, event(actor.id, "submitted"), event(actor.id, "approved", "Auto-approved (owner).")],
    };
  return { ...e, status: "pending", stage: "manager", history: [...e.history, event(actor.id, "submitted")] };
}

export function submitDraft(id: string) {
  setState((s) => {
    const actor = s.users.find((u) => u.id === s.currentUserId)!;
    return {
      ...s,
      expenses: s.expenses.map((e) => (e.id === id && e.status === "draft" ? submitted(e, actor) : e)),
    };
  });
}

export function deleteExpense(id: string) {
  setState((s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== id) }));
}

export function approveExpense(id: string, comment?: string) {
  const s = state;
  const actor = s.users.find((u) => u.id === s.currentUserId)!;
  patchExpense(id, (e) => {
    if (
      e.stage === "manager" &&
      actor.role !== "owner" &&
      needsOwnerSignoff(e, s.users, s.settings.approvalThreshold)
    ) {
      return { ...e, stage: "owner", history: [...e.history, event(actor.id, "escalated", comment)] };
    }
    return { ...e, status: "approved", stage: undefined, history: [...e.history, event(actor.id, "approved", comment)] };
  });
}

export function rejectExpense(id: string, reason: string) {
  const actorId = state.currentUserId;
  patchExpense(id, (e) => ({
    ...e,
    status: "rejected",
    stage: undefined,
    history: [...e.history, event(actorId, "rejected", reason)],
  }));
}

export function markReimbursed(ids: string[]) {
  const actorId = state.currentUserId;
  const set = new Set(ids);
  setState((s) => ({
    ...s,
    expenses: s.expenses.map((e) =>
      set.has(e.id) && e.status === "approved"
        ? { ...e, status: "reimbursed", history: [...e.history, event(actorId, "reimbursed")] }
        : e,
    ),
  }));
}

export function switchUser(id: string) {
  setState((s) => ({ ...s, currentUserId: id }));
}

export interface InviteInput {
  name: string;
  email: string;
  role: Exclude<Role, "owner">;
  department: Department;
  title: string;
  managerId?: string;
}

export function inviteUser(input: InviteInput) {
  setState((s) => {
    const owner = s.users.find((u) => u.role === "owner");
    const manager =
      input.managerId ??
      (input.role === "manager"
        ? owner?.id
        : s.users.find((u) => u.role === "manager" && u.department === input.department)?.id ?? owner?.id);
    const user: User = {
      ...input,
      id: `u-${uid().slice(0, 8)}`,
      managerId: manager,
      status: "invited",
      joinedAt: now().slice(0, 10),
    };
    return { ...s, users: [...s.users, user] };
  });
}

export function changeRole(userId: string, role: Exclude<Role, "owner">) {
  setState((s) => {
    const owner = s.users.find((u) => u.role === "owner");
    return {
      ...s,
      users: s.users.map((u) => {
        if (u.id === userId) {
          return { ...u, role, managerId: role === "manager" ? owner?.id : u.managerId };
        }
        // Reports of a demoted manager move up to the owner.
        if (role === "employee" && u.managerId === userId) return { ...u, managerId: owner?.id };
        return u;
      }),
    };
  });
}

export function removeUser(userId: string) {
  setState((s) => {
    const owner = s.users.find((u) => u.role === "owner");
    return {
      ...s,
      users: s.users
        .filter((u) => u.id !== userId)
        .map((u) => (u.managerId === userId ? { ...u, managerId: owner?.id } : u)),
    };
  });
}

export function updateProfile(patch: Pick<User, "name" | "title">) {
  setState((s) => ({
    ...s,
    users: s.users.map((u) => (u.id === s.currentUserId ? { ...u, ...patch } : u)),
  }));
}

export function updateSettings(patch: Partial<Settings>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
}

export function resetDemo() {
  const currentUserId = state.currentUserId;
  setState(() => ({ ...createSeedState(), currentUserId }));
}

/* ------------------------------------------------------------------ */
/* Toasts                                                             */
/* ------------------------------------------------------------------ */

export interface Toast {
  id: string;
  message: string;
  tone: "success" | "error" | "info";
}

let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
const EMPTY: Toast[] = [];

export function toast(message: string, tone: Toast["tone"] = "success") {
  const t = { id: uid(), message, tone };
  toasts = [...toasts, t];
  toastListeners.forEach((l) => l());
  setTimeout(() => dismissToast(t.id), 4000);
}

export function dismissToast(id: string) {
  toasts = toasts.filter((t) => t.id !== id);
  toastListeners.forEach((l) => l());
}

export function useToasts() {
  return useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toasts,
    () => EMPTY,
  );
}
