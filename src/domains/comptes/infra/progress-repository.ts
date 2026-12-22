import { and, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { learnerProgress } from "@/db/schema";
import {
  emptySnapshot,
  learnerSnapshotSchema,
  mergeSnapshots,
  type LearnerSnapshot,
} from "../domain/sync";

/**
 * F14 with an account: the browser sends its copy for one country, the
 * server merges it with its own and both keep the result.
 */
export async function syncProgress(
  db: Database,
  input: {
    userId: string;
    countryCode: string;
    snapshot: LearnerSnapshot;
    now: Date;
  },
): Promise<LearnerSnapshot> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ snapshot: learnerProgress.snapshot })
      .from(learnerProgress)
      .where(
        and(
          eq(learnerProgress.userId, input.userId),
          eq(learnerProgress.countryCode, input.countryCode),
        ),
      )
      .for("update");
    const stored = row
      ? learnerSnapshotSchema.catch(emptySnapshot()).parse(row.snapshot)
      : emptySnapshot();
    const merged = mergeSnapshots(stored, input.snapshot);
    await tx
      .insert(learnerProgress)
      .values({
        userId: input.userId,
        countryCode: input.countryCode,
        snapshot: merged,
        updatedAt: input.now,
      })
      .onConflictDoUpdate({
        target: [learnerProgress.userId, learnerProgress.countryCode],
        set: { snapshot: merged, updatedAt: input.now },
      });
    return merged;
  });
}
