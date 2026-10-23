ALTER TABLE "questions" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "questions" ALTER COLUMN "required" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "forms" ADD COLUMN "theme" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "forms" ADD COLUMN "settings" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "description" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "settings" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
DROP TYPE "public"."question_type";--> statement-breakpoint
-- Carry choice options into the new per-field settings.
UPDATE "questions" SET "settings" = jsonb_build_object('options', "options") WHERE jsonb_array_length("options") > 0;
