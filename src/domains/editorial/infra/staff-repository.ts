import { asc, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/client";
import { editorialEvents, staffRoles, users } from "@/db/schema";
import { normaliseEmail } from "@/domains/comptes/domain/links";
import { grantError, type Grant, type GrantError } from "../domain/roles";

export async function grantsOf(db: Database, userId: string): Promise<Grant[]> {
  return db
    .select({
      role: staffRoles.role,
      country: staffRoles.country,
      locale: staffRoles.locale,
    })
    .from(staffRoles)
    .where(eq(staffRoles.userId, userId));
}

export type StaffMember = {
  userId: string;
  email: string | null;
  grants: (Grant & { id: string })[];
};

export async function listStaff(db: Database): Promise<StaffMember[]> {
  const rows = await db
    .select({
      id: staffRoles.id,
      userId: staffRoles.userId,
      email: users.email,
      role: staffRoles.role,
      country: staffRoles.country,
      locale: staffRoles.locale,
    })
    .from(staffRoles)
    .innerJoin(users, eq(users.id, staffRoles.userId))
    .orderBy(asc(users.email), asc(staffRoles.role));
  const byUser = new Map<string, StaffMember>();
  for (const r of rows) {
    const member = byUser.get(r.userId) ?? {
      userId: r.userId,
      email: r.email,
      grants: [],
    };
    member.grants.push({
      id: r.id,
      role: r.role,
      country: r.country,
      locale: r.locale,
    });
    byUser.set(r.userId, member);
  }
  return [...byUser.values()];
}

export type GrantResult =
  | { ok: true }
  | { ok: false; reason: GrantError | "unknown_account" | "duplicate" };

/**
 * Grants a role to an existing account, found by its address: the person
 * first creates an ordinary account, nothing is created for them.
 */
export async function grantRole(
  db: Database,
  input: { email: string; grant: Grant; grantedBy: string | null },
): Promise<GrantResult> {
  const shape = grantError(input.grant);
  if (shape) return { ok: false, reason: shape };
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normaliseEmail(input.email)));
  if (!user) return { ok: false, reason: "unknown_account" };
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(staffRoles)
      .values({ userId: user.id, ...input.grant, grantedBy: input.grantedBy })
      .onConflictDoNothing()
      .returning({ id: staffRoles.id });
    if (inserted.length === 0)
      return { ok: false, reason: "duplicate" } as const;
    await tx.insert(editorialEvents).values({
      actorId: input.grantedBy,
      action: "role.grant",
      detail: { userId: user.id, ...input.grant },
    });
    return { ok: true } as const;
  });
}

/** Revokes one role. The last administrator cannot be removed. */
export async function revokeRole(
  db: Database,
  input: { roleId: string; revokedBy: string },
): Promise<{ ok: true } | { ok: false; reason: "unknown" | "last_admin" }> {
  return db.transaction(async (tx) => {
    const [role] = await tx
      .select()
      .from(staffRoles)
      .where(eq(staffRoles.id, input.roleId));
    if (!role) return { ok: false, reason: "unknown" } as const;
    if (role.role === "admin") {
      const admins = await tx
        .select({ id: staffRoles.id })
        .from(staffRoles)
        .where(eq(staffRoles.role, "admin"));
      if (admins.length <= 1)
        return { ok: false, reason: "last_admin" } as const;
    }
    await tx.delete(staffRoles).where(eq(staffRoles.id, role.id));
    await tx.insert(editorialEvents).values({
      actorId: input.revokedBy,
      action: "role.revoke",
      detail: {
        userId: role.userId,
        role: role.role,
        country: role.country,
        locale: role.locale,
      },
    });
    return { ok: true } as const;
  });
}

/** Addresses of accounts, for the history (null once the account is deleted). */
export async function emailsOf(
  db: Database,
  ids: readonly (string | null)[],
): Promise<Map<string, string | null>> {
  const wanted = [...new Set(ids.filter((id): id is string => id !== null))];
  if (wanted.length === 0) return new Map();
  const rows = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(inArray(users.id, wanted));
  return new Map(rows.map((r) => [r.id, r.email]));
}
