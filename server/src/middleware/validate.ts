import type { RequestHandler } from "express";
import { z, type ZodType } from "zod";
import { badRequest } from "../lib/errors.js";

type Schemas = { body?: ZodType; query?: ZodType; params?: ZodType };

/**
 * Validates and coerces request parts. Parsed values are stored on res.locals
 * so handlers read typed, sanitised data instead of the raw request.
 */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, res, next) => {
    for (const key of ["body", "query", "params"] as const) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(req[key] ?? {});
      if (!result.success) {
        throw badRequest("Validation failed", z.flattenError(result.error).fieldErrors);
      }
      res.locals[key] = result.data;
    }
    next();
  };
