CREATE TABLE "attendance_ot_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attendance_record_id" uuid NOT NULL,
	"status" text DEFAULT 'AUTO' NOT NULL,
	"approved_ot15_minutes" integer DEFAULT 0 NOT NULL,
	"approved_holiday_base_minutes" integer DEFAULT 0 NOT NULL,
	"approved_holiday_ot3_minutes" integer DEFAULT 0 NOT NULL,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_ot_reviews_attendance_record_id_unique" UNIQUE("attendance_record_id")
);
--> statement-breakpoint
CREATE TABLE "attendance_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attendance_record_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"work_date" text NOT NULL,
	"session_number" integer NOT NULL,
	"clock_in_at" timestamp with time zone NOT NULL,
	"clock_in_site_id" uuid,
	"clock_in_evidence_id" uuid,
	"clock_out_at" timestamp with time zone,
	"clock_out_site_id" uuid,
	"clock_out_evidence_id" uuid,
	"duration_minutes" integer,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "attendance_evidence_record_event_uidx";--> statement-breakpoint
ALTER TABLE "employee_profiles" ADD COLUMN "work_schedule_mode" varchar(20) DEFAULT 'STANDARD' NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_ot_reviews" ADD CONSTRAINT "attendance_ot_reviews_attendance_record_id_attendance_records_id_fk" FOREIGN KEY ("attendance_record_id") REFERENCES "public"."attendance_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_ot_reviews" ADD CONSTRAINT "attendance_ot_reviews_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_attendance_record_id_attendance_records_id_fk" FOREIGN KEY ("attendance_record_id") REFERENCES "public"."attendance_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_clock_in_site_id_company_sites_id_fk" FOREIGN KEY ("clock_in_site_id") REFERENCES "public"."company_sites"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_clock_in_evidence_id_attendance_evidence_id_fk" FOREIGN KEY ("clock_in_evidence_id") REFERENCES "public"."attendance_evidence"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_clock_out_site_id_company_sites_id_fk" FOREIGN KEY ("clock_out_site_id") REFERENCES "public"."company_sites"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_clock_out_evidence_id_attendance_evidence_id_fk" FOREIGN KEY ("clock_out_evidence_id") REFERENCES "public"."attendance_evidence"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attendance_ot_reviews_status_idx" ON "attendance_ot_reviews" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_sessions_record_num_uidx" ON "attendance_sessions" USING btree ("attendance_record_id","session_number");--> statement-breakpoint
CREATE INDEX "attendance_sessions_user_date_idx" ON "attendance_sessions" USING btree ("user_id","work_date");--> statement-breakpoint
CREATE INDEX "attendance_sessions_status_idx" ON "attendance_sessions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "attendance_evidence_record_event_idx" ON "attendance_evidence" USING btree ("attendance_record_id","event_type");