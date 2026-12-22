import { sql } from "drizzle-orm";
import type { Grant } from "@/domains/editorial/domain/roles";
import type { Database } from "./client";
import { staffRoles, users } from "./schema";

/**
 * Development only: one account per back-office role, on the reserved
 * `.test` domain (RFC 2606). Their sign-in links arrive in Mailpit.
 */
export const DEMO_STAFF: readonly { email: string; grant: Grant }[] = [
  {
    email: "admin@demo.test",
    grant: { role: "admin", country: null, locale: null },
  },
  {
    email: "redaction.fr@demo.test",
    grant: { role: "author", country: "fr", locale: null },
  },
  {
    email: "expertise.fr@demo.test",
    grant: { role: "expert", country: "fr", locale: null },
  },
  {
    email: "expertise.eu@demo.test",
    grant: { role: "expert", country: "eu", locale: null },
  },
  {
    email: "traduction.de@demo.test",
    grant: { role: "translator", country: null, locale: "de" },
  },
  {
    email: "relecture.de@demo.test",
    grant: { role: "reviewer", country: null, locale: "de" },
  },
];

export async function seedDemoStaff(db: Database): Promise<number> {
  for (const { email, grant } of DEMO_STAFF) {
    const [user] = await db
      .insert(users)
      .values({
        email,
        residenceCountry: "fr",
        ageBand: "adult",
        parentalConsent: "not_required",
        locale: "fr",
      })
      .onConflictDoUpdate({
        target: users.email,
        set: { updatedAt: sql`now()` },
      })
      .returning({ id: users.id });
    await db
      .insert(staffRoles)
      .values({ userId: (user as { id: string }).id, ...grant })
      .onConflictDoNothing();
  }
  return DEMO_STAFF.length;
}
