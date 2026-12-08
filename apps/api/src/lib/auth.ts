import type { FastifyReply, FastifyRequest } from "fastify";
import jwt from "jsonwebtoken";
import { UnauthorizedError } from "./errors.js";

export interface AuthContext {
  userId: string;
  merchantId: string;
  email: string;
}

declare module "fastify" {
  interface FastifyRequest {
    auth: AuthContext;
  }
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET ?? "business-expand-dev-jwt-secret-change-in-production";
}

export function signAuthToken(payload: AuthContext): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

export function verifyAuthToken(token: string): AuthContext {
  const decoded = jwt.verify(token, getJwtSecret()) as AuthContext;
  if (!decoded?.userId || !decoded?.merchantId) {
    throw new UnauthorizedError("Invalid authentication token");
  }
  return decoded;
}

export async function requireAuth(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  const header = request.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing Bearer authorization token");
  }

  const token = header.slice("Bearer ".length).trim();
  try {
    request.auth = verifyAuthToken(token);
  } catch {
    throw new UnauthorizedError("Invalid or expired authentication token");
  }
}
