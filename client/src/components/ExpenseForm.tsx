import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { capitalize } from "../lib/format";
import { CATEGORIES, type Category } from "../lib/types";
import { ErrorText } from "./ui";

export function ExpenseForm({ workspaceId, currency, onDone }: { workspaceId: string; currency: string; onDone: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    title: "",
    amount: "",
    category: "travel" as Category,
    spentAt: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  const save = useMutation({
    mutationFn: () =>
      api(`/workspaces/${workspaceId}/expenses`, {
        body: {
          ...form,
          amount: Math.round(Number(form.amount) * 100),
          notes: form.notes || undefined,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses", workspaceId] });
      qc.invalidateQueries({ queryKey: ["summary", workspaceId] });
      onDone();
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={onSubmit} className="card grid gap-4 p-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="title">What was it for?</label>
        <input id="title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
      </div>
      <div>
        <label className="label" htmlFor="amount">Amount ({currency})</label>
        <input
          id="amount"
          type="number"
          min="0.01"
          step="0.01"
          className="input"
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
          required
        />
      </div>
      <div>
        <label className="label" htmlFor="category">Category</label>
        <select
          id="category"
          className="input"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{capitalize(c)}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="spentAt">Date</label>
        <input id="spentAt" type="date" className="input" value={form.spentAt} onChange={(e) => setForm({ ...form, spentAt: e.target.value })} required />
      </div>
      <div>
        <label className="label" htmlFor="notes">Notes</label>
        <input id="notes" className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </div>
      <div className="sm:col-span-2"><ErrorText error={save.error} /></div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" className="btn-ghost" onClick={onDone}>Cancel</button>
        <button className="btn-primary" disabled={save.isPending}>Submit expense</button>
      </div>
    </form>
  );
}
