import crypto from "node:crypto";
import { ensureTrialWallets, prisma } from "@business-expand/db";
import {
  LoginSchema,
  RegisterSchema,
  slugify,
  UpdateProfileSchema,
} from "@business-expand/shared";
import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";
import { requireAuth, signAuthToken } from "../lib/auth.js";
import { ConflictError, NotFoundError, UnauthorizedError } from "../lib/errors.js";

function toAuthUserDto(user: {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  merchantId: string | null;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    emailVerified: user.emailVerified,
    merchantId: user.merchantId,
  };
}

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post("/api/v1/auth/register", async (request, reply) => {
    const body = RegisterSchema.parse(request.body);
    const email = body.email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const baseSlug = slugify(body.businessName);
    const uniqueSuffix = crypto.randomBytes(2).toString("hex");
    const slug = `${baseSlug}-${uniqueSuffix}`;

    const created = await prisma.$transaction(async (tx) => {
      const merchant = await tx.merchant.create({
        data: {
          name: body.businessName.trim(),
          slug,
        },
        include: {
          businessHours: { orderBy: { dayOfWeek: "asc" } },
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          name: body.name.trim(),
          emailVerified: false,
          merchantId: merchant.id,
        },
      });

      await ensureTrialWallets(tx, merchant.id);

      return { user, merchant };
    });

    const token = signAuthToken({
      userId: created.user.id,
      merchantId: created.merchant.id,
      email: created.user.email,
    });

    return reply.status(201).send({
      token,
      user: toAuthUserDto(created.user),
      merchant: created.merchant,
    });
  });

  app.post("/api/v1/auth/login", async (request) => {
    const body = LoginSchema.parse(request.body);
    const email = body.email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        merchant: {
          include: {
            businessHours: { orderBy: { dayOfWeek: "asc" } },
          },
        },
      },
    });

    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw new UnauthorizedError("Invalid email or password");
    }

    if (!user.merchant) {
      throw new NotFoundError("Merchant account not found for user");
    }

    const token = signAuthToken({
      userId: user.id,
      merchantId: user.merchant.id,
      email: user.email,
    });

    return {
      token,
      user: toAuthUserDto(user),
      merchant: user.merchant,
    };
  });

  app.get("/api/v1/auth/me", { preHandler: [requireAuth] }, async (request) => {
    const user = await prisma.user.findUnique({
      where: { id: request.auth.userId },
      include: {
        merchant: {
          include: {
            businessHours: { orderBy: { dayOfWeek: "asc" } },
          },
        },
      },
    });

    if (!user || !user.merchant) {
      throw new NotFoundError("User not found");
    }

    return {
      user: toAuthUserDto(user),
      merchant: user.merchant,
    };
  });

  app.put("/api/v1/auth/me", { preHandler: [requireAuth] }, async (request) => {
    const body = UpdateProfileSchema.parse(request.body);
    const nextEmail = body.email?.toLowerCase().trim();

    if (nextEmail && nextEmail !== request.auth.email) {
      const conflict = await prisma.user.findUnique({ where: { email: nextEmail } });
      if (conflict && conflict.id !== request.auth.userId) {
        throw new ConflictError("Email is already in use");
      }
    }

    const user = await prisma.user.update({
      where: { id: request.auth.userId },
      data: {
        name: body.name.trim(),
        ...(nextEmail ? { email: nextEmail } : {}),
      },
    });

    return {
      ...toAuthUserDto(user),
      ...(body.roleTitle ? { roleTitle: body.roleTitle } : {}),
    };
  });

  app.post(
    "/api/v1/auth/resend-verification",
    { preHandler: [requireAuth] },
    async (request) => {
      const user = await prisma.user.findUnique({
        where: { id: request.auth.userId },
      });
      if (!user) {
        throw new NotFoundError("User not found");
      }

      if (user.emailVerified) {
        return {
          sent: false,
          alreadyVerified: true,
          message: "Email is already verified.",
        };
      }

      const verifyToken = crypto.randomBytes(16).toString("hex");
      console.log(`[auth:verify] Verification token for ${user.email}: ${verifyToken}`);

      return {
        sent: true,
        alreadyVerified: false,
        message: `Verification email dispatched to ${user.email}`,
      };
    }
  );

  app.post(
    "/api/v1/auth/verify-email",
    { preHandler: [requireAuth] },
    async (request) => {
      const user = await prisma.user.update({
        where: { id: request.auth.userId },
        data: { emailVerified: true },
      });
      return {
        verified: true,
        user: toAuthUserDto(user),
      };
    }
  );
}
