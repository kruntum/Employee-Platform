CREATE TYPE "public"."error_report_status" AS ENUM('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."export_job_completeness" AS ENUM('COMPLETE', 'PARTIAL_LEGACY', 'ERROR_ONLY_PLACEHOLDER');--> statement-breakpoint
CREATE TYPE "public"."export_job_source" AS ENUM('MANUAL', 'IMPORT_CSV', 'IMPORT_EXCEL');--> statement-breakpoint
CREATE TYPE "public"."responsible_party_type" AS ENUM('COMPANY_CUSTOMS', 'OTHER_DEPARTMENT', 'CUSTOMER', 'EXTERNAL_CUSTOMS', 'OTHER');--> statement-breakpoint
CREATE TABLE "error_cost_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(32) NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "error_cost_types_code_unique" UNIQUE("code"),
	CONSTRAINT "error_cost_types_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "error_costs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"error_report_id" uuid NOT NULL,
	"cost_type_id" uuid NOT NULL,
	"amount" numeric(14, 2),
	"currency" varchar(8) DEFAULT 'THB' NOT NULL,
	"incurred_date" date,
	"note" text,
	"created_by" text,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "error_document_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(32) NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "error_document_types_code_unique" UNIQUE("code"),
	CONSTRAINT "error_document_types_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "error_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"export_job_id" uuid NOT NULL,
	"reported_date" date NOT NULL,
	"reporter_employee_id" uuid,
	"reporter_external_name" varchar(150),
	"responsible_party_type" "responsible_party_type" NOT NULL,
	"responsible_department_id" uuid,
	"responsible_employee_id" uuid,
	"responsible_position_id" uuid,
	"responsible_external_name" varchar(150),
	"document_type_id" uuid NOT NULL,
	"error_summary" varchar(255) NOT NULL,
	"error_description" text,
	"corrective_action" text,
	"status" "error_report_status" DEFAULT 'OPEN' NOT NULL,
	"raw_import_data" jsonb,
	"import_fingerprint" varchar(128),
	"created_by" text,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "error_reports_import_fingerprint_unique" UNIQUE("import_fingerprint")
);
--> statement-breakpoint
CREATE TABLE "export_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_code" varchar(80) NOT NULL,
	"export_date" date NOT NULL,
	"invoice_no" varchar(100) NOT NULL,
	"container_no" varchar(100),
	"shipment_ref" varchar(100),
	"document_type_id" uuid,
	"operator_department_id" uuid,
	"operator_employee_id" uuid,
	"operator_position_id" uuid,
	"source" "export_job_source" DEFAULT 'MANUAL' NOT NULL,
	"data_completeness" "export_job_completeness" DEFAULT 'COMPLETE' NOT NULL,
	"raw_import_data" jsonb,
	"created_by" text,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "export_jobs_job_code_unique" UNIQUE("job_code")
);
--> statement-breakpoint
ALTER TABLE "error_costs" ADD CONSTRAINT "error_costs_error_report_id_error_reports_id_fk" FOREIGN KEY ("error_report_id") REFERENCES "public"."error_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_costs" ADD CONSTRAINT "error_costs_cost_type_id_error_cost_types_id_fk" FOREIGN KEY ("cost_type_id") REFERENCES "public"."error_cost_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_costs" ADD CONSTRAINT "error_costs_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_costs" ADD CONSTRAINT "error_costs_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_export_job_id_export_jobs_id_fk" FOREIGN KEY ("export_job_id") REFERENCES "public"."export_jobs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_reporter_employee_id_employee_profiles_id_fk" FOREIGN KEY ("reporter_employee_id") REFERENCES "public"."employee_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_responsible_department_id_departments_id_fk" FOREIGN KEY ("responsible_department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_responsible_employee_id_employee_profiles_id_fk" FOREIGN KEY ("responsible_employee_id") REFERENCES "public"."employee_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_responsible_position_id_positions_id_fk" FOREIGN KEY ("responsible_position_id") REFERENCES "public"."positions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_document_type_id_error_document_types_id_fk" FOREIGN KEY ("document_type_id") REFERENCES "public"."error_document_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_document_type_id_error_document_types_id_fk" FOREIGN KEY ("document_type_id") REFERENCES "public"."error_document_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_operator_department_id_departments_id_fk" FOREIGN KEY ("operator_department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_operator_employee_id_employee_profiles_id_fk" FOREIGN KEY ("operator_employee_id") REFERENCES "public"."employee_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_operator_position_id_positions_id_fk" FOREIGN KEY ("operator_position_id") REFERENCES "public"."positions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "error_cost_types_active_idx" ON "error_cost_types" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "error_costs_report_idx" ON "error_costs" USING btree ("error_report_id");--> statement-breakpoint
CREATE INDEX "error_costs_type_idx" ON "error_costs" USING btree ("cost_type_id");--> statement-breakpoint
CREATE INDEX "error_costs_currency_idx" ON "error_costs" USING btree ("currency");--> statement-breakpoint
CREATE INDEX "error_document_types_active_idx" ON "error_document_types" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "error_reports_export_job_idx" ON "error_reports" USING btree ("export_job_id");--> statement-breakpoint
CREATE INDEX "error_reports_reported_date_idx" ON "error_reports" USING btree ("reported_date");--> statement-breakpoint
CREATE INDEX "error_reports_party_type_idx" ON "error_reports" USING btree ("responsible_party_type");--> statement-breakpoint
CREATE INDEX "error_reports_resp_dept_idx" ON "error_reports" USING btree ("responsible_department_id");--> statement-breakpoint
CREATE INDEX "error_reports_resp_emp_idx" ON "error_reports" USING btree ("responsible_employee_id");--> statement-breakpoint
CREATE INDEX "error_reports_doc_type_idx" ON "error_reports" USING btree ("document_type_id");--> statement-breakpoint
CREATE INDEX "error_reports_status_idx" ON "error_reports" USING btree ("status");--> statement-breakpoint
CREATE INDEX "export_jobs_export_date_idx" ON "export_jobs" USING btree ("export_date");--> statement-breakpoint
CREATE INDEX "export_jobs_invoice_idx" ON "export_jobs" USING btree ("invoice_no");--> statement-breakpoint
CREATE INDEX "export_jobs_container_idx" ON "export_jobs" USING btree ("container_no");--> statement-breakpoint
CREATE INDEX "export_jobs_operator_dept_idx" ON "export_jobs" USING btree ("operator_department_id");--> statement-breakpoint
CREATE INDEX "export_jobs_operator_emp_idx" ON "export_jobs" USING btree ("operator_employee_id");--> statement-breakpoint
CREATE INDEX "export_jobs_completeness_idx" ON "export_jobs" USING btree ("data_completeness");