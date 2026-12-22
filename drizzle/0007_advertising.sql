CREATE TYPE "public"."ad_cmp" AS ENUM('none', 'tcf');--> statement-breakpoint
CREATE TYPE "public"."ad_provider" AS ENUM('none', 'adsense');--> statement-breakpoint
CREATE TYPE "public"."ad_report_reason" AS ENUM('blocked_category', 'misleading', 'inappropriate', 'looks_like_content', 'other');--> statement-breakpoint
CREATE TABLE "ad_placements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_type" varchar(30) NOT NULL,
	"slot" integer NOT NULL,
	"country" varchar(2),
	"locale" varchar(5),
	"ad_unit" varchar(20),
	"enabled" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ad_placements_pageType_slot_country_locale_unique" UNIQUE NULLS NOT DISTINCT("page_type","slot","country","locale")
);
--> statement-breakpoint
CREATE TABLE "ad_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_path" varchar(300) NOT NULL,
	"slot" integer NOT NULL,
	"reason" "ad_report_reason" NOT NULL,
	"message" text,
	"source_hash" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ad_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"provider" "ad_provider" DEFAULT 'none' NOT NULL,
	"adsense_client" varchar(30),
	"cmp" "ad_cmp" DEFAULT 'none' NOT NULL,
	"cmp_script_url" text,
	"blocked_categories" text[] DEFAULT '{}' NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ad_settings" ADD CONSTRAINT "ad_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ad_reports_created_at_index" ON "ad_reports" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "ad_reports_source_hash_index" ON "ad_reports" USING btree ("source_hash");