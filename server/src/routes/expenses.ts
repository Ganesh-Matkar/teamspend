import { Router } from "express";
import { Types, isValidObjectId, type QueryFilter } from "mongoose";
import { z } from "zod";
import { badRequest, forbidden, notFound } from "../lib/errors.js";
import { can } from "../lib/roles.js";
import { requirePermission } from "../middleware/workspace.js";
import { validate } from "../middleware/validate.js";
import { EXPENSE_CATEGORIES, EXPENSE_STATUSES, ExpenseModel, type Expense } from "../models/Expense.js";

/** Mounted under /api/workspaces/:workspaceId/expenses after loadWorkspace. */
export const expensesRouter = Router({ mergeParams: true });

const expenseBody = z.object({
  title: z.string().trim().min(1).max(120),
  amount: z.number().int("Send amount in minor units (e.g. paise)").positive(),
  category: z.enum(EXPENSE_CATEGORIES),
  spentAt: z.coerce.date(),
  notes: z.string().trim().max(1000).optional(),
});

const listQuery = z.object({
  status: z.enum(EXPENSE_STATUSES).optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  mine: z.stringbool().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const reviewBody = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(500).optional(),
});

/** Members only ever see their own expenses; admins and managers see everything. */
function scope(req: Express.Request, mineOnly = false): QueryFilter<Expense> {
  const filter: QueryFilter<Expense> = { workspace: req.workspace!._id };
  if (mineOnly || !can(req.role!, "expenses:read:all")) filter.submittedBy = new Types.ObjectId(req.userId);
  return filter;
}

async function findExpense(req: Express.Request, id: string | undefined) {
  if (!id || !isValidObjectId(id)) throw notFound("Expense not found");
  const expense = await ExpenseModel.findOne({ ...scope(req), _id: id });
  if (!expense) throw notFound("Expense not found");
  return expense;
}

const populateUsers = [
  { path: "submittedBy", select: "name email" },
  { path: "reviewedBy", select: "name email" },
];

expensesRouter.get("/", validate({ query: listQuery }), async (req, res) => {
  const q = res.locals.query as z.infer<typeof listQuery>;
  const filter = scope(req, q.mine);
  if (q.status) filter.status = q.status;
  if (q.category) filter.category = q.category;
  if (q.from || q.to) filter.spentAt = { ...(q.from && { $gte: q.from }), ...(q.to && { $lte: q.to }) };

  const [items, total] = await Promise.all([
    ExpenseModel.find(filter)
      .sort({ spentAt: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate(populateUsers),
    ExpenseModel.countDocuments(filter),
  ]);
  res.json({ items, page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
});

expensesRouter.get("/summary", async (req, res) => {
  const match = scope(req);
  const [byStatus, byCategory] = await Promise.all([
    ExpenseModel.aggregate<{ _id: string; total: number; count: number }>([
      { $match: match },
      { $group: { _id: "$status", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
    ExpenseModel.aggregate<{ _id: string; total: number; count: number }>([
      { $match: { ...match, status: "approved" } },
      { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]),
  ]);
  const status = Object.fromEntries(
    EXPENSE_STATUSES.map((s) => {
      const row = byStatus.find((r) => r._id === s);
      return [s, { total: row?.total ?? 0, count: row?.count ?? 0 }];
    }),
  );
  res.json({
    currency: req.workspace!.currency,
    byStatus: status,
    approvedByCategory: byCategory.map((r) => ({ category: r._id, total: r.total, count: r.count })),
  });
});

expensesRouter.post("/", requirePermission("expenses:create"), validate({ body: expenseBody }), async (req, res) => {
  const expense = await ExpenseModel.create({
    ...(res.locals.body as z.infer<typeof expenseBody>),
    workspace: req.workspace!._id,
    submittedBy: req.userId,
  });
  await expense.populate(populateUsers);
  res.status(201).json({ expense });
});

expensesRouter.get("/:expenseId", async (req, res) => {
  const expense = await findExpense(req, req.params.expenseId as string);
  await expense.populate(populateUsers);
  res.json({ expense });
});

expensesRouter.patch("/:expenseId", validate({ body: expenseBody.partial() }), async (req, res) => {
  const expense = await findExpense(req, req.params.expenseId as string);
  if (String(expense.submittedBy) !== req.userId) throw forbidden("Only the submitter can edit an expense");
  if (expense.status !== "pending") throw badRequest("Only pending expenses can be edited");
  expense.set(res.locals.body);
  await expense.save();
  await expense.populate(populateUsers);
  res.json({ expense });
});

expensesRouter.delete("/:expenseId", async (req, res) => {
  const expense = await findExpense(req, req.params.expenseId as string);
  const isOwner = String(expense.submittedBy) === req.userId;
  const isAdmin = req.role === "admin";
  if (!isAdmin && !(isOwner && expense.status === "pending")) {
    throw forbidden("You can only delete your own pending expenses");
  }
  await expense.deleteOne();
  res.status(204).end();
});

expensesRouter.post(
  "/:expenseId/review",
  requirePermission("expenses:review"),
  validate({ body: reviewBody }),
  async (req, res) => {
    const { decision, note } = res.locals.body as z.infer<typeof reviewBody>;
    const expense = await findExpense(req, req.params.expenseId as string);
    if (String(expense.submittedBy) === req.userId) throw forbidden("You can't review your own expense");
    if (expense.status !== "pending") throw badRequest(`Expense is already ${expense.status}`);
    expense.set({
      status: decision === "approve" ? "approved" : "rejected",
      reviewedBy: req.userId,
      reviewedAt: new Date(),
      reviewNote: note,
    });
    await expense.save();
    await expense.populate(populateUsers);
    res.json({ expense });
  },
);
