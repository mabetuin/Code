ALTER TYPE "public"."content_kind" ADD VALUE 'question';--> statement-breakpoint
CREATE TABLE "exam_formats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"config" jsonb NOT NULL,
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
CREATE TABLE "questions" (
	"item_id" uuid PRIMARY KEY NOT NULL,
	"weight" integer NOT NULL,
	"lesson_slug" varchar(120),
	"lesson_country_code" varchar(2),
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN "theme" varchar(20);--> statement-breakpoint
ALTER TABLE "exam_formats" ADD CONSTRAINT "exam_formats_country_code_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "public"."countries"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exam_formats_country_code_index" ON "exam_formats" USING btree ("country_code");