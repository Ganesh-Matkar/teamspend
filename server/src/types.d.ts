import type { Role } from "./lib/roles.js";
import type { WorkspaceDoc } from "./models/Workspace.js";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      workspace?: WorkspaceDoc;
      role?: Role;
    }
  }
}

export {};
