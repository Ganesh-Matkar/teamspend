import { Schema, Types, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import { ROLES } from "../lib/roles.js";

const memberSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ROLES, required: true },
  },
  { _id: false },
);

const workspaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    currency: { type: String, required: true, uppercase: true, default: "INR", match: /^[A-Z]{3}$/ },
    members: { type: [memberSchema], default: [] },
  },
  { timestamps: true },
);

workspaceSchema.index({ "members.user": 1 });

workspaceSchema.set("toJSON", {
  transform: (_doc, ret: Record<string, unknown>) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export type Workspace = InferSchemaType<typeof workspaceSchema>;
export type WorkspaceDoc = HydratedDocument<Workspace>;
export const WorkspaceModel = model("Workspace", workspaceSchema);

export function roleOf(workspace: Workspace, userId: Types.ObjectId | string) {
  return workspace.members.find((m) => String(m.user) === String(userId))?.role;
}
