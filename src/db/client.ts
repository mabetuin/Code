import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getEnv } from "@/env";
import * as schema from "./schema";

export function connect(url: string, max = 10) {
  const client = postgres(url, { max, onnotice: () => {} });
  const db = drizzle({ client, schema, casing: "snake_case" });
  return { db, close: () => client.end() };
}

export type Database = ReturnType<typeof connect>["db"];

let shared: Database | undefined;

/** Application-wide pool, created on first use. */
export function getDb(): Database {
  shared ??= connect(getEnv().DATABASE_URL).db;
  return shared;
}
