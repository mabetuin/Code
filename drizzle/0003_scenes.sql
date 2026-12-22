ALTER TYPE "public"."content_kind" ADD VALUE 'scene';--> statement-breakpoint
CREATE TABLE "scenes" (
	"item_id" uuid PRIMARY KEY NOT NULL,
	"definition" jsonb NOT NULL,
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "scenes" ADD CONSTRAINT "scenes_item_id_content_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."content_items"("id") ON DELETE no action ON UPDATE no action;