import { describe, expect, it } from "vitest";
import { api, auth, sampleExpense, signUp, workspaceWithTeam } from "./helpers.js";

describe("workspaces", () => {
  it("makes the creator an admin and lists only the caller's workspaces", async () => {
    const a = await signUp();
    const b = await signUp();
    const created = await api().post("/api/workspaces").set(auth(a.token)).send({ name: "Alpha", currency: "usd" });
    expect(created.status).toBe(201);
    expect(created.body.workspace).toMatchObject({ name: "Alpha", currency: "USD", role: "admin" });

    expect((await api().get("/api/workspaces").set(auth(a.token))).body.workspaces).toHaveLength(1);
    expect((await api().get("/api/workspaces").set(auth(b.token))).body.workspaces).toHaveLength(0);
  });

  it("hides workspaces from non-members with a 404", async () => {
    const { id, outsider } = await workspaceWithTeam();
    expect((await api().get(`/api/workspaces/${id}`).set(auth(outsider.token))).status).toBe(404);
    expect((await api().get(`/api/workspaces/not-an-id`).set(auth(outsider.token))).status).toBe(404);
  });

  it("lets only admins rename, manage members or delete", async () => {
    const { id, admin, manager, member, outsider } = await workspaceWithTeam();
    for (const u of [manager, member]) {
      expect((await api().patch(`/api/workspaces/${id}`).set(auth(u.token)).send({ name: "X" })).status).toBe(403);
      const add = await api()
        .post(`/api/workspaces/${id}/members`)
        .set(auth(u.token))
        .send({ email: outsider.user.email });
      expect(add.status).toBe(403);
      expect((await api().delete(`/api/workspaces/${id}`).set(auth(u.token))).status).toBe(403);
    }
    const renamed = await api().patch(`/api/workspaces/${id}`).set(auth(admin.token)).send({ name: "Renamed" });
    expect(renamed.body.workspace.name).toBe("Renamed");
  });

  it("adds members by email and rejects unknown or duplicate users", async () => {
    const { id, admin, member } = await workspaceWithTeam();
    const unknown = await api()
      .post(`/api/workspaces/${id}/members`)
      .set(auth(admin.token))
      .send({ email: "nobody@test.dev" });
    expect(unknown.status).toBe(404);
    const dup = await api()
      .post(`/api/workspaces/${id}/members`)
      .set(auth(admin.token))
      .send({ email: member.user.email });
    expect(dup.status).toBe(409);
  });

  it("never lets anyone change their own role", async () => {
    const { id, admin } = await workspaceWithTeam();
    const demote = await api()
      .patch(`/api/workspaces/${id}/members/${admin.user.id}`)
      .set(auth(admin.token))
      .send({ role: "member" });
    expect(demote.status).toBe(403);
  });

  it("never leaves a workspace without an admin", async () => {
    const { id, admin } = await workspaceWithTeam();
    const leave = await api().delete(`/api/workspaces/${id}/members/${admin.user.id}`).set(auth(admin.token));
    expect(leave.status).toBe(400);
  });

  it("lets a member leave but not remove others", async () => {
    const { id, manager, member } = await workspaceWithTeam();
    const kick = await api().delete(`/api/workspaces/${id}/members/${manager.user.id}`).set(auth(member.token));
    expect(kick.status).toBe(403);
    const leave = await api().delete(`/api/workspaces/${id}/members/${member.user.id}`).set(auth(member.token));
    expect(leave.status).toBe(204);
    expect((await api().get(`/api/workspaces/${id}`).set(auth(member.token))).status).toBe(404);
  });

  it("promotes a member and deletes the workspace with its expenses", async () => {
    const { id, admin, member } = await workspaceWithTeam();
    await api().post(`/api/workspaces/${id}/expenses`).set(auth(member.token)).send(sampleExpense);
    const promote = await api()
      .patch(`/api/workspaces/${id}/members/${member.user.id}`)
      .set(auth(admin.token))
      .send({ role: "manager" });
    expect(promote.status).toBe(200);
    expect((await api().delete(`/api/workspaces/${id}`).set(auth(admin.token))).status).toBe(204);
    expect((await api().get(`/api/workspaces/${id}/expenses`).set(auth(admin.token))).status).toBe(404);
  });
});
