import { Router } from "express";
import { z } from "zod";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors.js";
import { ROLES, can } from "../lib/roles.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { loadWorkspace, requirePermission } from "../middleware/workspace.js";
import { ExpenseModel } from "../models/Expense.js";
import { UserModel } from "../models/User.js";
import { WorkspaceModel, roleOf, type WorkspaceDoc } from "../models/Workspace.js";
import { expensesRouter } from "./expenses.js";

export const workspacesRouter = Router();
workspacesRouter.use(requireAuth);

const workspaceBody = z.object({
  name: z.string().trim().min(1).max(80),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter ISO currency code")
    .default("INR"),
});
const addMemberBody = z.object({ email: z.email().trim().toLowerCase(), role: z.enum(ROLES).default("member") });
const roleBody = z.object({ role: z.enum(ROLES) });
const memberParams = z.object({ workspaceId: z.string(), userId: z.string() });

function adminCount(ws: WorkspaceDoc) {
  return ws.members.filter((m) => m.role === "admin").length;
}

async function withMembers(ws: WorkspaceDoc, role: string) {
  await ws.populate("members.user", "name email");
  return { ...ws.toJSON(), role };
}

workspacesRouter.get("/", async (req, res) => {
  const workspaces = await WorkspaceModel.find({ "members.user": req.userId }).sort({ createdAt: -1 });
  res.json({
    workspaces: workspaces.map((ws) => ({
      id: ws.id,
      name: ws.name,
      currency: ws.currency,
      memberCount: ws.members.length,
      role: roleOf(ws, req.userId!),
    })),
  });
});

workspacesRouter.post("/", validate({ body: workspaceBody }), async (req, res) => {
  const body = res.locals.body as z.infer<typeof workspaceBody>;
  const ws = await WorkspaceModel.create({ ...body, members: [{ user: req.userId, role: "admin" }] });
  res.status(201).json({ workspace: await withMembers(ws, "admin") });
});

workspacesRouter.get("/:workspaceId", loadWorkspace, async (req, res) => {
  res.json({ workspace: await withMembers(req.workspace!, req.role!) });
});

workspacesRouter.patch(
  "/:workspaceId",
  loadWorkspace,
  requirePermission("workspace:update"),
  validate({ body: workspaceBody.partial() }),
  async (req, res) => {
    req.workspace!.set(res.locals.body);
    await req.workspace!.save();
    res.json({ workspace: await withMembers(req.workspace!, req.role!) });
  },
);

workspacesRouter.delete("/:workspaceId", loadWorkspace, requirePermission("workspace:delete"), async (req, res) => {
  await ExpenseModel.deleteMany({ workspace: req.workspace!._id });
  await req.workspace!.deleteOne();
  res.status(204).end();
});

workspacesRouter.post(
  "/:workspaceId/members",
  loadWorkspace,
  requirePermission("members:manage"),
  validate({ body: addMemberBody }),
  async (req, res) => {
    const { email, role } = res.locals.body as z.infer<typeof addMemberBody>;
    const user = await UserModel.findOne({ email });
    if (!user) throw notFound("No user with that email. Ask them to sign up first.");
    const ws = req.workspace!;
    if (roleOf(ws, user._id)) throw conflict("That user is already a member");
    ws.members.push({ user: user._id, role });
    await ws.save();
    res.status(201).json({ workspace: await withMembers(ws, req.role!) });
  },
);

workspacesRouter.patch(
  "/:workspaceId/members/:userId",
  loadWorkspace,
  requirePermission("members:manage"),
  validate({ params: memberParams, body: roleBody }),
  async (req, res) => {
    const ws = req.workspace!;
    const { userId } = res.locals.params as z.infer<typeof memberParams>;
    const { role } = res.locals.body as z.infer<typeof roleBody>;
    if (userId === req.userId) throw forbidden("You can't change your own role");
    const member = ws.members.find((m) => String(m.user) === userId);
    if (!member) throw notFound("Member not found");
    if (member.role === "admin" && role !== "admin" && adminCount(ws) === 1) {
      throw badRequest("A workspace needs at least one admin");
    }
    member.role = role;
    await ws.save();
    res.json({ workspace: await withMembers(ws, roleOf(ws, req.userId!)!) });
  },
);

workspacesRouter.delete(
  "/:workspaceId/members/:userId",
  loadWorkspace,
  validate({ params: memberParams }),
  async (req, res) => {
    const ws = req.workspace!;
    const { userId } = res.locals.params as z.infer<typeof memberParams>;
    const leavingSelf = userId === req.userId;
    if (!leavingSelf && !can(req.role!, "members:manage")) throw forbidden();
    const member = ws.members.find((m) => String(m.user) === userId);
    if (!member) throw notFound("Member not found");
    if (member.role === "admin" && adminCount(ws) === 1) {
      throw badRequest("A workspace needs at least one admin");
    }
    ws.members.pull({ user: member.user });
    await ws.save();
    res.status(204).end();
  },
);

workspacesRouter.use("/:workspaceId/expenses", loadWorkspace, expensesRouter);
