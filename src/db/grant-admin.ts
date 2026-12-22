import { z } from "zod";
import { grantRole } from "@/domains/editorial/infra/staff-repository";
import { getEnv } from "@/env";
import { connect } from "./client";

/**
 * `make admin EMAIL=…`: makes an existing account administrator of the
 * roles. The person first creates an ordinary account on the site; the
 * other roles are then granted from the back-office (/admin/staff).
 */
async function main() {
  const email = z.email().safeParse(process.argv[2]);
  if (!email.success) {
    throw new Error("Usage : make admin EMAIL=adresse@exemple.org");
  }
  const { db, close } = connect(getEnv().DATABASE_URL, 1);
  try {
    const result = await grantRole(db, {
      email: email.data,
      grant: { role: "admin", country: null, locale: null },
      grantedBy: null,
    });
    if (result.ok)
      console.info(`${email.data} administre désormais les rôles.`);
    else if (result.reason === "duplicate")
      console.info(`${email.data} administre déjà les rôles.`);
    else if (result.reason === "unknown_account")
      throw new Error(
        `Aucun compte pour ${email.data} : créez d'abord le compte sur le site (/fr/account).`,
      );
    else throw new Error(`Refusé : ${result.reason}`);
  } finally {
    await close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
