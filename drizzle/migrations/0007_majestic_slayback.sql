CREATE TABLE "field_check_ins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"job_type_id" uuid,
	"type" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"accuracy_meters" double precision NOT NULL,
	"is_low_accuracy" boolean DEFAULT false NOT NULL,
	"detected_site_id" uuid,
	"distance_meters" double precision,
	"storage_object_id" uuid NOT NULL,
	"idempotency_key" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "field_job_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"color" text DEFAULT '#3B82F6' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "field_job_types_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "field_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"work_date" text NOT NULL,
	"status" text DEFAULT 'ONGOING' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"is_force_ended" boolean DEFAULT false NOT NULL,
	"force_end_reason" text,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "field_check_ins" ADD CONSTRAINT "field_check_ins_job_id_field_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."field_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_check_ins" ADD CONSTRAINT "field_check_ins_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_check_ins" ADD CONSTRAINT "field_check_ins_job_type_id_field_job_types_id_fk" FOREIGN KEY ("job_type_id") REFERENCES "public"."field_job_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_check_ins" ADD CONSTRAINT "field_check_ins_detected_site_id_company_sites_id_fk" FOREIGN KEY ("detected_site_id") REFERENCES "public"."company_sites"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_check_ins" ADD CONSTRAINT "field_check_ins_storage_object_id_storage_objects_id_fk" FOREIGN KEY ("storage_object_id") REFERENCES "public"."storage_objects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_jobs" ADD CONSTRAINT "field_jobs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "field_check_ins_idempotency_uidx" ON "field_check_ins" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "field_check_ins_job_id_idx" ON "field_check_ins" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "field_check_ins_user_id_idx" ON "field_check_ins" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "field_check_ins_checked_at_idx" ON "field_check_ins" USING btree ("checked_at");--> statement-breakpoint
CREATE INDEX "field_job_types_is_active_idx" ON "field_job_types" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "field_jobs_user_status_idx" ON "field_jobs" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "field_jobs_work_date_idx" ON "field_jobs" USING btree ("work_date");--> statement-breakpoint
CREATE INDEX "field_jobs_started_at_idx" ON "field_jobs" USING btree ("started_at");