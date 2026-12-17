import "server-only";
import type { Tx } from "@/lib/db";

/**
 * Issues the next number for a prefix and year. The upsert takes a row lock on the
 * counter, so two transactions running at the same moment can never receive the same
 * number; the second waits for the first to commit. Must be called inside a transaction.
 */
export async function nextSequence(tx: Tx, prefix: string, year: number): Promise<number> {
  const rows = await tx.$queryRaw<{ lastSeq: number }[]>`
    INSERT INTO "sequence_counters" ("prefix", "year", "lastSeq")
    VALUES (${prefix}, ${year}, 1)
    ON CONFLICT ("prefix", "year")
    DO UPDATE SET "lastSeq" = "sequence_counters"."lastSeq" + 1
    RETURNING "lastSeq"`;
  return rows[0].lastSeq;
}
