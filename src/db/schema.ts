import {
  boolean,
  pgTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
};

/** Countries the platform covers. National rules will reference this table. */
export const countries = pgTable("countries", {
  code: varchar({ length: 2 }).primaryKey(),
  officialLocales: text().array().notNull(),
  enabled: boolean().notNull().default(true),
  ...timestamps,
});
