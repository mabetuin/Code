import { z } from "zod";

const DEV_PLACEHOLDER_PASSWORD = "change-me-local-only";

export const APP_ENVS = [
  "development",
  "recette",
  "preprod",
  "production",
] as const;

const envSchema = z
  .object({
    APP_ENV: z.enum(APP_ENVS),
    APP_URL: z.url({ protocol: /^https?$/ }),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\/.+/),
    /** Outgoing mail (sign-in links, parental consent, deletion notices). Mailpit in development. */
    SMTP_URL: z.string().regex(/^smtps?:\/\/.+/),
    MAIL_FROM: z.string().min(3),
  })
  .superRefine((env, ctx) => {
    if (
      env.APP_ENV === "production" &&
      env.DATABASE_URL.includes(DEV_PLACEHOLDER_PASSWORD)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "mot de passe de développement interdit en production",
      });
    }
    if (
      env.APP_ENV === "production" &&
      new URL(env.SMTP_URL).hostname === "mailpit"
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["SMTP_URL"],
        message:
          "Mailpit ne sert qu'au développement : aucun courriel ne partirait",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;
export type AppEnv = Env["APP_ENV"];

export class EnvError extends Error {
  override name = "EnvError";
}

type Source = Record<string, string | undefined>;

/** Validates the environment. Throws an EnvError listing every problem at once. */
export function parseEnv(source: Source): Env {
  const keys = Object.keys(envSchema.shape) as (keyof Env)[];
  const input = Object.fromEntries(
    keys.map((key) => [key, source[key] === "" ? undefined : source[key]]),
  );
  const result = envSchema.safeParse(input);
  if (result.success) return result.data;

  const problems = result.error.issues.map((issue) => {
    const key = String(issue.path[0] ?? "?");
    if (issue.code === "custom") return `  - ${key} : ${issue.message}`;
    return input[key] === undefined
      ? `  - ${key} : manquante`
      : `  - ${key} : invalide`;
  });
  throw new EnvError(
    [
      "Configuration incomplète : l'application ne peut pas démarrer.",
      ...problems,
      "Copiez .env.example vers .env et complétez les valeurs (voir README).",
    ].join("\n"),
  );
}

/** True in the image built by `next build` (the service worker is registered only there). */
export const isProductionBuild = process.env.NODE_ENV === "production";

let cached: Env | undefined;

/** Server-only accessor, validated once per process. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
