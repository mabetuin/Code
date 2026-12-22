import { eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { users } from "@/db/schema";
import { purgeDecision } from "../domain/purge";
import { deleteExpired } from "./accounts-repository";
import { purgeNoticeMail } from "./emails";
import type { Mailer } from "./mailer";

export type PurgeReport = {
  notified: number;
  deletedInactive: number;
  deletedConsentMissing: number;
  noticesCleared: number;
};

/**
 * Daily job (`make purge`, scheduled on the server in phase 8): sends the
 * 30-day notices, then deletes the accounts whose notice has run out.
 */
export async function runPurge(
  db: Database,
  mailer: Mailer,
  input: { appUrl: string; now: Date },
): Promise<PurgeReport> {
  const report: PurgeReport = {
    notified: 0,
    deletedInactive: 0,
    deletedConsentMissing: 0,
    noticesCleared: 0,
  };
  const all = await db.select().from(users);
  for (const user of all) {
    const decision = purgeDecision(
      { ...user, hasEmail: user.email !== null },
      input.now,
    );
    switch (decision.action) {
      case "notify": {
        const url = new URL(`/${user.locale}/account`, input.appUrl);
        await mailer.send(
          purgeNoticeMail(user.email as string, user.locale, {
            url: url.toString(),
            deleteAfter: decision.deleteAfter,
          }),
        );
        await db
          .update(users)
          .set({ purgeNoticeAt: input.now })
          .where(eq(users.id, user.id));
        report.notified++;
        break;
      }
      case "clear_notice":
        await db
          .update(users)
          .set({ purgeNoticeAt: null })
          .where(eq(users.id, user.id));
        report.noticesCleared++;
        break;
      case "delete":
        await db.delete(users).where(eq(users.id, user.id));
        if (decision.reason === "inactive") report.deletedInactive++;
        else report.deletedConsentMissing++;
        break;
      case "none":
      case "wait":
        break;
    }
  }
  await deleteExpired(db, input.now);
  return report;
}
