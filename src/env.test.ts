import { describe, expect, it } from "vitest";
import { EnvError, parseEnv } from "./env";

const valid = {
  APP_ENV: "development",
  APP_URL: "http://localhost:8080",
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  SMTP_URL: "smtp://localhost:1025",
  MAIL_FROM: "Code de la route <no-reply@localhost>",
};

describe("parseEnv", () => {
  it("accepts a complete configuration", () => {
    expect(parseEnv(valid)).toEqual({
      ...valid,
      RATE_LIMIT: "on",
      APP_VERSION: "dev",
    });
  });

  const production = {
    ...valid,
    APP_ENV: "production",
    APP_URL: "https://example.org",
    SMTP_URL: "smtps://mail.example.org:465",
  };

  it("accepts a production configuration", () => {
    expect(parseEnv({ ...production, APP_VERSION: "ec47fc2" })).toMatchObject({
      APP_ENV: "production",
      APP_VERSION: "ec47fc2",
    });
  });

  it("keeps the rate limit and HTTPS in production", () => {
    expect(() => parseEnv({ ...production, RATE_LIMIT: "off" })).toThrow(
      /limitation de débit/,
    );
    expect(() =>
      parseEnv({ ...production, APP_URL: "http://example.org" }),
    ).toThrow(/HTTPS/);
    expect(parseEnv({ ...valid, RATE_LIMIT: "off" }).RATE_LIMIT).toBe("off");
  });

  it("rejects a version that could not appear in a header", () => {
    expect(() => parseEnv({ ...valid, APP_VERSION: "a b" })).toThrow(
      /APP_VERSION : invalide/,
    );
  });

  it("lists every missing variable in one clear message", () => {
    const run = () => parseEnv({ APP_ENV: "development" });
    expect(run).toThrow(EnvError);
    expect(run).toThrow(/APP_URL/);
    expect(run).toThrow(/DATABASE_URL/);
    expect(run).toThrow(/\.env\.example/);
  });

  it("treats an empty value as missing", () => {
    expect(() => parseEnv({ ...valid, DATABASE_URL: "" })).toThrow(
      /DATABASE_URL : manquante/,
    );
  });

  it("rejects an unknown environment name", () => {
    expect(() => parseEnv({ ...valid, APP_ENV: "staging" })).toThrow(
      /APP_ENV : invalide/,
    );
  });

  it("rejects a database URL that is not PostgreSQL", () => {
    expect(() =>
      parseEnv({ ...valid, DATABASE_URL: "mysql://localhost/db" }),
    ).toThrow(/DATABASE_URL : invalide/);
  });

  it("refuses the local placeholder password in production", () => {
    expect(() =>
      parseEnv({
        ...valid,
        APP_ENV: "production",
        APP_URL: "https://example.org",
        DATABASE_URL: "postgres://u:change-me-local-only@db:5432/db",
      }),
    ).toThrow(/mot de passe de développement/);
  });

  it("requires an SMTP server for the e-mails", () => {
    expect(() => parseEnv({ ...valid, SMTP_URL: undefined })).toThrow(
      /SMTP_URL : manquante/,
    );
    expect(() => parseEnv({ ...valid, SMTP_URL: "http://mail" })).toThrow(
      /SMTP_URL : invalide/,
    );
  });

  it("refuses the development mail catcher in production", () => {
    expect(() =>
      parseEnv({
        ...valid,
        APP_ENV: "production",
        APP_URL: "https://example.org",
        SMTP_URL: "smtp://mailpit:1025",
      }),
    ).toThrow(/Mailpit/);
  });

  it("accepts the local placeholder outside production", () => {
    expect(
      parseEnv({
        ...valid,
        DATABASE_URL: "postgres://u:change-me-local-only@db:5432/db",
      }).APP_ENV,
    ).toBe("development");
  });
});
