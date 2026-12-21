import { describe, expect, it } from "vitest";
import { EnvError, parseEnv } from "./env";

const valid = {
  APP_ENV: "development",
  APP_URL: "http://localhost:8080",
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
};

describe("parseEnv", () => {
  it("accepts a complete configuration", () => {
    expect(parseEnv(valid)).toEqual(valid);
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

  it("accepts the local placeholder outside production", () => {
    expect(
      parseEnv({
        ...valid,
        DATABASE_URL: "postgres://u:change-me-local-only@db:5432/db",
      }).APP_ENV,
    ).toBe("development");
  });
});
