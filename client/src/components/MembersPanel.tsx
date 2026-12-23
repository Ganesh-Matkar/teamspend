import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Role, Workspace } from "../lib/types";
import { ErrorText, RoleBadge } from "./ui";

const ROLES: Role[] = ["admin", "manager", "member"];

export function MembersPanel({ workspace }: { workspace: Workspace }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const isAdmin = workspace.role === "admin";
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const base = `/workspaces/${workspace.id}/members`;
  const refresh = () => qc.invalidateQueries({ queryKey: ["workspace", workspace.id] });

  const add = useMutation({
    mutationFn: () => api(base, { body: { email, role } }),
    onSuccess: () => {
      setEmail("");
      refresh();
    },
  });
  const change = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) => api(`${base}/${id}`, { method: "PATCH", body: { role } }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`${base}/${id}`, { method: "DELETE" }),
    onSuccess: (_d, id) => {
      if (id === user?.id) {
        qc.invalidateQueries({ queryKey: ["workspaces"] });
        navigate("/");
      } else refresh();
    },
  });

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    add.mutate();
  };

  return (
    <div className="space-y-6">
      {isAdmin && (
        <form onSubmit={onAdd} className="card flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-56 flex-1">
            <label className="label" htmlFor="member-email">Add a teammate by email</label>
            <input id="member-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teammate@company.com" required />
          </div>
          <select className="input w-auto" value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Role">
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button className="btn-primary" disabled={add.isPending}>Add member</button>
        </form>
      )}
      <ErrorText error={add.error ?? change.error ?? remove.error} />
      <ul className="card divide-y divide-slate-100">
        {workspace.members.map(({ user: m, role }) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-sm font-medium text-slate-600">
              {m.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="flex-1">
              <p className="font-medium">{m.name}{m.id === user?.id && <span className="text-slate-400"> (you)</span>}</p>
              <p className="text-xs text-slate-500">{m.email}</p>
            </div>
            {isAdmin && m.id !== user?.id ? (
              <select className="input w-auto" value={role} onChange={(e) => change.mutate({ id: m.id, role: e.target.value as Role })} aria-label={`Role for ${m.name}`}>
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            ) : (
              <RoleBadge role={role} />
            )}
            {(isAdmin || m.id === user?.id) && (
              <button className="btn-danger" onClick={() => remove.mutate(m.id)}>
                {m.id === user?.id ? "Leave" : "Remove"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
