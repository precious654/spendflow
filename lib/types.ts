export type Role = "owner" | "manager" | "employee";

export const DEPARTMENTS = ["Engineering", "Sales", "Marketing", "Operations"] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const CATEGORIES = [
  "Travel",
  "Meals",
  "Software",
  "Equipment",
  "Office",
  "Training",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export type ExpenseStatus = "draft" | "pending" | "approved" | "rejected" | "reimbursed";

/** Which approver an expense is waiting on while pending. */
export type ApprovalStage = "manager" | "owner";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  title: string;
  department: Department;
  managerId?: string;
  status: "active" | "invited";
  joinedAt: string;
}

export type HistoryAction = "submitted" | "approved" | "rejected" | "reimbursed" | "escalated";

export interface HistoryEvent {
  id: string;
  actorId: string;
  action: HistoryAction;
  comment?: string;
  at: string;
}

export interface Expense {
  id: string;
  userId: string;
  merchant: string;
  amount: number;
  category: Category;
  date: string; // YYYY-MM-DD
  description: string;
  status: ExpenseStatus;
  stage?: ApprovalStage;
  receipt?: string;
  history: HistoryEvent[];
}

export interface Settings {
  companyName: string;
  /** Expenses above this amount need owner sign-off after the manager. */
  approvalThreshold: number;
  /** Receipts are required above this amount. */
  receiptRequiredOver: number;
  monthlyBudgets: Record<Department, number>;
  notifyOnSubmit: boolean;
  notifyOnDecision: boolean;
  weeklyDigest: boolean;
}

export interface AppState {
  users: User[];
  expenses: Expense[];
  settings: Settings;
  currentUserId: string;
}
