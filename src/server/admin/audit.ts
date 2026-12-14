/** Every admin change is written to the AuditLog (SPEC §7). */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** An error whose message is safe to show to the admin. */
export class AdminError extends Error {}

export type AuditEntry = {
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
};

/** Dates and Decimals become strings, so entries compare cleanly. */
const json = (v: unknown) =>
  v === undefined || v === null
    ? undefined
    : (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue);

export const writeAudit = (db: Prisma.TransactionClient, actorId: string, e: AuditEntry) =>
  db.auditLog.create({
    data: {
      actorId,
      action: e.action,
      entity: e.entity,
      entityId: e.entityId,
      before: json(e.before),
      after: json(e.after),
    },
  });

export const transaction = <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) =>
  prisma.$transaction(fn, { maxWait: 10_000, timeout: 20_000 });
