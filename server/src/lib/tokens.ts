import jwt, { type SignOptions } from "jsonwebtoken";
import { config } from "../config.js";

type Payload = { sub: string };

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId } satisfies Payload, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

export function verifyToken(token: string): Payload {
  const decoded = jwt.verify(token, config.JWT_SECRET);
  if (typeof decoded === "string" || typeof decoded.sub !== "string") {
    throw new Error("Malformed token");
  }
  return { sub: decoded.sub };
}
