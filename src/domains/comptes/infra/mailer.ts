import nodemailer from "nodemailer";
import { getEnv } from "@/env";

export type Mail = { to: string; subject: string; text: string };

/** Sends e-mails; replaced by a recorder in the integration tests. */
export type Mailer = { send(mail: Mail): Promise<void> };

/** SMTP, through the server named in SMTP_URL (Mailpit in development). */
export function smtpMailer(url: string, from: string): Mailer {
  const transport = nodemailer.createTransport(url);
  return {
    async send(mail) {
      await transport.sendMail({ from, ...mail });
    },
  };
}

let shared: Mailer | undefined;

export function getMailer(): Mailer {
  const env = getEnv();
  shared ??= smtpMailer(env.SMTP_URL, env.MAIL_FROM);
  return shared;
}
