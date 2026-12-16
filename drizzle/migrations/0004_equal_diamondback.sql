ALTER TABLE "leave_types" ADD COLUMN "allow_advance_leave" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN "max_advance_days" integer;