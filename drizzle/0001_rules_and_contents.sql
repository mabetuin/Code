CREATE TYPE "public"."content_kind" AS ENUM('lesson', 'travel_sheet', 'sign');--> statement-breakpoint
CREATE TYPE "public"."content_scope" AS ENUM('common', 'country');--> statement-breakpoint
CREATE TYPE "public"."content_status" AS ENUM('draft', 'in_review', 'to_review', 'validated', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."rule_status" AS ENUM('draft', 'validated', 'retired');--> statement-breakpoint
CREATE TABLE "content_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "content_kind" NOT NULL,
	"scope" "content_scope" NOT NULL,
	"country_code" varchar(2),
	"slug" varchar(120) NOT NULL,
	"source_locale" varchar(5) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_items_kind_countryCode_slug_unique" UNIQUE NULLS NOT DISTINCT("kind","country_code","slug")
);
--> statement-breakpoint
CREATE TABLE "content_rule_refs" (
	"item_id" uuid NOT NULL,
	"rule_id" uuid NOT NULL,
	CONSTRAINT "content_rule_refs_item_id_rule_id_pk" PRIMARY KEY("item_id","rule_id")
);
--> statement-breakpoint
CREATE TABLE "content_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"locale" varchar(5) NOT NULL,
	"number" integer NOT NULL,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"body" jsonb NOT NULL,
	"source_hash" varchar(64),
	"restored_from_id" uuid,
	"author" varchar(120) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_versions_itemId_locale_number_unique" UNIQUE("item_id","locale","number")
);
--> statement-breakpoint
CREATE TABLE "rule_definitions" (
	"key" varchar(80) PRIMARY KEY NOT NULL,
	"labels" jsonb NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rule_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rule_id" uuid NOT NULL,
	"value" jsonb,
	"note" jsonb,
	"source_url" text NOT NULL,
	"source_ref" text NOT NULL,
	"source_consulted_at" date NOT NULL,
	"valid_from" date,
	"valid_to" date,
	"status" "rule_status" DEFAULT 'draft' NOT NULL,
	"author" varchar(120) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"key" varchar(80) NOT NULL,
	"unit" varchar(16),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rules_countryCode_key_unique" UNIQUE("country_code","key")
);
--> statement-breakpoint
CREATE TABLE "sign_countries" (
	"sign_item_id" uuid NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"official_code" varchar(20) NOT NULL,
	"source_url" text NOT NULL,
	"source_ref" text NOT NULL,
	CONSTRAINT "sign_countries_sign_item_id_country_code_pk" PRIMARY KEY("sign_item_id","country_code")
);
--> statement-breakpoint
CREATE TABLE "signs" (
	"item_id" uuid PRIMARY KEY NOT NULL,
	"shape" varchar(20) NOT NULL,
	"colours" text[] NOT NULL,
	"image" varchar(200) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_country_code_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "public"."countries"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_rule_refs" ADD CONSTRAINT "content_rule_refs_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_rule_refs" ADD CONSTRAINT "content_rule_refs_rule_id_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."rules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rule_versions" ADD CONSTRAINT "rule_versions_rule_id_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."rules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rules" ADD CONSTRAINT "rules_country_code_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "public"."countries"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rules" ADD CONSTRAINT "rules_key_rule_definitions_key_fk" FOREIGN KEY ("key") REFERENCES "public"."rule_definitions"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_countries" ADD CONSTRAINT "sign_countries_sign_item_id_signs_item_id_fk" FOREIGN KEY ("sign_item_id") REFERENCES "public"."signs"("item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_countries" ADD CONSTRAINT "sign_countries_country_code_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "public"."countries"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signs" ADD CONSTRAINT "signs_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rule_versions_rule_id_index" ON "rule_versions" USING btree ("rule_id");