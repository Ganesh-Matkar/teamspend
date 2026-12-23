import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { Empty, ErrorText, RoleBadge } from "../components/ui";
import { api } from "../lib/api";
import type { Workspace, WorkspaceSummary } from "../lib/types";

export function WorkspacesPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("INR");

  const list = useQuery({
    queryKey: ["workspaces"],
    queryFn: () => api<{ workspaces: WorkspaceSummary[] }>("/workspaces").then((r) => r.workspaces),
  });

  const create = useMutation({
    mutationFn: () => api<{ workspace: Workspace }>("/workspaces", { body: { name, currency } }),
    onSuccess: ({ workspace }) => {
      qc.invalidateQueries({ queryKey: ["workspaces"] });
      navigate(`/w/${workspace.id}`);
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <section>
        <h1 className="text-2xl font-semibold">Your workspaces</h1>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {list.isLoading && <p className="text-sm text-slate-500">Loading…</p>}
          <ErrorText error={list.error} />
          {list.data?.length === 0 && (
            <div className="sm:col-span-2">
              <Empty title="No workspaces yet">Create one, or ask an admin to add you by email.</Empty>
            </div>
          )}
          {list.data?.map((ws) => (
            <Link key={ws.id} to={`/w/${ws.id}`} className="card p-5 transition hover:border-indigo-300 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{ws.name}</h2>
                <RoleBadge role={ws.role} />
              </div>
              <p className="mt-2 text-sm text-slate-500">
                {ws.memberCount} {ws.memberCount === 1 ? "member" : "members"} · {ws.currency}
              </p>
            </Link>
          ))}
        </div>
      </section>
      <aside>
        <form onSubmit={onSubmit} className="card space-y-4 p-5">
          <h2 className="font-semibold">New workspace</h2>
          <div>
            <label className="label" htmlFor="ws-name">Name</label>
            <input id="ws-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="ws-currency">Currency</label>
            <select id="ws-currency" className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {["INR", "USD", "EUR", "GBP", "AED", "SGD"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <ErrorText error={create.error} />
          <button className="btn-primary w-full" disabled={create.isPending}>
            Create workspace
          </button>
        </form>
      </aside>
    </div>
  );
}
