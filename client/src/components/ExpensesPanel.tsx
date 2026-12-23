import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { capitalize, date, money } from "../lib/format";
import { CATEGORIES, type Expense, type Page, type Summary, type Workspace } from "../lib/types";
import { ExpenseForm } from "./ExpenseForm";
import { Empty, ErrorText, StatusBadge } from "./ui";

export function ExpensesPanel({ workspace }: { workspace: Workspace }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canReview = workspace.role !== "member";
  const [showForm, setShowForm] = useState(false);
  const [filters, setFilters] = useState({ status: "", category: "", page: 1 });
  const base = `/workspaces/${workspace.id}/expenses`;

  const params = new URLSearchParams({ page: String(filters.page), limit: "10" });
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);

  const expenses = useQuery({
    queryKey: ["expenses", workspace.id, filters],
    queryFn: () => api<Page<Expense>>(`${base}?${params}`),
    placeholderData: keepPreviousData,
  });
  const summary = useQuery({ queryKey: ["summary", workspace.id], queryFn: () => api<Summary>(`${base}/summary`) });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["expenses", workspace.id] });
    qc.invalidateQueries({ queryKey: ["summary", workspace.id] });
  };
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "approve" | "reject" }) => {
      const note = decision === "reject" ? (window.prompt("Reason for rejecting (optional)") ?? undefined) : undefined;
      return api(`${base}/${id}/review`, { body: { decision, note } });
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`${base}/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });

  const fmt = (n: number) => money(n, workspace.currency);
  const s = summary.data?.byStatus;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        {(["pending", "approved", "rejected"] as const).map((k) => (
          <div key={k} className="card p-4">
            <p className="text-sm text-slate-500">{capitalize(k)}{workspace.role === "member" && " (yours)"}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{s ? fmt(s[k].total) : "—"}</p>
            <p className="text-xs text-slate-400">{s ? `${s[k].count} ${s[k].count === 1 ? "expense" : "expenses"}` : ""}</p>
          </div>
        ))}
      </div>

      {summary.data && summary.data.approvedByCategory.length > 0 && (
        <div className="card p-4">
          <p className="mb-3 text-sm font-medium">Approved spend by category</p>
          <div className="space-y-2">
            {summary.data.approvedByCategory.map((c) => {
              const max = summary.data!.approvedByCategory[0].total;
              return (
                <div key={c.category} className="grid grid-cols-[90px_1fr_auto] items-center gap-3 text-sm">
                  <span className="text-slate-600">{capitalize(c.category)}</span>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${(c.total / max) * 100}%` }} />
                  </div>
                  <span className="tabular-nums">{fmt(c.total)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select className="input w-auto" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })} aria-label="Filter by status">
          <option value="">All statuses</option>
          {(["pending", "approved", "rejected"] as const).map((v) => <option key={v} value={v}>{capitalize(v)}</option>)}
        </select>
        <select className="input w-auto" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })} aria-label="Filter by category">
          <option value="">All categories</option>
          {CATEGORIES.map((v) => <option key={v} value={v}>{capitalize(v)}</option>)}
        </select>
        <div className="flex-1" />
        {!showForm && <button className="btn-primary" onClick={() => setShowForm(true)}>+ New expense</button>}
      </div>

      {showForm && <ExpenseForm workspaceId={workspace.id} currency={workspace.currency} onDone={() => setShowForm(false)} />}
      <ErrorText error={expenses.error ?? review.error ?? remove.error} />

      {expenses.data?.total === 0 ? (
        <Empty title="No expenses here yet">Submit one to get started.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Expense</th>
                <th className="px-4 py-3 font-medium">Submitted by</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.data?.items.map((e) => {
                const mine = e.submittedBy.id === user?.id;
                return (
                  <tr key={e.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium">{e.title}</p>
                      <p className="text-xs text-slate-500">{capitalize(e.category)}{e.notes && ` · ${e.notes}`}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{mine ? "You" : e.submittedBy.name}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{date(e.spentAt)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{fmt(e.amount)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={e.status} />
                      {e.reviewedBy && <p className="mt-1 text-xs text-slate-500">by {e.reviewedBy.name}{e.reviewNote && `: “${e.reviewNote}”`}</p>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {canReview && !mine && e.status === "pending" && (
                        <>
                          <button className="btn-ghost text-emerald-700" disabled={review.isPending} onClick={() => review.mutate({ id: e.id, decision: "approve" })}>Approve</button>
                          <button className="btn-danger" disabled={review.isPending} onClick={() => review.mutate({ id: e.id, decision: "reject" })}>Reject</button>
                        </>
                      )}
                      {((mine && e.status === "pending") || workspace.role === "admin") && (
                        <button className="btn-ghost text-slate-500" disabled={remove.isPending} onClick={() => remove.mutate(e.id)}>Delete</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {expenses.data && expenses.data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
              <span className="text-slate-500">Page {expenses.data.page} of {expenses.data.totalPages}</span>
              <div className="flex gap-2">
                <button className="btn-ghost" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</button>
                <button className="btn-ghost" disabled={filters.page >= expenses.data.totalPages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
