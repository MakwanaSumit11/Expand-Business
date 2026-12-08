import { InsufficientCreditsError, LoyaltyRedemptionError, Prisma } from "@business-expand/db";
import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";

export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, message: string, code = "HTTP_ERROR", details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class BadRequestError extends HttpError {
  constructor(message: string, details?: unknown) {
    super(400, message, "BAD_REQUEST", details);
  }
}

export class UnauthorizedError extends HttpError {
  constructor(message = "Unauthorized") {
    super(401, message, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends HttpError {
  constructor(message = "Forbidden") {
    super(403, message, "FORBIDDEN");
  }
}

export class NotFoundError extends HttpError {
  constructor(message = "Resource not found") {
    super(404, message, "NOT_FOUND");
  }
}

export class ConflictError extends HttpError {
  constructor(message: string) {
    super(409, message, "CONFLICT");
  }
}

export function apiErrorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply
) {
  if (error instanceof HttpError) {
    return reply.status(error.statusCode).send({
      error: error.message,
      code: error.code,
      ...(error.details !== undefined ? { details: error.details } : {}),
    });
  }

  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: "Validation failed",
      code: "VALIDATION_ERROR",
      details: error.flatten(),
    });
  }

  if (error instanceof InsufficientCreditsError) {
    return reply.status(402).send({
      error: error.message,
      code: "INSUFFICIENT_CREDITS",
      channel: error.channel,
      required: error.required,
      available: error.available,
    });
  }

  if (error instanceof LoyaltyRedemptionError) {
    return reply.status(400).send({
      error: error.message,
      code: "LOYALTY_REDEMPTION_ERROR",
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return reply.status(409).send({
        error: "A record with this unique value already exists",
        code: "UNIQUE_CONSTRAINT",
      });
    }
    if (error.code === "P2025") {
      return reply.status(404).send({
        error: "Record not found",
        code: "NOT_FOUND",
      });
    }
  }

  const fastifyErr = error as FastifyError;
  if (fastifyErr.statusCode && fastifyErr.statusCode < 500) {
    return reply.status(fastifyErr.statusCode).send({
      error: fastifyErr.message,
      code: fastifyErr.code ?? "REQUEST_ERROR",
    });
  }

  request.log.error(error);
  return reply.status(500).send({
    error: "Internal server error",
    code: "INTERNAL_ERROR",
  });
}
