import type { ReactNode } from "react";
import type { ExpenseStatus, Role } from "../lib/types";
import { capitalize } from "../lib/format";

const statusStyles: Record<ExpenseStatus, string> = {
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  rejected: "bg-rose-50 text-rose-700 ring-rose-600/20",
};
const roleStyles: Record<Role, string> = {
  admin: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  manager: "bg-sky-50 text-sky-700 ring-sky-600/20",
  member: "bg-slate-100 text-slate-700 ring-slate-500/20",
};

function Pill({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}>
      {children}
    </span>
  );
}

export const StatusBadge = ({ status }: { status: ExpenseStatus }) => (
  <Pill className={statusStyles[status]}>{capitalize(status)}</Pill>
);
export const RoleBadge = ({ role }: { role: Role }) => <Pill className={roleStyles[role]}>{capitalize(role)}</Pill>;

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : "Something went wrong";
  return <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{message}</p>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="text-sm text-slate-500">{children}</div>}
    </div>
  );
}
