import request from "supertest";
import { createApp } from "../src/app.js";
import type { Role } from "../src/lib/roles.js";

export const app = createApp();
export const api = () => request(app);

let counter = 0;

export async function signUp(name = "User") {
  const email = `user${++counter}-${Date.now()}@test.dev`;
  const res = await api().post("/api/auth/register").send({ name, email, password: "password123" });
  if (res.status !== 201) throw new Error(`signUp failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token as string, user: res.body.user as { id: string; email: string } };
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Creates a workspace owned by an admin, with one manager and one member. */
export async function workspaceWithTeam() {
  const admin = await signUp("Admin");
  const manager = await signUp("Manager");
  const member = await signUp("Member");
  const outsider = await signUp("Outsider");
  const ws = await api().post("/api/workspaces").set(auth(admin.token)).send({ name: "Acme" });
  const id = ws.body.workspace.id as string;
  for (const [u, role] of [
    [manager, "manager"],
    [member, "member"],
  ] as const satisfies readonly (readonly [typeof admin, Role])[]) {
    await api().post(`/api/workspaces/${id}/members`).set(auth(admin.token)).send({ email: u.user.email, role });
  }
  return { id, admin, manager, member, outsider };
}

export const sampleExpense = {
  title: "Client lunch",
  amount: 125_000,
  category: "meals",
  spentAt: "2026-12-01",
};
