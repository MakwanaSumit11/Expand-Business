import { generateReferralCode, Prisma, prisma } from "@business-expand/db";
import {
  CreateCustomerSchema,
  CsvCustomerRowSchema,
  CustomerFilterSchema,
  ImportCustomersCsvSchema,
  normalizePhone,
  type CsvCustomerRowInput,
} from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuth } from "../lib/auth.js";
import { BadRequestError, NotFoundError } from "../lib/errors.js";
import { recordOrderForMerchant } from "../services/order.service.js";

const CsvImportBodySchema = z.union([
  ImportCustomersCsvSchema,
  z.object({ csv: z.string().min(1) }),
]);

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvTextToRows(csvText: string): CsvCustomerRowInput[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ""));
  const rows: CsvCustomerRowInput[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = cols[idx] ?? "";
    });

    const phone =
      record.phone ||
      record.mobile ||
      record.phonenumber ||
      record.contact ||
      "";
    const name = record.name || record.fullname || record.customername || undefined;
    const email = record.email || undefined;
    const birthday = record.birthday || record.dob || undefined;
    const anniversary = record.anniversary || undefined;
    const rawTags = record.tags || undefined;
    const tags = rawTags
      ? rawTags.split(/[;|]/).map((t) => t.trim()).filter(Boolean)
      : undefined;
    const amount = record.amount || record.billamount || undefined;
    const totalSpent = record.totalspent || undefined;
    const visitCount = record.visitcount || record.visits || undefined;

    const parsed = CsvCustomerRowSchema.safeParse({
      phone,
      name: name || undefined,
      email: email || undefined,
      birthday: birthday || undefined,
      anniversary: anniversary || undefined,
      tags,
      ...(amount ? { amount } : {}),
      ...(totalSpent ? { totalSpent } : {}),
      ...(visitCount ? { visitCount } : {}),
    });

    if (parsed.success) {
      rows.push(parsed.data);
    }
  }

  return rows;
}

function parseOptionalDate(raw?: string | null): Date | undefined {
  if (!raw) return undefined;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function registerCustomerRoutes(app: FastifyInstance) {
  app.post("/api/v1/customers", { preHandler: [requireAuth] }, async (request, reply) => {
    const body = CreateCustomerSchema.parse(request.body);
    const { phone, isValid } = normalizePhone(body.phone);
    if (!phone) {
      throw new BadRequestError("Valid phone number is required");
    }

    const existing = await prisma.customer.findUnique({
      where: {
        merchantId_phone: {
          merchantId: request.auth.merchantId,
          phone,
        },
      },
    });

    const customer = await prisma.customer.upsert({
      where: {
        merchantId_phone: {
          merchantId: request.auth.merchantId,
          phone,
        },
      },
      create: {
        merchantId: request.auth.merchantId,
        phone,
        isPhoneValid: isValid,
        name: body.name ?? null,
        email: body.email ?? null,
        birthday: body.birthday ? new Date(body.birthday) : null,
        anniversary: body.anniversary ? new Date(body.anniversary) : null,
        tags: body.tags ?? [],
        referralCode: generateReferralCode(body.name ?? phone),
      },
      update: {
        isPhoneValid: isValid,
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.email !== undefined ? { email: body.email } : {}),
        ...(body.birthday !== undefined ? { birthday: new Date(body.birthday) } : {}),
        ...(body.anniversary !== undefined
          ? { anniversary: new Date(body.anniversary) }
          : {}),
        ...(body.tags !== undefined ? { tags: body.tags } : {}),
      },
      include: {
        orders: { orderBy: { orderedAt: "desc" }, take: 50 },
        loyaltyTransactions: { orderBy: { createdAt: "desc" }, take: 50 },
      },
    });

    return reply.status(existing ? 200 : 201).send(customer);
  });

  app.post(
    "/api/v1/customers/import-csv",
    { preHandler: [requireAuth] },
    async (request) => {
      let rows: CsvCustomerRowInput[] = [];

      if (request.isMultipart()) {
        const file = await request.file();
        if (!file) {
          throw new BadRequestError("CSV file is required");
        }
        const buf = await file.toBuffer();
        rows = parseCsvTextToRows(buf.toString("utf8"));
      } else {
        const parsed = CsvImportBodySchema.parse(request.body);
        if ("rows" in parsed) {
          rows = parsed.rows;
        } else {
          rows = parseCsvTextToRows(parsed.csv);
        }
      }

      let importedCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;
      const errors: Array<{ rowIndex: number; phone?: string; message: string }> = [];

      for (let idx = 0; idx < rows.length; idx++) {
        const row = rows[idx];
        const { phone, isValid } = normalizePhone(row.phone);

        if (!phone || !isValid) {
          skippedCount++;
          errors.push({
            rowIndex: idx + 1,
            phone: row.phone,
            message: "Invalid phone number",
          });
          continue;
        }

        const tags = row.tags ?? [];

        const existing = await prisma.customer.findUnique({
          where: {
            merchantId_phone: {
              merchantId: request.auth.merchantId,
              phone,
            },
          },
        });

        await prisma.customer.upsert({
          where: {
            merchantId_phone: {
              merchantId: request.auth.merchantId,
              phone,
            },
          },
          create: {
            merchantId: request.auth.merchantId,
            phone,
            isPhoneValid: isValid,
            name: row.name?.trim() || null,
            email: row.email?.trim() || null,
            birthday: parseOptionalDate(row.birthday) ?? null,
            anniversary: parseOptionalDate(row.anniversary) ?? null,
            tags,
            visitCount: row.visitCount ?? 0,
            totalSpent: row.totalSpent ?? 0,
            referralCode: generateReferralCode(row.name ?? phone),
          },
          update: {
            isPhoneValid: isValid,
            ...(row.name?.trim() ? { name: row.name.trim() } : {}),
            ...(row.email?.trim() ? { email: row.email.trim() } : {}),
            ...(parseOptionalDate(row.birthday)
              ? { birthday: parseOptionalDate(row.birthday) }
              : {}),
            ...(parseOptionalDate(row.anniversary)
              ? { anniversary: parseOptionalDate(row.anniversary) }
              : {}),
            ...(tags.length > 0 ? { tags } : {}),
          },
        });

        if (row.amount && row.amount > 0) {
          await recordOrderForMerchant(request.auth.merchantId, {
            phone,
            customerName: row.name?.trim() || undefined,
            amount: row.amount,
            source: "CSV",
          });
        }

        if (existing) {
          updatedCount++;
        } else {
          importedCount++;
        }
      }

      return {
        importedCount,
        updatedCount,
        skippedCount,
        errors,
      };
    }
  );

  app.get("/api/v1/customers", { preHandler: [requireAuth] }, async (request) => {
    const query = CustomerFilterSchema.parse(request.query);
    const merchantId = request.auth.merchantId;

    const where: Prisma.CustomerWhereInput = { merchantId };

    if (query.lifecycleStage) {
      where.lifecycleStage = query.lifecycleStage;
    }
    if (query.tag) {
      where.tags = { has: query.tag };
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term, mode: "insensitive" } },
        { phone: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
      ];
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total, groupedStages] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip,
        take: query.limit,
      }),
      prisma.customer.count({ where }),
      prisma.customer.groupBy({
        by: ["lifecycleStage"],
        where: { merchantId },
        _count: { id: true },
      }),
    ]);

    const stageCounts = {
      ALL: 0,
      NEW: 0,
      ACTIVE: 0,
      AT_RISK: 0,
      LAPSED: 0,
    };
    for (const row of groupedStages) {
      stageCounts[row.lifecycleStage] = row._count.id;
      stageCounts.ALL += row._count.id;
    }

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      stageCounts,
    };
  });

  app.get("/api/v1/customers/:id", { preHandler: [requireAuth] }, async (request) => {
    const { id } = request.params as { id: string };

    const customer = await prisma.customer.findFirst({
      where: { id, merchantId: request.auth.merchantId },
      include: {
        orders: { orderBy: { orderedAt: "desc" }, take: 50 },
        loyaltyTransactions: { orderBy: { createdAt: "desc" }, take: 50 },
      },
    });

    if (!customer) {
      throw new NotFoundError("Customer not found");
    }

    return customer;
  });
}
