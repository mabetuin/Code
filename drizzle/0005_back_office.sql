CREATE TYPE "public"."report_category" AS ENUM('rule', 'translation', 'question', 'accessibility', 'other');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('received', 'in_progress', 'fixed', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."staff_role" AS ENUM('admin', 'author', 'expert', 'translator', 'reviewer');--> statement-breakpoint
CREATE TABLE "editorial_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_id" uuid,
	"action" varchar(40) NOT NULL,
	"item_id" uuid,
	"rule_id" uuid,
	"version_id" uuid,
	"from_status" varchar(20),
	"to_status" varchar(20),
	"detail" jsonb
);
--> statement-breakpoint
CREATE TABLE "error_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"page_path" varchar(300) NOT NULL,
	"locale" varchar(5) NOT NULL,
	"country_code" varchar(2),
	"category" "report_category" NOT NULL,
	"message" text NOT NULL,
	"status" "report_status" DEFAULT 'received' NOT NULL,
	"answer" text,
	"answered_by" uuid,
	"answered_at" timestamp with time zone,
	"source_hash" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "error_reports_tokenHash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "report_salts" (
	"day" date PRIMARY KEY NOT NULL,
	"salt" varchar(64) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "staff_role" NOT NULL,
	"country" varchar(2),
	"locale" varchar(5),
	"granted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_roles_userId_role_country_locale_unique" UNIQUE NULLS NOT DISTINCT("user_id","role","country","locale")
);
--> statement-breakpoint
ALTER TABLE "content_versions" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "rule_versions" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "editorial_events" ADD CONSTRAINT "editorial_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_answered_by_users_id_fk" FOREIGN KEY ("answered_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_roles" ADD CONSTRAINT "staff_roles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_roles" ADD CONSTRAINT "staff_roles_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "editorial_events_item_id_index" ON "editorial_events" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "editorial_events_rule_id_index" ON "editorial_events" USING btree ("rule_id");--> statement-breakpoint
CREATE INDEX "error_reports_created_at_index" ON "error_reports" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "error_reports_source_hash_index" ON "error_reports" USING btree ("source_hash");--> statement-breakpoint
ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rule_versions" ADD CONSTRAINT "rule_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;