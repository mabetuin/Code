import { smtpMailer } from "@/domains/comptes/infra/mailer";
import { runPurge } from "@/domains/comptes/infra/purge";
import { getEnv } from "@/env";
import { connect } from "./client";

/** `make purge`: daily job for inactive accounts (24 months, 30 days' notice). */
async function main() {
  const env = getEnv();
  const { db, close } = connect(env.DATABASE_URL, 1);
  try {
    const r = await runPurge(db, smtpMailer(env.SMTP_URL, env.MAIL_FROM), {
      appUrl: env.APP_URL,
      now: new Date(),
    });
    console.info(
      `Purge des comptes : ${r.notified} préavis envoyés, ${r.deletedInactive} comptes inactifs supprimés, ` +
        `${r.deletedConsentMissing} comptes sans accord parental supprimés, ${r.noticesCleared} préavis annulés.`,
    );
  } finally {
    await close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
