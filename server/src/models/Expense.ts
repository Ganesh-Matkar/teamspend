import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";

export const EXPENSE_STATUSES = ["pending", "approved", "rejected"] as const;
export const EXPENSE_CATEGORIES = [
  "travel",
  "meals",
  "software",
  "hardware",
  "office",
  "training",
  "other",
] as const;

const expenseSchema = new Schema(
  {
    workspace: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    /** Stored in minor units (paise, cents) to avoid floating point errors. */
    amount: { type: Number, required: true, min: 1 },
    category: { type: String, enum: EXPENSE_CATEGORIES, required: true },
    spentAt: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: EXPENSE_STATUSES, default: "pending" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    reviewNote: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true },
);

expenseSchema.index({ workspace: 1, status: 1, spentAt: -1 });
expenseSchema.index({ workspace: 1, submittedBy: 1, spentAt: -1 });

expenseSchema.set("toJSON", {
  transform: (_doc, ret: Record<string, unknown>) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export type Expense = InferSchemaType<typeof expenseSchema>;
export type ExpenseDoc = HydratedDocument<Expense>;
export const ExpenseModel = model("Expense", expenseSchema);
