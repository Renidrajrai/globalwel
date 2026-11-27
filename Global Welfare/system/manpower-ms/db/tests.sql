-- ERD v1.1 database self-test. Runs in a transaction and rolls back.
BEGIN;

CREATE TEMP TABLE test_results (label text, ok boolean, detail text);

CREATE FUNCTION pg_temp.must_fail(label text, stmt text, expect text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE succeeded boolean := false; got text := '';
BEGIN
  BEGIN
    EXECUTE stmt;
    succeeded := true;
    RAISE EXCEPTION 'undo';
  EXCEPTION WHEN OTHERS THEN
    got := SQLERRM;
  END;
  INSERT INTO pg_temp.test_results VALUES (label, (NOT succeeded) AND position(expect IN got) > 0, got);
END $$;

CREATE FUNCTION pg_temp.must_fail_deferred(label text, stmt text, expect text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE succeeded boolean := false; got text := '';
BEGIN
  BEGIN
    EXECUTE stmt;
    SET CONSTRAINTS ALL IMMEDIATE;
    succeeded := true;
    RAISE EXCEPTION 'undo';
  EXCEPTION WHEN OTHERS THEN
    got := SQLERRM;
  END;
  SET CONSTRAINTS ALL DEFERRED;
  INSERT INTO pg_temp.test_results VALUES (label, (NOT succeeded) AND position(expect IN got) > 0, got);
END $$;

INSERT INTO app_user (id, full_name, email, password_hash, role) VALUES
  (900001, 'Test CEO', 'test.ceo@example.invalid', 'x', 'CEO'),
  (900002, 'Test Staff', 'test.staff@example.invalid', 'x', 'STAFF');

INSERT INTO country (id, name, iso2, iso3) VALUES
  (900001, 'Test Country A', 'TA', 'TAA'),
  (900002, 'Test Country B', 'TB', 'TBB');

INSERT INTO overseas_agency (id, country_id, name, status) VALUES (900001, 900001, 'Test Agency', 'ACTIVE');
INSERT INTO company (id, country_id, name, status) VALUES (900001, 900002, 'Test Company', 'ACTIVE');
INSERT INTO agency_company_link (id, agency_id, company_id, started_at, status) VALUES (900001, 900001, 900001, '2026-01-01', 'ACTIVE');
INSERT INTO demand (id, agency_company_link_id, demand_reference, received_at, status) VALUES (900001, 900001, 'TEST-DEMAND-001', '2026-01-05', 'ACTIVE');
INSERT INTO job_title (id, name, active) VALUES (900001, 'TEST Cook', true);
INSERT INTO job_posting (id, demand_id, job_title_id, destination_country_id, vacancies, salary_amount, salary_currency, status)
  VALUES (900001, 900001, 900001, 900002, 5, 85000, 'NPR', 'ACTIVE');
INSERT INTO job_price_version (id, job_posting_id, standard_amount, currency, effective_from)
  VALUES (900001, 900001, 10000, 'NPR', '2026-01-01');

INSERT INTO candidate (id, candidate_code, first_name, last_name, phone, status)
  VALUES (900001, 'TEST-C-001', 'Test', 'Candidate', '9800000001', 'ACTIVE');
INSERT INTO referral_partner (id, name, status) VALUES (900001, 'TEST Partner', 'ACTIVE');
INSERT INTO stored_file (id, storage_key, original_file_name, mime_type, file_size, uploaded_by_id)
  VALUES (900001, 'test/passport-001.pdf', 'passport.pdf', 'application/pdf', 1024, 900001);
INSERT INTO candidate_passport (id, candidate_id, stored_file_id, passport_number_cipher, passport_lookup_hash, issue_date, expiry_date, is_current)
  VALUES (900001, 900001, 900001, 'TEST-CIPHER', 'TEST-PASSPORT-LOOKUP-001', '2022-01-01', '2032-01-01', true);

INSERT INTO application (id, candidate_id, referral_partner_id, used_passport_id, application_code, source_type, status, agreed_base_amount, agreed_total_snapshot, currency)
  VALUES (900001, 900001, 900001, 900001, 'TEST-APP-001', 'REFERRED', 'ACTIVE', 10000, 10000, 'NPR');
INSERT INTO application_job_preference (application_id, job_posting_id, preference_order, outcome)
  VALUES (900001, 900001, 1, 'SELECTED');
UPDATE application SET selected_job_posting_id = 900001 WHERE id = 900001;

INSERT INTO payment_plan_template (id, name, min_total_amount, max_total_amount, currency, status)
  VALUES (900001, 'TEST Plan', 0, 100000, 'NPR', 'ACTIVE');
INSERT INTO payment_plan_stage (id, payment_plan_template_id, sequence_number, milestone_name, trigger_event, percentage) VALUES
  (900001, 900001, 1, 'Offer letter', 'OFFER_LETTER_RECEIVED', 50),
  (900002, 900001, 2, 'Flight', 'FLIGHT', 50);
INSERT INTO application_payment_plan (id, application_id, payment_plan_template_id, agreed_amount_snapshot, currency)
  VALUES (900001, 900001, 900001, 10000, 'NPR');
INSERT INTO application_installment (id, application_payment_plan_id, sequence_number, milestone_name_snapshot, percentage_snapshot, amount_due) VALUES
  (900001, 900001, 1, 'Offer letter', 50, 5000),
  (900002, 900001, 2, 'Flight', 50, 5000);

INSERT INTO candidate_payment (id, application_id, amount_received, currency, payment_method)
  VALUES (900001, 900001, 5000, 'NPR', 'CASH');
INSERT INTO payment_allocation (id, candidate_payment_id, installment_id, amount)
  VALUES (900001, 900001, 900001, 5000);

INSERT INTO expense_category (id, name, scope) VALUES
  (900001, 'TEST Company category', 'COMPANY'),
  (900002, 'TEST Application category', 'BOTH');
INSERT INTO company_expense (id, application_id, expense_category_id, description, amount, currency, expense_date, payment_status, paid_at)
  VALUES (900001, 900001, 900002, 'TEST application expense', 1000, 'NPR', '2026-02-01', 'PAID', '2026-02-01');
INSERT INTO company_expense (id, expense_category_id, description, amount, currency, expense_date, payment_status, paid_at)
  VALUES (900002, 900001, 'TEST company expense', 2000, 'NPR', '2026-02-01', 'PAID', '2026-02-01');
INSERT INTO application_additional_charge (id, application_id, company_expense_id, description, amount, currency, status)
  VALUES (900001, 900001, 900001, 'TEST charge', 1000, 'NPR', 'PAID');
INSERT INTO candidate_payment (id, application_id, amount_received, currency, payment_method)
  VALUES (900002, 900001, 1000, 'NPR', 'CASH');
INSERT INTO payment_allocation (id, candidate_payment_id, additional_charge_id, amount)
  VALUES (900002, 900002, 900001, 1000);

INSERT INTO application_settlement (id, application_id, reason, total_received_snapshot, total_deductions, refund_due, currency)
  VALUES (900001, 900001, 'TEST stop', 6000, 1000, 1000, 'NPR');
INSERT INTO refund_payment (id, settlement_id, amount_refunded, currency)
  VALUES (900001, 900001, 500, 'NPR');
INSERT INTO partner_commission (id, application_id, referral_partner_id, agreed_amount, currency)
  VALUES (900001, 900001, 900001, 2000, 'NPR');
INSERT INTO commission_payment (id, commission_id, amount_paid, currency)
  VALUES (900001, 900001, 1000, 'NPR');

SELECT pg_temp.must_fail('Agency link: overlapping period is rejected',
  $q$INSERT INTO agency_company_link (agency_id, company_id, started_at, status) VALUES (900001, 900001, '2026-02-01', 'ACTIVE')$q$,
  'agency_company_link_no_overlap');

SELECT pg_temp.must_fail('Price version: overlapping period is rejected',
  $q$INSERT INTO job_price_version (job_posting_id, standard_amount, currency, effective_from) VALUES (900001, 9000, 'NPR', '2026-02-01')$q$,
  'job_price_version_no_overlap');

SELECT pg_temp.must_fail('Passport: only one current passport per candidate',
  $q$INSERT INTO candidate_passport (candidate_id, stored_file_id, passport_number_cipher, passport_lookup_hash, issue_date, expiry_date, is_current) VALUES (900001, 900001, 'X', 'TEST-PASSPORT-LOOKUP-002', '2022-01-01', '2032-01-01', true)$q$,
  'candidate_passport_one_current_per_candidate');

SELECT pg_temp.must_fail('Application document: only one current version per type',
  $q$INSERT INTO application_document (application_id, stored_file_id, document_type, verification_status, version_number, is_current) VALUES (900001, 900001, 'PCC', 'PENDING', 1, true), (900001, 900001, 'PCC', 'PENDING', 2, true)$q$,
  'application_document_one_current_type_per_application');

SELECT pg_temp.must_fail('Application: selected posting must be a preference',
  $q$INSERT INTO application (id, candidate_id, selected_job_posting_id, application_code, source_type, currency) VALUES (900002, 900001, 900001, 'TEST-APP-002', 'DIRECT', 'NPR')$q$,
  'application_id_selected_job_posting_id_fkey');

SELECT pg_temp.must_fail('Payment: negative receipt is rejected',
  $q$INSERT INTO candidate_payment (application_id, amount_received, currency) VALUES (900001, -1, 'NPR')$q$,
  'candidate_payment_non_negative');

SELECT pg_temp.must_fail('Allocation: exactly one target is required',
  $q$INSERT INTO payment_allocation (candidate_payment_id, installment_id, additional_charge_id, amount) VALUES (900001, 900001, 900001, 1)$q$,
  'payment_allocation_single_target');

SELECT pg_temp.must_fail_deferred('Allocation: receipt total must be fully allocated',
  $q$INSERT INTO candidate_payment (id, application_id, amount_received, currency) VALUES (900003, 900001, 100, 'NPR')$q$,
  'payment allocations must equal receipt total');

SELECT pg_temp.must_fail_deferred('Allocation: installment cannot be over-allocated',
  $q$INSERT INTO candidate_payment (id, application_id, amount_received, currency) VALUES (900003, 900001, 6000, 'NPR'); INSERT INTO payment_allocation (candidate_payment_id, installment_id, amount) VALUES (900003, 900001, 6000)$q$,
  'installment is over-allocated');

SELECT pg_temp.must_fail_deferred('Payment plan: active stages must total 100 percent',
  $q$INSERT INTO payment_plan_stage (payment_plan_template_id, sequence_number, milestone_name, percentage) VALUES (900001, 3, 'Extra', 10)$q$,
  'active payment plan stages must total 100 percent');

SELECT pg_temp.must_fail_deferred('Application plan: installments must match agreed amount',
  $q$INSERT INTO application_installment (application_payment_plan_id, sequence_number, milestone_name_snapshot, percentage_snapshot, amount_due) VALUES (900001, 3, 'Extra', 10, 1000)$q$,
  'application installments must total 100 percent');

SELECT pg_temp.must_fail_deferred('Refund: payments cannot exceed refund due',
  $q$INSERT INTO refund_payment (settlement_id, amount_refunded, currency) VALUES (900001, 600, 'NPR')$q$,
  'refund payments exceed refund due');

SELECT pg_temp.must_fail_deferred('Commission: payments cannot exceed agreed amount',
  $q$INSERT INTO commission_payment (commission_id, amount_paid, currency) VALUES (900001, 1500, 'NPR')$q$,
  'commission payments exceed agreed commission');

SELECT pg_temp.must_fail('Expense category: company scope cannot be used for an application expense',
  $q$INSERT INTO company_expense (application_id, expense_category_id, description, amount, currency, expense_date, payment_status) VALUES (900001, 900001, 'TEST bad scope', 1, 'NPR', '2026-03-01', 'PAID')$q$,
  'company-scope category cannot be used for an application expense');

SELECT pg_temp.must_fail('Additional charge: linked expense must belong to the same application',
  $q$INSERT INTO application_additional_charge (application_id, company_expense_id, description, amount, currency) VALUES (900002, 900001, 'TEST wrong application', 1, 'NPR')$q$,
  'linked company expense must belong to the same application');

SELECT 'PASS' AS result, label, '' AS why FROM test_results WHERE ok
UNION ALL
SELECT 'FAIL' AS result, label, left(detail, 140) AS why FROM test_results WHERE NOT ok
ORDER BY label;

SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed FROM test_results;

DO $$
DECLARE failed_count integer;
DECLARE failed_details text;
BEGIN
  SELECT count(*) INTO failed_count FROM test_results WHERE NOT ok;
  IF failed_count > 0 THEN
    SELECT string_agg(label || ': ' || detail, E'; ') INTO failed_details FROM test_results WHERE NOT ok;
    RAISE EXCEPTION '% database self-tests failed: %', failed_count, failed_details;
  END IF;
END $$;

ROLLBACK;
