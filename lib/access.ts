import type { AppState, Department, Expense, Role, User } from "./types";

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  employee: "Employee",
};

export type Feature = "approvals" | "team" | "analytics" | "policy" | "reimburse" | "invite" | "manageRoles";

const FEATURES: Record<Role, Feature[]> = {
  owner: ["approvals", "team", "analytics", "policy", "reimburse", "invite", "manageRoles"],
  manager: ["approvals", "team", "analytics", "invite"],
  employee: [],
};

export const can = (user: User, feature: Feature) => FEATURES[user.role].includes(feature);

/** People whose expenses this user may see (including themselves). */
export function visibleUserIds(user: User, users: User[]): Set<string> {
  if (user.role === "owner") return new Set(users.map((u) => u.id));
  if (user.role === "manager")
    return new Set(users.filter((u) => u.id === user.id || u.managerId === user.id).map((u) => u.id));
  return new Set([user.id]);
}

export function visibleExpenses(state: AppState, user: User) {
  const ids = visibleUserIds(user, state.users);
  return state.expenses.filter(
    (e) => ids.has(e.userId) && (e.status !== "draft" || e.userId === user.id),
  );
}

/** Departments whose budget this user is accountable for. */
export function scopedDepartments(user: User): Department[] | "all" {
  if (user.role === "owner") return "all";
  if (user.role === "manager") return [user.department];
  return [];
}

export function canApprove(user: User, expense: Expense, users: User[]) {
  if (expense.status !== "pending" || expense.userId === user.id) return false;
  const submitter = users.find((u) => u.id === expense.userId);
  // Owners give final sign-off on escalated expenses and review their direct reports.
  if (user.role === "owner") return expense.stage === "owner" || submitter?.managerId === user.id;
  if (user.role !== "manager" || expense.stage !== "manager") return false;
  return submitter?.managerId === user.id;
}

/** True when an approval needs a second, owner-level sign-off after the manager's. */
export function needsOwnerSignoff(
  expense: Pick<Expense, "amount" | "userId">,
  users: User[],
  threshold: number,
) {
  if (expense.amount <= threshold) return false;
  const submitter = users.find((u) => u.id === expense.userId);
  const manager = users.find((u) => u.id === submitter?.managerId);
  return submitter?.role !== "owner" && manager?.role !== "owner";
}

export function scopeLabel(user: User) {
  if (user.role === "owner") return "Company-wide";
  if (user.role === "manager") return `${user.department} team`;
  return "Your expenses";
}
