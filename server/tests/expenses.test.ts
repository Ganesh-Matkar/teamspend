import { describe, expect, it } from "vitest";
import { api, auth, sampleExpense, workspaceWithTeam } from "./helpers.js";

const base = (id: string) => `/api/workspaces/${id}/expenses`;

describe("expenses", () => {
  it("creates a pending expense for the caller", async () => {
    const { id, member } = await workspaceWithTeam();
    const res = await api().post(base(id)).set(auth(member.token)).send(sampleExpense);
    expect(res.status).toBe(201);
    expect(res.body.expense).toMatchObject({ title: "Client lunch", status: "pending", amount: 125_000 });
    expect(res.body.expense.submittedBy.id).toBe(member.user.id);
  });

  it("rejects fractional amounts and unknown categories", async () => {
    const { id, member } = await workspaceWithTeam();
    const res = await api()
      .post(base(id))
      .set(auth(member.token))
      .send({ ...sampleExpense, amount: 12.5, category: "yachts" });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details)).toEqual(expect.arrayContaining(["amount", "category"]));
  });

  it("shows members only their own expenses, and managers everything", async () => {
    const { id, manager, member, admin } = await workspaceWithTeam();
    await api().post(base(id)).set(auth(member.token)).send(sampleExpense);
    const other = await api().post(base(id)).set(auth(admin.token)).send(sampleExpense);

    expect((await api().get(base(id)).set(auth(member.token))).body.total).toBe(1);
    expect((await api().get(base(id)).set(auth(manager.token))).body.total).toBe(2);
    expect((await api().get(`${base(id)}?mine=true`).set(auth(manager.token))).body.total).toBe(0);
    expect((await api().get(`${base(id)}/${other.body.expense.id}`).set(auth(member.token))).status).toBe(404);
  });

  it("keeps outsiders out entirely", async () => {
    const { id, outsider } = await workspaceWithTeam();
    expect((await api().get(base(id)).set(auth(outsider.token))).status).toBe(404);
    expect((await api().post(base(id)).set(auth(outsider.token)).send(sampleExpense)).status).toBe(404);
  });

  it("filters and paginates", async () => {
    const { id, member } = await workspaceWithTeam();
    for (let i = 0; i < 5; i++) {
      await api()
        .post(base(id))
        .set(auth(member.token))
        .send({ ...sampleExpense, category: i % 2 ? "travel" : "meals", spentAt: `2026-11-0${i + 1}` });
    }
    const page = await api().get(`${base(id)}?limit=2&page=2`).set(auth(member.token));
    expect(page.body).toMatchObject({ total: 5, totalPages: 3, page: 2 });
    expect(page.body.items).toHaveLength(2);
    const travel = await api().get(`${base(id)}?category=travel`).set(auth(member.token));
    expect(travel.body.total).toBe(2);
    const ranged = await api().get(`${base(id)}?from=2026-11-02&to=2026-11-03`).set(auth(member.token));
    expect(ranged.body.total).toBe(2);
  });

  describe("review workflow", () => {
    it("lets a manager approve, and records who reviewed it", async () => {
      const { id, manager, member } = await workspaceWithTeam();
      const created = await api().post(base(id)).set(auth(member.token)).send(sampleExpense);
      const res = await api()
        .post(`${base(id)}/${created.body.expense.id}/review`)
        .set(auth(manager.token))
        .send({ decision: "approve", note: "Looks good" });
      expect(res.status).toBe(200);
      expect(res.body.expense).toMatchObject({ status: "approved", reviewNote: "Looks good" });
      expect(res.body.expense.reviewedBy.id).toBe(manager.user.id);
    });

    it("forbids members from reviewing and anyone from reviewing their own expense", async () => {
      const { id, manager, member } = await workspaceWithTeam();
      const mine = await api().post(base(id)).set(auth(manager.token)).send(sampleExpense);
      const url = `${base(id)}/${mine.body.expense.id}/review`;
      expect((await api().post(url).set(auth(member.token)).send({ decision: "approve" })).status).toBe(403);
      expect((await api().post(url).set(auth(manager.token)).send({ decision: "approve" })).status).toBe(403);
    });

    it("can't review twice, and locks the expense afterwards", async () => {
      const { id, admin, member } = await workspaceWithTeam();
      const created = await api().post(base(id)).set(auth(member.token)).send(sampleExpense);
      const url = `${base(id)}/${created.body.expense.id}`;
      await api().post(`${url}/review`).set(auth(admin.token)).send({ decision: "reject" });
      expect((await api().post(`${url}/review`).set(auth(admin.token)).send({ decision: "approve" })).status).toBe(400);
      expect((await api().patch(url).set(auth(member.token)).send({ title: "Edited" })).status).toBe(400);
      expect((await api().delete(url).set(auth(member.token))).status).toBe(403);
      expect((await api().delete(url).set(auth(admin.token))).status).toBe(204);
    });
  });

  it("lets only the submitter edit a pending expense", async () => {
    const { id, manager, member } = await workspaceWithTeam();
    const created = await api().post(base(id)).set(auth(member.token)).send(sampleExpense);
    const url = `${base(id)}/${created.body.expense.id}`;
    expect((await api().patch(url).set(auth(manager.token)).send({ title: "Hijacked" })).status).toBe(403);
    const ok = await api().patch(url).set(auth(member.token)).send({ title: "Client dinner" });
    expect(ok.body.expense.title).toBe("Client dinner");
  });

  it("summarises totals by status and approved totals by category", async () => {
    const { id, manager, member } = await workspaceWithTeam();
    const a = await api().post(base(id)).set(auth(member.token)).send({ ...sampleExpense, amount: 1000 });
    await api().post(base(id)).set(auth(member.token)).send({ ...sampleExpense, amount: 500, category: "travel" });
    await api().post(`${base(id)}/${a.body.expense.id}/review`).set(auth(manager.token)).send({ decision: "approve" });

    const res = await api().get(`${base(id)}/summary`).set(auth(manager.token));
    expect(res.body.currency).toBe("INR");
    expect(res.body.byStatus).toEqual({
      pending: { total: 500, count: 1 },
      approved: { total: 1000, count: 1 },
      rejected: { total: 0, count: 0 },
    });
    expect(res.body.approvedByCategory).toEqual([{ category: "meals", total: 1000, count: 1 }]);
  });
});
