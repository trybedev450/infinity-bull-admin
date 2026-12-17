import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { UserError } from "@/lib/action";
import { parseMoney } from "@/lib/money";
import { audit, diff } from "./audit";

const money = z.string({ error: "Required" }).refine((v) => parseMoney(v) !== null && Number(v) > 0, "Enter an amount greater than 0, up to 2 decimals");
const count = (min: number) => z.coerce.number({ error: "Required" }).int("Whole number").min(min, `At least ${min}`).max(10_000);
const unit = z.enum(["DAYS", "WEEKS", "MONTHS"]);

export const packageSchema = z.object({
  name: z.string().min(1, "Required").max(120),
  description: z.string().max(2000).optional(),
  value: money,
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  eligibilityNotes: z.string().max(2000).optional(),
  remarks: z.string().max(2000).optional(),
});

export const templateSchema = z.object({
  level: z.coerce.number().int().min(1).max(3),
  name: z.string().min(1, "Required").max(120),
  entryAmount: money,
  startOffsetValue: count(0),
  startOffsetUnit: unit,
  intervalValue: count(1),
  intervalUnit: unit,
  totalEntries: count(1),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  eligibilityNotes: z.string().max(2000).optional(),
  remarks: z.string().max(2000).optional(),
});

function uniqueViolation(e: unknown, message: string): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new UserError(message);
  throw e;
}

export async function savePackage(id: string | null, input: z.infer<typeof packageSchema>, adminId: string) {
  try {
    return await db.$transaction(async (tx) => {
      const data = { ...input, value: new Prisma.Decimal(input.value) };
      if (!id) {
        const pkg = await tx.package.create({ data });
        await audit(tx, { action: "package.create", module: "Packages", recordType: "package", recordId: pkg.id, recordRef: pkg.name, adminId, newValue: input });
        return pkg;
      }
      const before = await tx.package.findUniqueOrThrow({ where: { id } });
      const d = diff({ ...before, value: before.value.toFixed(2) } as unknown as Record<string, unknown>, { ...input, value: new Prisma.Decimal(input.value).toFixed(2) });
      if (!d.changed) return before;
      const pkg = await tx.package.update({ where: { id }, data });
      await audit(tx, {
        action: "package.update", module: "Packages", recordType: "package", recordId: id, recordRef: pkg.name, adminId,
        previousValue: d.previous, newValue: d.next, remarks: "Existing purchases keep their stored value.",
      });
      return pkg;
    });
  } catch (e) {
    uniqueViolation(e, "A package with this name already exists.");
  }
}

export async function saveTemplate(packageId: string, id: string | null, input: z.infer<typeof templateSchema>, adminId: string) {
  try {
    return await db.$transaction(async (tx) => {
      const pkg = await tx.package.findUniqueOrThrow({ where: { id: packageId } });
      const data = { ...input, entryAmount: new Prisma.Decimal(input.entryAmount) };
      const ref = `${pkg.name} · L${input.level}`;
      if (!id) {
        const t = await tx.scheduleTemplate.create({ data: { ...data, packageId } });
        await audit(tx, { action: "schedule_template.create", module: "Packages", recordType: "schedule_template", recordId: t.id, recordRef: ref, adminId, newValue: input });
        return t;
      }
      const before = await tx.scheduleTemplate.findUniqueOrThrow({ where: { id } });
      if (before.packageId !== packageId) throw new UserError("Template does not belong to this package.");
      const d = diff(
        { ...before, entryAmount: before.entryAmount.toFixed(2) } as unknown as Record<string, unknown>,
        { ...input, entryAmount: new Prisma.Decimal(input.entryAmount).toFixed(2) },
      );
      if (!d.changed) return before;
      const t = await tx.scheduleTemplate.update({ where: { id }, data });
      await audit(tx, {
        action: "schedule_template.update", module: "Packages", recordType: "schedule_template", recordId: id, recordRef: ref, adminId,
        previousValue: d.previous, newValue: d.next, remarks: "Applies to future confirmations only; existing purchases keep their stored copy.",
      });
      return t;
    });
  } catch (e) {
    uniqueViolation(e, "This package already has an active template for that level. Set the other one to Inactive first.");
  }
}
