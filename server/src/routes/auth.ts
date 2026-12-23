import bcrypt from "bcryptjs";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { config } from "../config.js";
import { conflict, unauthorized } from "../lib/errors.js";
import { signToken } from "../lib/tokens.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { UserModel } from "../models/User.js";

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.NODE_ENV === "test" ? 1000 : 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().trim().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1),
});

authRouter.post("/register", authLimiter, validate({ body: registerSchema }), async (_req, res) => {
  const { name, email, password } = res.locals.body as z.infer<typeof registerSchema>;
  if (await UserModel.exists({ email })) throw conflict("An account with this email already exists");
  const user = await UserModel.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
  res.status(201).json({ token: signToken(user.id), user });
});

authRouter.post("/login", authLimiter, validate({ body: loginSchema }), async (_req, res) => {
  const { email, password } = res.locals.body as z.infer<typeof loginSchema>;
  const user = await UserModel.findOne({ email }).select("+passwordHash");
  // Compare even when the user is missing so response timing doesn't reveal which emails exist.
  const ok = await bcrypt.compare(password, user?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva");
  if (!user || !ok) throw unauthorized("Invalid email or password");
  res.json({ token: signToken(user.id), user });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await UserModel.findById(req.userId);
  if (!user) throw unauthorized();
  res.json({ user });
});
