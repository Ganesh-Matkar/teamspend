import type { RequestHandler } from "express";
import { unauthorized } from "../lib/errors.js";
import { verifyToken } from "../lib/tokens.js";

export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) throw unauthorized();
  try {
    req.userId = verifyToken(header.slice("Bearer ".length)).sub;
  } catch {
    throw unauthorized("Invalid or expired token");
  }
  next();
};
