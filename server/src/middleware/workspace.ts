import type { RequestHandler } from "express";
import { isValidObjectId } from "mongoose";
import { forbidden, notFound } from "../lib/errors.js";
import { can, type Permission } from "../lib/roles.js";
import { WorkspaceModel, roleOf } from "../models/Workspace.js";

/**
 * Loads the workspace from :workspaceId and resolves the caller's role in it.
 * Non-members get a 404 rather than a 403 so workspace ids can't be probed.
 */
export const loadWorkspace: RequestHandler = async (req, _res, next) => {
  const { workspaceId } = req.params;
  if (typeof workspaceId !== "string" || !isValidObjectId(workspaceId)) {
    throw notFound("Workspace not found");
  }
  const workspace = await WorkspaceModel.findById(workspaceId);
  const role = workspace && roleOf(workspace, req.userId!);
  if (!workspace || !role) throw notFound("Workspace not found");
  req.workspace = workspace;
  req.role = role;
  next();
};

export const requirePermission =
  (permission: Permission): RequestHandler =>
  (req, _res, next) => {
    if (!req.role || !can(req.role, permission)) throw forbidden();
    next();
  };
