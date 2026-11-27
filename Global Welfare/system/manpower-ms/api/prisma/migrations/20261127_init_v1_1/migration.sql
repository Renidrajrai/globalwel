-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('CEO', 'STAFF');

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "expense_category_scope" AS ENUM ('COMPANY', 'APPLICATION', 'BOTH');

-- CreateTable
CREATE TABLE "app_user" (
    "id" SERIAL NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "user_role" NOT NULL,
    "status" "user_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login_at" TIMESTAMPTZ(3),

    CONSTRAINT "app_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" UUID NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token_hash" TEXT NOT NULL,
    "csrf_token" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "before_data" JSONB,
    "after_data" JSONB,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "country" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "iso2" CHAR(2) NOT NULL,
    "iso3" CHAR(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "country_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "overseas_agency" (
    "id" SERIAL NOT NULL,
    "country_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "contact_name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "overseas_agency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company" (
    "id" SERIAL NOT NULL,
    "country_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "contact_name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agency_company_link" (
    "id" SERIAL NOT NULL,
    "agency_id" INTEGER NOT NULL,
    "company_id" INTEGER NOT NULL,
    "started_at" DATE NOT NULL,
    "ended_at" DATE,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,

    CONSTRAINT "agency_company_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demand" (
    "id" SERIAL NOT NULL,
    "agency_company_link_id" INTEGER NOT NULL,
    "demand_reference" TEXT NOT NULL,
    "external_reference" TEXT,
    "received_at" DATE NOT NULL,
    "expires_at" DATE,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,

    CONSTRAINT "demand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_title" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "job_title_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_posting" (
    "id" SERIAL NOT NULL,
    "demand_id" INTEGER NOT NULL,
    "job_title_id" INTEGER NOT NULL,
    "destination_country_id" INTEGER,
    "vacancies" INTEGER NOT NULL,
    "salary_amount" DECIMAL(14,2) NOT NULL,
    "salary_currency" CHAR(3) NOT NULL,
    "requirements" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "job_posting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_price_version" (
    "id" SERIAL NOT NULL,
    "job_posting_id" INTEGER NOT NULL,
    "standard_amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "notes" TEXT,

    CONSTRAINT "job_price_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_component" (
    "id" SERIAL NOT NULL,
    "job_price_version_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "description" TEXT,

    CONSTRAINT "price_component_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "candidate" (
    "id" SERIAL NOT NULL,
    "candidate_code" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "date_of_birth" DATE,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referral_partner" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "referral_partner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stored_file" (
    "id" SERIAL NOT NULL,
    "storage_key" TEXT NOT NULL,
    "original_file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" BIGINT NOT NULL,
    "checksum" TEXT,
    "uploaded_by_id" INTEGER NOT NULL,
    "uploaded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stored_file_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "candidate_passport" (
    "id" SERIAL NOT NULL,
    "candidate_id" INTEGER NOT NULL,
    "stored_file_id" INTEGER NOT NULL,
    "passport_number_cipher" TEXT NOT NULL,
    "passport_lookup_hash" TEXT NOT NULL,
    "issue_date" DATE NOT NULL,
    "expiry_date" DATE NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "candidate_passport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "candidate_document" (
    "id" SERIAL NOT NULL,
    "candidate_id" INTEGER NOT NULL,
    "stored_file_id" INTEGER NOT NULL,
    "document_type" TEXT NOT NULL,
    "version_number" INTEGER NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "candidate_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_candidate_document" (
    "application_id" INTEGER NOT NULL,
    "candidate_document_id" INTEGER NOT NULL,
    "purpose" TEXT,
    "included_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "candidate_id" INTEGER,

    CONSTRAINT "application_candidate_document_pkey" PRIMARY KEY ("application_id","candidate_document_id")
);

-- CreateTable
CREATE TABLE "application" (
    "id" SERIAL NOT NULL,
    "candidate_id" INTEGER NOT NULL,
    "referral_partner_id" INTEGER,
    "used_passport_id" INTEGER,
    "selected_job_posting_id" INTEGER,
    "price_version_id" INTEGER,
    "application_code" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ON_HOLD',
    "hold_reason" TEXT,
    "agreed_base_amount" DECIMAL(14,2),
    "agreed_total_snapshot" DECIMAL(14,2),
    "currency" CHAR(3) NOT NULL,
    "applied_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMPTZ(3),

    CONSTRAINT "application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_job_preference" (
    "application_id" INTEGER NOT NULL,
    "job_posting_id" INTEGER NOT NULL,
    "preference_order" INTEGER NOT NULL,
    "outcome" TEXT,
    "added_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_job_preference_pkey" PRIMARY KEY ("application_id","job_posting_id")
);

-- CreateTable
CREATE TABLE "application_document" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "stored_file_id" INTEGER NOT NULL,
    "document_type" TEXT NOT NULL,
    "document_number" TEXT,
    "issue_date" DATE,
    "expiry_date" DATE,
    "verification_status" TEXT NOT NULL DEFAULT 'PENDING',
    "version_number" INTEGER NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_timeline_event" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "performed_by_id" INTEGER,
    "event_type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "from_status" TEXT,
    "to_status" TEXT,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_timeline_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_interview" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "job_posting_id" INTEGER,
    "round_type" TEXT NOT NULL,
    "scheduled_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "result" TEXT,
    "notes" TEXT,
    "recorded_by_id" INTEGER,

    CONSTRAINT "application_interview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_deployment" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "sent_to_company_at" TIMESTAMPTZ(3),
    "sent_to" TEXT,
    "departed_nepal_at" TIMESTAMPTZ(3),
    "flight_reference" TEXT,
    "arrived_at" TIMESTAMPTZ(3),
    "joined_company_at" TIMESTAMPTZ(3),
    "notes" TEXT,
    "updated_by_id" INTEGER,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_deployment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_plan_template" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "min_total_amount" DECIMAL(14,2),
    "max_total_amount" DECIMAL(14,2),
    "currency" CHAR(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "payment_plan_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_plan_stage" (
    "id" SERIAL NOT NULL,
    "payment_plan_template_id" INTEGER NOT NULL,
    "sequence_number" INTEGER NOT NULL,
    "milestone_name" TEXT NOT NULL,
    "trigger_event" TEXT,
    "percentage" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "payment_plan_stage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_payment_plan" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "payment_plan_template_id" INTEGER NOT NULL,
    "agreed_amount_snapshot" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_payment_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_installment" (
    "id" SERIAL NOT NULL,
    "application_payment_plan_id" INTEGER NOT NULL,
    "sequence_number" INTEGER NOT NULL,
    "milestone_name_snapshot" TEXT NOT NULL,
    "trigger_event_snapshot" TEXT,
    "percentage_snapshot" DECIMAL(5,2) NOT NULL,
    "amount_due" DECIMAL(14,2) NOT NULL,
    "triggered_at" TIMESTAMPTZ(3),
    "due_date" DATE,
    "status" TEXT NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "application_installment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "candidate_payment" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "amount_received" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "payment_method" TEXT,
    "transaction_reference" TEXT,
    "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "received_by_id" INTEGER,
    "receipt_file_id" INTEGER,

    CONSTRAINT "candidate_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocation" (
    "id" SERIAL NOT NULL,
    "candidate_payment_id" INTEGER NOT NULL,
    "installment_id" INTEGER,
    "additional_charge_id" INTEGER,
    "amount" DECIMAL(14,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_allocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_price_component" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "component_name" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,

    CONSTRAINT "application_price_component_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_additional_charge" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "company_expense_id" INTEGER,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "charged_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_additional_charge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_settlement" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "total_received_snapshot" DECIMAL(14,2) NOT NULL,
    "total_deductions" DECIMAL(14,2) NOT NULL,
    "refund_due" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "calculated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recorded_by_id" INTEGER,

    CONSTRAINT "application_settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settlement_line" (
    "id" SERIAL NOT NULL,
    "settlement_id" INTEGER NOT NULL,
    "company_expense_id" INTEGER,
    "deduction_type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "retained_amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,

    CONSTRAINT "settlement_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refund_payment" (
    "id" SERIAL NOT NULL,
    "settlement_id" INTEGER NOT NULL,
    "amount_refunded" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "payment_method" TEXT,
    "transaction_reference" TEXT,
    "refunded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paid_by_id" INTEGER,
    "receipt_file_id" INTEGER,

    CONSTRAINT "refund_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_commission" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "referral_partner_id" INTEGER NOT NULL,
    "agreed_amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "set_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_commission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commission_payment" (
    "id" SERIAL NOT NULL,
    "commission_id" INTEGER NOT NULL,
    "amount_paid" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "payment_method" TEXT,
    "transaction_reference" TEXT,
    "paid_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paid_by_id" INTEGER,

    CONSTRAINT "commission_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_category" (
    "id" SERIAL NOT NULL,
    "parent_category_id" INTEGER,
    "name" TEXT NOT NULL,
    "scope" "expense_category_scope" NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "expense_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_expense" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER,
    "expense_category_id" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "payee" TEXT,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "expense_date" DATE NOT NULL,
    "expense_frequency" TEXT,
    "payment_status" TEXT NOT NULL,
    "paid_at" DATE,
    "payment_method" TEXT,
    "reference" TEXT,
    "receipt_file_id" INTEGER,
    "recorded_by_id" INTEGER,

    CONSTRAINT "company_expense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "app_user_email_key" ON "app_user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_hash_key" ON "session"("token_hash");

-- CreateIndex
CREATE INDEX "session_user_id_idx" ON "session"("user_id");

-- CreateIndex
CREATE INDEX "audit_log_occurred_at_idx" ON "audit_log"("occurred_at");

-- CreateIndex
CREATE INDEX "audit_log_user_id_idx" ON "audit_log"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "country_name_key" ON "country"("name");

-- CreateIndex
CREATE UNIQUE INDEX "country_iso2_key" ON "country"("iso2");

-- CreateIndex
CREATE UNIQUE INDEX "country_iso3_key" ON "country"("iso3");

-- CreateIndex
CREATE INDEX "overseas_agency_country_id_idx" ON "overseas_agency"("country_id");

-- CreateIndex
CREATE INDEX "company_country_id_idx" ON "company"("country_id");

-- CreateIndex
CREATE INDEX "agency_company_link_agency_id_company_id_started_at_idx" ON "agency_company_link"("agency_id", "company_id", "started_at");

-- CreateIndex
CREATE INDEX "agency_company_link_status_idx" ON "agency_company_link"("status");

-- CreateIndex
CREATE UNIQUE INDEX "demand_demand_reference_key" ON "demand"("demand_reference");

-- CreateIndex
CREATE INDEX "demand_status_idx" ON "demand"("status");

-- CreateIndex
CREATE UNIQUE INDEX "job_title_name_key" ON "job_title"("name");

-- CreateIndex
CREATE INDEX "job_posting_demand_id_idx" ON "job_posting"("demand_id");

-- CreateIndex
CREATE INDEX "job_posting_job_title_id_idx" ON "job_posting"("job_title_id");

-- CreateIndex
CREATE INDEX "job_price_version_job_posting_id_effective_from_idx" ON "job_price_version"("job_posting_id", "effective_from");

-- CreateIndex
CREATE INDEX "price_component_job_price_version_id_idx" ON "price_component"("job_price_version_id");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_candidate_code_key" ON "candidate"("candidate_code");

-- CreateIndex
CREATE INDEX "candidate_phone_idx" ON "candidate"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "stored_file_storage_key_key" ON "stored_file"("storage_key");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_passport_passport_lookup_hash_key" ON "candidate_passport"("passport_lookup_hash");

-- CreateIndex
CREATE INDEX "candidate_passport_candidate_id_idx" ON "candidate_passport"("candidate_id");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_passport_id_candidate_id_key" ON "candidate_passport"("id", "candidate_id");

-- CreateIndex
CREATE INDEX "candidate_document_candidate_id_document_type_idx" ON "candidate_document"("candidate_id", "document_type");

-- CreateIndex
CREATE UNIQUE INDEX "application_application_code_key" ON "application"("application_code");

-- CreateIndex
CREATE INDEX "application_candidate_id_idx" ON "application"("candidate_id");

-- CreateIndex
CREATE INDEX "application_status_idx" ON "application"("status");

-- CreateIndex
CREATE UNIQUE INDEX "application_id_selected_job_posting_id_key" ON "application"("id", "selected_job_posting_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_id_candidate_id_key" ON "application"("id", "candidate_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_id_referral_partner_id_key" ON "application"("id", "referral_partner_id");

-- CreateIndex
CREATE INDEX "application_job_preference_job_posting_id_idx" ON "application_job_preference"("job_posting_id");

-- CreateIndex
CREATE INDEX "application_document_application_id_document_type_idx" ON "application_document"("application_id", "document_type");

-- CreateIndex
CREATE INDEX "application_timeline_event_application_id_occurred_at_idx" ON "application_timeline_event"("application_id", "occurred_at");

-- CreateIndex
CREATE INDEX "application_interview_application_id_idx" ON "application_interview"("application_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_deployment_application_id_key" ON "application_deployment"("application_id");

-- CreateIndex
CREATE INDEX "payment_plan_template_status_idx" ON "payment_plan_template"("status");

-- CreateIndex
CREATE UNIQUE INDEX "payment_plan_stage_payment_plan_template_id_sequence_number_key" ON "payment_plan_stage"("payment_plan_template_id", "sequence_number");

-- CreateIndex
CREATE UNIQUE INDEX "application_payment_plan_application_id_key" ON "application_payment_plan"("application_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_installment_application_payment_plan_id_sequenc_key" ON "application_installment"("application_payment_plan_id", "sequence_number");

-- CreateIndex
CREATE INDEX "candidate_payment_application_id_idx" ON "candidate_payment"("application_id");

-- CreateIndex
CREATE INDEX "payment_allocation_candidate_payment_id_idx" ON "payment_allocation"("candidate_payment_id");

-- CreateIndex
CREATE INDEX "payment_allocation_installment_id_idx" ON "payment_allocation"("installment_id");

-- CreateIndex
CREATE INDEX "payment_allocation_additional_charge_id_idx" ON "payment_allocation"("additional_charge_id");

-- CreateIndex
CREATE INDEX "application_price_component_application_id_idx" ON "application_price_component"("application_id");

-- CreateIndex
CREATE INDEX "application_additional_charge_application_id_idx" ON "application_additional_charge"("application_id");

-- CreateIndex
CREATE INDEX "application_additional_charge_company_expense_id_idx" ON "application_additional_charge"("company_expense_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_settlement_application_id_key" ON "application_settlement"("application_id");

-- CreateIndex
CREATE INDEX "settlement_line_settlement_id_idx" ON "settlement_line"("settlement_id");

-- CreateIndex
CREATE INDEX "settlement_line_company_expense_id_idx" ON "settlement_line"("company_expense_id");

-- CreateIndex
CREATE INDEX "refund_payment_settlement_id_idx" ON "refund_payment"("settlement_id");

-- CreateIndex
CREATE UNIQUE INDEX "partner_commission_application_id_key" ON "partner_commission"("application_id");

-- CreateIndex
CREATE UNIQUE INDEX "partner_commission_application_id_referral_partner_id_key" ON "partner_commission"("application_id", "referral_partner_id");

-- CreateIndex
CREATE INDEX "commission_payment_commission_id_idx" ON "commission_payment"("commission_id");

-- CreateIndex
CREATE INDEX "expense_category_parent_category_id_idx" ON "expense_category"("parent_category_id");

-- CreateIndex
CREATE UNIQUE INDEX "expense_category_parent_category_id_name_key" ON "expense_category"("parent_category_id", "name");

-- CreateIndex
CREATE INDEX "company_expense_application_id_idx" ON "company_expense"("application_id");

-- CreateIndex
CREATE INDEX "company_expense_expense_date_idx" ON "company_expense"("expense_date");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "overseas_agency" ADD CONSTRAINT "overseas_agency_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company" ADD CONSTRAINT "company_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agency_company_link" ADD CONSTRAINT "agency_company_link_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "overseas_agency"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agency_company_link" ADD CONSTRAINT "agency_company_link_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demand" ADD CONSTRAINT "demand_agency_company_link_id_fkey" FOREIGN KEY ("agency_company_link_id") REFERENCES "agency_company_link"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_posting" ADD CONSTRAINT "job_posting_demand_id_fkey" FOREIGN KEY ("demand_id") REFERENCES "demand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_posting" ADD CONSTRAINT "job_posting_job_title_id_fkey" FOREIGN KEY ("job_title_id") REFERENCES "job_title"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_posting" ADD CONSTRAINT "job_posting_destination_country_id_fkey" FOREIGN KEY ("destination_country_id") REFERENCES "country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_price_version" ADD CONSTRAINT "job_price_version_job_posting_id_fkey" FOREIGN KEY ("job_posting_id") REFERENCES "job_posting"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_component" ADD CONSTRAINT "price_component_job_price_version_id_fkey" FOREIGN KEY ("job_price_version_id") REFERENCES "job_price_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stored_file" ADD CONSTRAINT "stored_file_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_passport" ADD CONSTRAINT "candidate_passport_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_passport" ADD CONSTRAINT "candidate_passport_stored_file_id_fkey" FOREIGN KEY ("stored_file_id") REFERENCES "stored_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_document" ADD CONSTRAINT "candidate_document_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_document" ADD CONSTRAINT "candidate_document_stored_file_id_fkey" FOREIGN KEY ("stored_file_id") REFERENCES "stored_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_candidate_document" ADD CONSTRAINT "application_candidate_document_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_candidate_document" ADD CONSTRAINT "application_candidate_document_candidate_document_id_fkey" FOREIGN KEY ("candidate_document_id") REFERENCES "candidate_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_candidate_document" ADD CONSTRAINT "application_candidate_document_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application" ADD CONSTRAINT "application_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application" ADD CONSTRAINT "application_referral_partner_id_fkey" FOREIGN KEY ("referral_partner_id") REFERENCES "referral_partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application" ADD CONSTRAINT "application_used_passport_id_candidate_id_fkey" FOREIGN KEY ("used_passport_id", "candidate_id") REFERENCES "candidate_passport"("id", "candidate_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application" ADD CONSTRAINT "application_selected_job_posting_id_fkey" FOREIGN KEY ("selected_job_posting_id") REFERENCES "job_posting"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application" ADD CONSTRAINT "application_price_version_id_fkey" FOREIGN KEY ("price_version_id") REFERENCES "job_price_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application" ADD CONSTRAINT "application_id_selected_job_posting_id_fkey" FOREIGN KEY ("id", "selected_job_posting_id") REFERENCES "application_job_preference"("application_id", "job_posting_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_job_preference" ADD CONSTRAINT "application_job_preference_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_job_preference" ADD CONSTRAINT "application_job_preference_job_posting_id_fkey" FOREIGN KEY ("job_posting_id") REFERENCES "job_posting"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_document" ADD CONSTRAINT "application_document_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_document" ADD CONSTRAINT "application_document_stored_file_id_fkey" FOREIGN KEY ("stored_file_id") REFERENCES "stored_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_timeline_event" ADD CONSTRAINT "application_timeline_event_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_timeline_event" ADD CONSTRAINT "application_timeline_event_performed_by_id_fkey" FOREIGN KEY ("performed_by_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_interview" ADD CONSTRAINT "application_interview_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_interview" ADD CONSTRAINT "application_interview_job_posting_id_fkey" FOREIGN KEY ("job_posting_id") REFERENCES "job_posting"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_interview" ADD CONSTRAINT "application_interview_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_deployment" ADD CONSTRAINT "application_deployment_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_deployment" ADD CONSTRAINT "application_deployment_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_plan_stage" ADD CONSTRAINT "payment_plan_stage_payment_plan_template_id_fkey" FOREIGN KEY ("payment_plan_template_id") REFERENCES "payment_plan_template"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_payment_plan" ADD CONSTRAINT "application_payment_plan_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_payment_plan" ADD CONSTRAINT "application_payment_plan_payment_plan_template_id_fkey" FOREIGN KEY ("payment_plan_template_id") REFERENCES "payment_plan_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_installment" ADD CONSTRAINT "application_installment_application_payment_plan_id_fkey" FOREIGN KEY ("application_payment_plan_id") REFERENCES "application_payment_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_payment" ADD CONSTRAINT "candidate_payment_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_payment" ADD CONSTRAINT "candidate_payment_received_by_id_fkey" FOREIGN KEY ("received_by_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_payment" ADD CONSTRAINT "candidate_payment_receipt_file_id_fkey" FOREIGN KEY ("receipt_file_id") REFERENCES "stored_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_candidate_payment_id_fkey" FOREIGN KEY ("candidate_payment_id") REFERENCES "candidate_payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_installment_id_fkey" FOREIGN KEY ("installment_id") REFERENCES "application_installment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_additional_charge_id_fkey" FOREIGN KEY ("additional_charge_id") REFERENCES "application_additional_charge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_price_component" ADD CONSTRAINT "application_price_component_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_additional_charge" ADD CONSTRAINT "application_additional_charge_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_additional_charge" ADD CONSTRAINT "application_additional_charge_company_expense_id_fkey" FOREIGN KEY ("company_expense_id") REFERENCES "company_expense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_settlement" ADD CONSTRAINT "application_settlement_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_settlement" ADD CONSTRAINT "application_settlement_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "settlement_line" ADD CONSTRAINT "settlement_line_settlement_id_fkey" FOREIGN KEY ("settlement_id") REFERENCES "application_settlement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "settlement_line" ADD CONSTRAINT "settlement_line_company_expense_id_fkey" FOREIGN KEY ("company_expense_id") REFERENCES "company_expense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_payment" ADD CONSTRAINT "refund_payment_settlement_id_fkey" FOREIGN KEY ("settlement_id") REFERENCES "application_settlement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_payment" ADD CONSTRAINT "refund_payment_paid_by_id_fkey" FOREIGN KEY ("paid_by_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_payment" ADD CONSTRAINT "refund_payment_receipt_file_id_fkey" FOREIGN KEY ("receipt_file_id") REFERENCES "stored_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_commission" ADD CONSTRAINT "partner_commission_application_id_referral_partner_id_fkey" FOREIGN KEY ("application_id", "referral_partner_id") REFERENCES "application"("id", "referral_partner_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_commission" ADD CONSTRAINT "partner_commission_referral_partner_id_fkey" FOREIGN KEY ("referral_partner_id") REFERENCES "referral_partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_payment" ADD CONSTRAINT "commission_payment_commission_id_fkey" FOREIGN KEY ("commission_id") REFERENCES "partner_commission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_payment" ADD CONSTRAINT "commission_payment_paid_by_id_fkey" FOREIGN KEY ("paid_by_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_category" ADD CONSTRAINT "expense_category_parent_category_id_fkey" FOREIGN KEY ("parent_category_id") REFERENCES "expense_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_expense" ADD CONSTRAINT "company_expense_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_expense" ADD CONSTRAINT "company_expense_expense_category_id_fkey" FOREIGN KEY ("expense_category_id") REFERENCES "expense_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_expense" ADD CONSTRAINT "company_expense_receipt_file_id_fkey" FOREIGN KEY ("receipt_file_id") REFERENCES "stored_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_expense" ADD CONSTRAINT "company_expense_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "agency_company_link" ADD CONSTRAINT "agency_company_link_no_overlap" EXCLUDE USING gist ("agency_id" WITH =, "company_id" WITH =, daterange("started_at", "ended_at", '[]') WITH &&);

ALTER TABLE "job_price_version" ADD CONSTRAINT "job_price_version_no_overlap" EXCLUDE USING gist ("job_posting_id" WITH =, daterange("effective_from", "effective_to", '[]') WITH &&);

CREATE UNIQUE INDEX "candidate_passport_one_current_per_candidate" ON "candidate_passport"("candidate_id") WHERE "is_current";

CREATE UNIQUE INDEX "candidate_document_one_current_type_per_candidate" ON "candidate_document"("candidate_id", "document_type") WHERE "is_current";

CREATE UNIQUE INDEX "application_document_one_current_type_per_application" ON "application_document"("application_id", "document_type") WHERE "is_current";

ALTER TABLE "agency_company_link" ADD CONSTRAINT "agency_company_link_period_valid" CHECK ("ended_at" IS NULL OR "ended_at" >= "started_at");

ALTER TABLE "demand" ADD CONSTRAINT "demand_period_valid" CHECK ("expires_at" IS NULL OR "expires_at" >= "received_at");

ALTER TABLE "job_posting" ADD CONSTRAINT "job_posting_non_negative" CHECK ("vacancies" >= 0 AND "salary_amount" >= 0);

ALTER TABLE "job_price_version" ADD CONSTRAINT "job_price_version_period_valid" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "job_price_version" ADD CONSTRAINT "job_price_version_non_negative" CHECK ("standard_amount" >= 0);

ALTER TABLE "price_component" ADD CONSTRAINT "price_component_non_negative" CHECK ("amount" >= 0);

ALTER TABLE "candidate_passport" ADD CONSTRAINT "candidate_passport_dates_valid" CHECK ("expiry_date" >= "issue_date");

ALTER TABLE "application" ADD CONSTRAINT "application_amounts_non_negative" CHECK (("agreed_base_amount" IS NULL OR "agreed_base_amount" >= 0) AND ("agreed_total_snapshot" IS NULL OR "agreed_total_snapshot" >= 0));

ALTER TABLE "application_deployment" ADD CONSTRAINT "application_deployment_milestone_order" CHECK (("departed_nepal_at" IS NULL OR "sent_to_company_at" IS NULL OR "departed_nepal_at" >= "sent_to_company_at") AND ("arrived_at" IS NULL OR "departed_nepal_at" IS NULL OR "arrived_at" >= "departed_nepal_at") AND ("joined_company_at" IS NULL OR "arrived_at" IS NULL OR "joined_company_at" >= "arrived_at"));

ALTER TABLE "payment_plan_template" ADD CONSTRAINT "payment_plan_template_status_valid" CHECK ("status" IN ('DRAFT', 'ACTIVE', 'ARCHIVED'));

ALTER TABLE "payment_plan_template" ADD CONSTRAINT "payment_plan_template_range_valid" CHECK ("min_total_amount" IS NULL OR "max_total_amount" IS NULL OR "min_total_amount" <= "max_total_amount");

ALTER TABLE "payment_plan_stage" ADD CONSTRAINT "payment_plan_stage_percentage_valid" CHECK ("percentage" >= 0 AND "percentage" <= 100);

ALTER TABLE "application_installment" ADD CONSTRAINT "application_installment_snapshot_valid" CHECK ("percentage_snapshot" >= 0 AND "percentage_snapshot" <= 100 AND "amount_due" >= 0);

ALTER TABLE "candidate_payment" ADD CONSTRAINT "candidate_payment_non_negative" CHECK ("amount_received" >= 0);

ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_single_target" CHECK (("installment_id" IS NULL) <> ("additional_charge_id" IS NULL));

ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_positive" CHECK ("amount" > 0);

ALTER TABLE "application_price_component" ADD CONSTRAINT "application_price_component_non_negative" CHECK ("amount" >= 0);

ALTER TABLE "application_additional_charge" ADD CONSTRAINT "application_additional_charge_non_negative" CHECK ("amount" >= 0);

ALTER TABLE "application_settlement" ADD CONSTRAINT "application_settlement_non_negative" CHECK ("total_received_snapshot" >= 0 AND "total_deductions" >= 0 AND "refund_due" >= 0);

ALTER TABLE "settlement_line" ADD CONSTRAINT "settlement_line_non_negative" CHECK ("retained_amount" >= 0);

ALTER TABLE "refund_payment" ADD CONSTRAINT "refund_payment_non_negative" CHECK ("amount_refunded" >= 0);

ALTER TABLE "partner_commission" ADD CONSTRAINT "partner_commission_non_negative" CHECK ("agreed_amount" >= 0);

ALTER TABLE "commission_payment" ADD CONSTRAINT "commission_payment_non_negative" CHECK ("amount_paid" >= 0);

ALTER TABLE "company_expense" ADD CONSTRAINT "company_expense_non_negative" CHECK ("amount" >= 0);

CREATE FUNCTION enforce_payment_allocation_totals() RETURNS trigger AS $$
DECLARE
    payment_ids INTEGER[];
    payment_id INTEGER;
    allocated NUMERIC(14,2);
    received NUMERIC(14,2);
BEGIN
    IF TG_OP = 'DELETE' THEN
        payment_ids := ARRAY[OLD.candidate_payment_id];
    ELSIF TG_OP = 'UPDATE' AND OLD.candidate_payment_id <> NEW.candidate_payment_id THEN
        payment_ids := ARRAY[OLD.candidate_payment_id, NEW.candidate_payment_id];
    ELSE
        payment_ids := ARRAY[NEW.candidate_payment_id];
    END IF;

    FOREACH payment_id IN ARRAY payment_ids LOOP
        PERFORM 1 FROM "candidate_payment" WHERE "id" = payment_id FOR UPDATE;
        SELECT COALESCE(SUM("amount"), 0) INTO allocated FROM "payment_allocation" WHERE "candidate_payment_id" = payment_id;
        SELECT "amount_received" INTO received FROM "candidate_payment" WHERE "id" = payment_id;
        IF received IS NOT NULL AND allocated <> received THEN
            RAISE EXCEPTION 'payment allocations must equal receipt total';
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER payment_allocation_totals AFTER INSERT OR UPDATE OR DELETE ON "payment_allocation" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_payment_allocation_totals();

CREATE FUNCTION enforce_candidate_payment_allocation_total() RETURNS trigger AS $$
DECLARE
    allocated NUMERIC(14,2);
BEGIN
    PERFORM 1 FROM "candidate_payment" WHERE "id" = NEW.id FOR UPDATE;
    SELECT COALESCE(SUM("amount"), 0) INTO allocated FROM "payment_allocation" WHERE "candidate_payment_id" = NEW.id;
    IF allocated <> NEW.amount_received THEN
        RAISE EXCEPTION 'payment allocations must equal receipt total';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER candidate_payment_allocation_total AFTER INSERT OR UPDATE OF amount_received ON "candidate_payment" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_candidate_payment_allocation_total();

CREATE FUNCTION enforce_payment_allocation_target_limits() RETURNS trigger AS $$
DECLARE
    installment_id INTEGER;
    charge_id INTEGER;
    allocated NUMERIC(14,2);
    due NUMERIC(14,2);
BEGIN
    IF TG_OP = 'DELETE' THEN
        installment_id := OLD.installment_id;
        charge_id := OLD.additional_charge_id;
    ELSE
        installment_id := NEW.installment_id;
        charge_id := NEW.additional_charge_id;
    END IF;

    IF installment_id IS NOT NULL THEN
        PERFORM 1 FROM "application_installment" WHERE "id" = installment_id FOR UPDATE;
        SELECT COALESCE(SUM("amount"), 0) INTO allocated FROM "payment_allocation" WHERE "installment_id" = installment_id;
        SELECT "amount_due" INTO due FROM "application_installment" WHERE "id" = installment_id;
        IF due IS NOT NULL AND allocated > due THEN
            RAISE EXCEPTION 'installment is over-allocated';
        END IF;
    END IF;

    IF charge_id IS NOT NULL THEN
        PERFORM 1 FROM "application_additional_charge" WHERE "id" = charge_id FOR UPDATE;
        SELECT COALESCE(SUM("amount"), 0) INTO allocated FROM "payment_allocation" WHERE "additional_charge_id" = charge_id;
        SELECT "amount" INTO due FROM "application_additional_charge" WHERE "id" = charge_id;
        IF due IS NOT NULL AND allocated > due THEN
            RAISE EXCEPTION 'additional charge is over-allocated';
        END IF;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER payment_allocation_target_limits AFTER INSERT OR UPDATE OR DELETE ON "payment_allocation" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_payment_allocation_target_limits();

CREATE FUNCTION enforce_payment_allocation_same_application() RETURNS trigger AS $$
DECLARE
    payment_application_id INTEGER;
    target_application_id INTEGER;
BEGIN
    IF NEW.installment_id IS NULL AND NEW.additional_charge_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT "application_id" INTO payment_application_id FROM "candidate_payment" WHERE "id" = NEW.candidate_payment_id;

    IF NEW.installment_id IS NOT NULL THEN
        SELECT p."application_id" INTO target_application_id FROM "application_installment" i JOIN "application_payment_plan" p ON p."id" = i."application_payment_plan_id" WHERE i."id" = NEW.installment_id;
    ELSIF NEW.additional_charge_id IS NOT NULL THEN
        SELECT "application_id" INTO target_application_id FROM "application_additional_charge" WHERE "id" = NEW.additional_charge_id;
    END IF;

    IF payment_application_id IS DISTINCT FROM target_application_id THEN
        RAISE EXCEPTION 'payment allocation must stay within one application';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payment_allocation_same_application BEFORE INSERT OR UPDATE ON "payment_allocation" FOR EACH ROW EXECUTE FUNCTION enforce_payment_allocation_same_application();

CREATE FUNCTION enforce_payment_plan_template_stages() RETURNS trigger AS $$
DECLARE
    template_id INTEGER;
    template_status TEXT;
    total NUMERIC(5,2);
BEGIN
    IF TG_TABLE_NAME = 'payment_plan_template' THEN
        template_id := NEW.id;
        template_status := NEW.status;
    ELSIF TG_OP = 'DELETE' THEN
        template_id := OLD.payment_plan_template_id;
        SELECT "status" INTO template_status FROM "payment_plan_template" WHERE "id" = template_id;
    ELSE
        template_id := NEW.payment_plan_template_id;
        SELECT "status" INTO template_status FROM "payment_plan_template" WHERE "id" = template_id;
    END IF;

    IF template_status IS DISTINCT FROM 'ACTIVE' THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(SUM("percentage"), 0) INTO total FROM "payment_plan_stage" WHERE "payment_plan_template_id" = template_id;
    IF total <> 100 THEN
        RAISE EXCEPTION 'active payment plan stages must total 100 percent';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER payment_plan_template_stages AFTER INSERT OR UPDATE OF status ON "payment_plan_template" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_payment_plan_template_stages();

CREATE CONSTRAINT TRIGGER payment_plan_stage_total AFTER INSERT OR UPDATE OR DELETE ON "payment_plan_stage" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_payment_plan_template_stages();

CREATE FUNCTION enforce_application_installment_snapshots() RETURNS trigger AS $$
DECLARE
    plan_id INTEGER;
    agreed NUMERIC(14,2);
    total_percentage NUMERIC(5,2);
    total_amount NUMERIC(14,2);
BEGIN
    IF TG_TABLE_NAME = 'application_payment_plan' THEN
        plan_id := NEW.id;
    ELSIF TG_OP = 'DELETE' THEN
        plan_id := OLD.application_payment_plan_id;
    ELSE
        plan_id := NEW.application_payment_plan_id;
    END IF;

    SELECT "agreed_amount_snapshot" INTO agreed FROM "application_payment_plan" WHERE "id" = plan_id;
    IF agreed IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(SUM("percentage_snapshot"), 0), COALESCE(SUM("amount_due"), 0) INTO total_percentage, total_amount FROM "application_installment" WHERE "application_payment_plan_id" = plan_id;
    IF total_percentage <> 100 OR total_amount <> agreed THEN
        RAISE EXCEPTION 'application installments must total 100 percent and the agreed amount';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER application_payment_plan_snapshots AFTER INSERT OR UPDATE OF agreed_amount_snapshot ON "application_payment_plan" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_application_installment_snapshots();

CREATE CONSTRAINT TRIGGER application_installment_snapshots AFTER INSERT OR UPDATE OR DELETE ON "application_installment" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_application_installment_snapshots();

CREATE FUNCTION enforce_refund_totals() RETURNS trigger AS $$
DECLARE
    settlement_id INTEGER;
    refunded NUMERIC(14,2);
    allowed NUMERIC(14,2);
BEGIN
    IF TG_TABLE_NAME = 'application_settlement' THEN
        settlement_id := NEW.id;
    ELSIF TG_OP = 'DELETE' THEN
        settlement_id := OLD.settlement_id;
    ELSE
        settlement_id := NEW.settlement_id;
    END IF;

    PERFORM 1 FROM "application_settlement" WHERE "id" = settlement_id FOR UPDATE;
    SELECT COALESCE(SUM("amount_refunded"), 0) INTO refunded FROM "refund_payment" WHERE "settlement_id" = settlement_id;
    SELECT "refund_due" INTO allowed FROM "application_settlement" WHERE "id" = settlement_id;
    IF allowed IS NOT NULL AND refunded > allowed THEN
        RAISE EXCEPTION 'refund payments exceed refund due';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER refund_payment_totals AFTER INSERT OR UPDATE OR DELETE ON "refund_payment" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_refund_totals();

CREATE CONSTRAINT TRIGGER settlement_refund_total AFTER INSERT OR UPDATE OF refund_due ON "application_settlement" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_refund_totals();

CREATE FUNCTION enforce_commission_payment_totals() RETURNS trigger AS $$
DECLARE
    commission_id INTEGER;
    paid NUMERIC(14,2);
    allowed NUMERIC(14,2);
BEGIN
    IF TG_TABLE_NAME = 'partner_commission' THEN
        commission_id := NEW.id;
    ELSIF TG_OP = 'DELETE' THEN
        commission_id := OLD.commission_id;
    ELSE
        commission_id := NEW.commission_id;
    END IF;

    PERFORM 1 FROM "partner_commission" WHERE "id" = commission_id FOR UPDATE;
    SELECT COALESCE(SUM("amount_paid"), 0) INTO paid FROM "commission_payment" WHERE "commission_id" = commission_id;
    SELECT "agreed_amount" INTO allowed FROM "partner_commission" WHERE "id" = commission_id;
    IF allowed IS NOT NULL AND paid > allowed THEN
        RAISE EXCEPTION 'commission payments exceed agreed commission';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER commission_payment_totals AFTER INSERT OR UPDATE OR DELETE ON "commission_payment" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_commission_payment_totals();

CREATE CONSTRAINT TRIGGER partner_commission_total AFTER INSERT OR UPDATE OF agreed_amount ON "partner_commission" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_commission_payment_totals();

CREATE FUNCTION enforce_company_expense_category_scope() RETURNS trigger AS $$
DECLARE
    category_scope "expense_category_scope";
BEGIN
    SELECT "scope" INTO category_scope FROM "expense_category" WHERE "id" = NEW.expense_category_id;
    IF NEW.application_id IS NULL AND category_scope = 'APPLICATION' THEN
        RAISE EXCEPTION 'application-scope category requires an application';
    END IF;
    IF NEW.application_id IS NOT NULL AND category_scope = 'COMPANY' THEN
        RAISE EXCEPTION 'company-scope category cannot be used for an application expense';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER company_expense_category_scope BEFORE INSERT OR UPDATE ON "company_expense" FOR EACH ROW EXECUTE FUNCTION enforce_company_expense_category_scope();

CREATE FUNCTION enforce_additional_charge_expense_application() RETURNS trigger AS $$
DECLARE
    expense_application_id INTEGER;
BEGIN
    IF NEW.company_expense_id IS NULL THEN
        RETURN NEW;
    END IF;
    SELECT "application_id" INTO expense_application_id FROM "company_expense" WHERE "id" = NEW.company_expense_id;
    IF expense_application_id IS DISTINCT FROM NEW.application_id THEN
        RAISE EXCEPTION 'linked company expense must belong to the same application';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER additional_charge_expense_application BEFORE INSERT OR UPDATE ON "application_additional_charge" FOR EACH ROW EXECUTE FUNCTION enforce_additional_charge_expense_application();

CREATE FUNCTION enforce_application_candidate_document_candidate() RETURNS trigger AS $$
DECLARE
    document_candidate_id INTEGER;
BEGIN
    IF NEW.candidate_id IS NULL THEN
        RETURN NEW;
    END IF;
    SELECT "candidate_id" INTO document_candidate_id FROM "candidate_document" WHERE "id" = NEW.candidate_document_id;
    IF document_candidate_id IS DISTINCT FROM NEW.candidate_id THEN
        RAISE EXCEPTION 'application document candidate must match the linked candidate document';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER application_candidate_document_candidate BEFORE INSERT OR UPDATE ON "application_candidate_document" FOR EACH ROW EXECUTE FUNCTION enforce_application_candidate_document_candidate();
