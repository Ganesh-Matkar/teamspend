import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { ExpensesPanel } from "../components/ExpensesPanel";
import { MembersPanel } from "../components/MembersPanel";
import { ErrorText, RoleBadge } from "../components/ui";
import { api } from "../lib/api";
import type { Workspace } from "../lib/types";

export function WorkspacePage() {
  const { workspaceId } = useParams();
  const [tab, setTab] = useState<"expenses" | "members">("expenses");
  const ws = useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: () => api<{ workspace: Workspace }>(`/workspaces/${workspaceId}`).then((r) => r.workspace),
  });

  if (ws.isLoading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!ws.data) return <ErrorText error={ws.error} />;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="text-sm text-slate-500 hover:text-slate-700">← All workspaces</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{ws.data.name}</h1>
          <RoleBadge role={ws.data.role} />
        </div>
      </div>
      <nav className="flex gap-1 border-b border-slate-200">
        {(["expenses", "members"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium capitalize ${
              tab === t ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {t === "members" ? `Members (${ws.data.members.length})` : t}
          </button>
        ))}
      </nav>
      {tab === "expenses" ? <ExpensesPanel workspace={ws.data} /> : <MembersPanel workspace={ws.data} />}
    </div>
  );
}
