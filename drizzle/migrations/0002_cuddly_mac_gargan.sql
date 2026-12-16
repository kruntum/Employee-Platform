CREATE TABLE "attendance_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attendance_record_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"event_type" text NOT NULL,
	"storage_object_id" uuid NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"accuracy_meters" double precision NOT NULL,
	"detected_site_id" uuid NOT NULL,
	"matched_geofence_id" uuid NOT NULL,
	"distance_meters" double precision NOT NULL,
	"validation_result" text DEFAULT 'ACCEPTED' NOT NULL,
	"is_suspicious" boolean DEFAULT false NOT NULL,
	"suspicious_reason" text,
	"idempotency_key" text NOT NULL,
	"server_timestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"work_date" text NOT NULL,
	"check_in_at" timestamp with time zone,
	"check_in_site_id" uuid,
	"check_out_at" timestamp with time zone,
	"check_out_site_id" uuid,
	"status" text DEFAULT 'CHECKED_IN' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_validation_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"event_type" text NOT NULL,
	"result" text NOT NULL,
	"latitude" double precision,
	"longitude" double precision,
	"accuracy_meters" double precision,
	"matched_site_id" uuid,
	"matched_geofence_id" uuid,
	"distance_meters" double precision,
	"reason" text,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_sites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name_th" text NOT NULL,
	"name_en" text NOT NULL,
	"address" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_sites_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "site_geofences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_id" uuid NOT NULL,
	"name" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"radius_meters" integer DEFAULT 150 NOT NULL,
	"priority" integer DEFAULT 10 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trusted_device_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" text NOT NULL,
	"user_id" text NOT NULL,
	"device_label" text,
	"platform" text,
	"is_pwa_standalone" boolean DEFAULT false NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trusted_device_sessions_session_id_unique" UNIQUE("session_id")
);
--> statement-breakpoint
CREATE TABLE "storage_objects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bucket" text NOT NULL,
	"object_key" text NOT NULL,
	"category" text NOT NULL,
	"mime_type" text NOT NULL,
	"byte_size" integer NOT NULL,
	"width" integer,
	"height" integer,
	"sha256" text NOT NULL,
	"owner_user_id" text,
	"related_attendance_id" uuid,
	"retention_until" timestamp with time zone NOT NULL,
	"deletion_status" text DEFAULT 'ACTIVE' NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "storage_objects_object_key_unique" UNIQUE("object_key")
);
--> statement-breakpoint
ALTER TABLE "attendance_evidence" ADD CONSTRAINT "attendance_evidence_attendance_record_id_attendance_records_id_fk" FOREIGN KEY ("attendance_record_id") REFERENCES "public"."attendance_records"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_evidence" ADD CONSTRAINT "attendance_evidence_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_evidence" ADD CONSTRAINT "attendance_evidence_storage_object_id_storage_objects_id_fk" FOREIGN KEY ("storage_object_id") REFERENCES "public"."storage_objects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_evidence" ADD CONSTRAINT "attendance_evidence_detected_site_id_company_sites_id_fk" FOREIGN KEY ("detected_site_id") REFERENCES "public"."company_sites"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_evidence" ADD CONSTRAINT "attendance_evidence_matched_geofence_id_site_geofences_id_fk" FOREIGN KEY ("matched_geofence_id") REFERENCES "public"."site_geofences"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_check_in_site_id_company_sites_id_fk" FOREIGN KEY ("check_in_site_id") REFERENCES "public"."company_sites"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_check_out_site_id_company_sites_id_fk" FOREIGN KEY ("check_out_site_id") REFERENCES "public"."company_sites"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_validation_events" ADD CONSTRAINT "attendance_validation_events_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_validation_events" ADD CONSTRAINT "attendance_validation_events_matched_site_id_company_sites_id_fk" FOREIGN KEY ("matched_site_id") REFERENCES "public"."company_sites"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_validation_events" ADD CONSTRAINT "attendance_validation_events_matched_geofence_id_site_geofences_id_fk" FOREIGN KEY ("matched_geofence_id") REFERENCES "public"."site_geofences"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_geofences" ADD CONSTRAINT "site_geofences_site_id_company_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."company_sites"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trusted_device_sessions" ADD CONSTRAINT "trusted_device_sessions_session_id_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trusted_device_sessions" ADD CONSTRAINT "trusted_device_sessions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_objects" ADD CONSTRAINT "storage_objects_owner_user_id_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_evidence_record_event_uidx" ON "attendance_evidence" USING btree ("attendance_record_id","event_type");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_evidence_idempotency_uidx" ON "attendance_evidence" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "attendance_evidence_user_idx" ON "attendance_evidence" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "attendance_evidence_site_idx" ON "attendance_evidence" USING btree ("detected_site_id");--> statement-breakpoint
CREATE INDEX "attendance_evidence_server_ts_idx" ON "attendance_evidence" USING btree ("server_timestamp");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_records_user_work_date_uidx" ON "attendance_records" USING btree ("user_id","work_date");--> statement-breakpoint
CREATE INDEX "attendance_records_work_date_idx" ON "attendance_records" USING btree ("work_date");--> statement-breakpoint
CREATE INDEX "attendance_records_check_in_site_idx" ON "attendance_records" USING btree ("check_in_site_id");--> statement-breakpoint
CREATE INDEX "attendance_validation_events_user_idx" ON "attendance_validation_events" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "attendance_validation_events_result_idx" ON "attendance_validation_events" USING btree ("result");--> statement-breakpoint
CREATE INDEX "attendance_validation_events_created_at_idx" ON "attendance_validation_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "company_sites_is_active_idx" ON "company_sites" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "site_geofences_site_id_idx" ON "site_geofences" USING btree ("site_id");--> statement-breakpoint
CREATE INDEX "site_geofences_is_active_idx" ON "site_geofences" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "trusted_device_sessions_user_idx" ON "trusted_device_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "trusted_device_sessions_last_seen_idx" ON "trusted_device_sessions" USING btree ("last_seen_at");--> statement-breakpoint
CREATE INDEX "storage_objects_owner_idx" ON "storage_objects" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "storage_objects_category_idx" ON "storage_objects" USING btree ("category");--> statement-breakpoint
CREATE INDEX "storage_objects_attendance_idx" ON "storage_objects" USING btree ("related_attendance_id");--> statement-breakpoint
CREATE INDEX "storage_objects_deletion_status_idx" ON "storage_objects" USING btree ("deletion_status");--> statement-breakpoint
CREATE INDEX "storage_objects_retention_until_idx" ON "storage_objects" USING btree ("retention_until");