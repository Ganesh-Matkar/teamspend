/** Seeds a demo workspace with one user per role so the app can be tried right away. */
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { config } from "./config.js";
import { ExpenseModel } from "./models/Expense.js";
import { UserModel } from "./models/User.js";
import { WorkspaceModel } from "./models/Workspace.js";

await mongoose.connect(config.MONGO_URI);
const passwordHash = await bcrypt.hash("password123", 12);
const emails = ["admin@demo.dev", "manager@demo.dev", "member@demo.dev"];
await UserModel.deleteMany({ email: { $in: emails } });
const [admin, manager, member] = await UserModel.create([
  { name: "Asha Admin", email: emails[0], passwordHash },
  { name: "Manoj Manager", email: emails[1], passwordHash },
  { name: "Meera Member", email: emails[2], passwordHash },
]);
const ws = await WorkspaceModel.create({
  name: "Acme Engineering",
  currency: "INR",
  members: [
    { user: admin._id, role: "admin" },
    { user: manager._id, role: "manager" },
    { user: member._id, role: "member" },
  ],
});
const day = (n: number) => new Date(Date.now() - n * 86_400_000);
await ExpenseModel.create([
  { workspace: ws._id, submittedBy: member._id, title: "Client visit cab", amount: 85_000, category: "travel", spentAt: day(2) },
  { workspace: ws._id, submittedBy: member._id, title: "Team lunch", amount: 420_000, category: "meals", spentAt: day(5), status: "approved", reviewedBy: manager._id, reviewedAt: day(4) },
  { workspace: ws._id, submittedBy: manager._id, title: "Figma seat", amount: 120_000, category: "software", spentAt: day(8), status: "approved", reviewedBy: admin._id, reviewedAt: day(7) },
  { workspace: ws._id, submittedBy: member._id, title: "Mechanical keyboard", amount: 950_000, category: "hardware", spentAt: day(12), status: "rejected", reviewedBy: manager._id, reviewedAt: day(11), reviewNote: "Over the hardware limit" },
]);
console.log("Seeded. Log in as admin@demo.dev, manager@demo.dev or member@demo.dev with password123");
await mongoose.disconnect();
