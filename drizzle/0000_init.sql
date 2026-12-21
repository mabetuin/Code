CREATE TABLE "countries" (
	"code" varchar(2) PRIMARY KEY NOT NULL,
	"official_locales" text[] NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
