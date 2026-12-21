import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { TestProject } from "vitest/node";
import { connect } from "@/db/client";
import { seedContent } from "@/db/seed-content";
import { seedCountries } from "@/db/seed-countries";
import { getEnv } from "@/env";

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

/**
 * Integration tests run on a dedicated database, recreated from scratch at
 * every run (`<name>_test`), so the development data is never touched.
 */
export default async function setup(project: TestProject) {
  const base = new URL(getEnv().DATABASE_URL);
  const name = `${base.pathname.slice(1)}_test`;
  if (!/^[a-z0-9_]+$/.test(name))
    throw new Error(`Nom de base de test refusé : ${name}`);

  const admin = postgres(base.toString(), { max: 1, onnotice: () => {} });
  await admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.unsafe(`CREATE DATABASE "${name}"`);
  await admin.end();

  const url = new URL(base);
  url.pathname = `/${name}`;
  const { db, close } = connect(url.toString(), 1);
  try {
    await migrate(db, { migrationsFolder: "drizzle" });
    await seedCountries(db);
    await seedContent(db);
  } finally {
    await close();
  }
  project.provide("testDatabaseUrl", url.toString());
}
