export type Role = "admin" | "manager" | "member";
export type ExpenseStatus = "pending" | "approved" | "rejected";
export const CATEGORIES = ["travel", "meals", "software", "hardware", "office", "training", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export type User = { id: string; name: string; email: string };

export type WorkspaceSummary = { id: string; name: string; currency: string; memberCount: number; role: Role };
export type Workspace = {
  id: string;
  name: string;
  currency: string;
  role: Role;
  members: { user: User; role: Role }[];
};

export type Expense = {
  id: string;
  title: string;
  amount: number;
  category: Category;
  spentAt: string;
  notes?: string;
  status: ExpenseStatus;
  submittedBy: User;
  reviewedBy?: User;
  reviewedAt?: string;
  reviewNote?: string;
};

export type Page<T> = { items: T[]; page: number; limit: number; total: number; totalPages: number };

export type Summary = {
  currency: string;
  byStatus: Record<ExpenseStatus, { total: number; count: number }>;
  approvedByCategory: { category: Category; total: number; count: number }[];
};
