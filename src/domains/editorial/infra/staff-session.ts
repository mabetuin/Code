import { getDb } from "@/db/client";
import { currentUser } from "@/domains/comptes/infra/http";
import type { Grant } from "../domain/roles";
import { grantsOf } from "./staff-repository";

export type Staff = { id: string; email: string | null; grants: Grant[] };

/**
 * The signed-in account with its editorial roles. Staff sign in like
 * learners (link or passkey); rights are read again on every request, so a
 * revoked role stops working at once.
 */
export async function currentStaff(): Promise<
  | { state: "anonymous" }
  | { state: "no_role"; email: string | null }
  | ({ state: "staff" } & Staff)
> {
  const user = await currentUser();
  if (!user) return { state: "anonymous" };
  const grants = await grantsOf(getDb(), user.id);
  if (grants.length === 0) return { state: "no_role", email: user.email };
  return { state: "staff", id: user.id, email: user.email, grants };
}
