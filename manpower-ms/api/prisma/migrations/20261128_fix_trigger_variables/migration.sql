CREATE OR REPLACE FUNCTION enforce_payment_allocation_totals() RETURNS trigger AS $$
DECLARE
    v_payment_ids INTEGER[];
    v_payment_id INTEGER;
    v_allocated NUMERIC(14,2);
    v_received NUMERIC(14,2);
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_payment_ids := ARRAY[OLD.candidate_payment_id];
    ELSIF TG_OP = 'UPDATE' AND OLD.candidate_payment_id <> NEW.candidate_payment_id THEN
        v_payment_ids := ARRAY[OLD.candidate_payment_id, NEW.candidate_payment_id];
    ELSE
        v_payment_ids := ARRAY[NEW.candidate_payment_id];
    END IF;

    FOREACH v_payment_id IN ARRAY v_payment_ids LOOP
        PERFORM 1 FROM "candidate_payment" WHERE "id" = v_payment_id FOR UPDATE;
        SELECT COALESCE(SUM("amount"), 0) INTO v_allocated FROM "payment_allocation" WHERE "candidate_payment_id" = v_payment_id;
        SELECT "amount_received" INTO v_received FROM "candidate_payment" WHERE "id" = v_payment_id;
        IF v_received IS NOT NULL AND v_allocated <> v_received THEN
            RAISE EXCEPTION 'payment allocations must equal receipt total';
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION enforce_candidate_payment_allocation_total() RETURNS trigger AS $$
DECLARE
    v_allocated NUMERIC(14,2);
BEGIN
    PERFORM 1 FROM "candidate_payment" WHERE "id" = NEW.id FOR UPDATE;
    SELECT COALESCE(SUM("amount"), 0) INTO v_allocated FROM "payment_allocation" WHERE "candidate_payment_id" = NEW.id;
    IF v_allocated <> NEW.amount_received THEN
        RAISE EXCEPTION 'payment allocations must equal receipt total';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION enforce_payment_allocation_target_limits() RETURNS trigger AS $$
DECLARE
    v_installment_id INTEGER;
    v_charge_id INTEGER;
    v_allocated NUMERIC(14,2);
    v_due NUMERIC(14,2);
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_installment_id := OLD.installment_id;
        v_charge_id := OLD.additional_charge_id;
    ELSE
        v_installment_id := NEW.installment_id;
        v_charge_id := NEW.additional_charge_id;
    END IF;

    IF v_installment_id IS NOT NULL THEN
        PERFORM 1 FROM "application_installment" WHERE "id" = v_installment_id FOR UPDATE;
        SELECT COALESCE(SUM("amount"), 0) INTO v_allocated FROM "payment_allocation" WHERE "installment_id" = v_installment_id;
        SELECT "amount_due" INTO v_due FROM "application_installment" WHERE "id" = v_installment_id;
        IF v_due IS NOT NULL AND v_allocated > v_due THEN
            RAISE EXCEPTION 'installment is over-allocated';
        END IF;
    END IF;

    IF v_charge_id IS NOT NULL THEN
        PERFORM 1 FROM "application_additional_charge" WHERE "id" = v_charge_id FOR UPDATE;
        SELECT COALESCE(SUM("amount"), 0) INTO v_allocated FROM "payment_allocation" WHERE "additional_charge_id" = v_charge_id;
        SELECT "amount" INTO v_due FROM "application_additional_charge" WHERE "id" = v_charge_id;
        IF v_due IS NOT NULL AND v_allocated > v_due THEN
            RAISE EXCEPTION 'additional charge is over-allocated';
        END IF;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION enforce_refund_totals() RETURNS trigger AS $$
DECLARE
    v_settlement_id INTEGER;
    v_refunded NUMERIC(14,2);
    v_allowed NUMERIC(14,2);
BEGIN
    IF TG_TABLE_NAME = 'application_settlement' THEN
        v_settlement_id := NEW.id;
    ELSIF TG_OP = 'DELETE' THEN
        v_settlement_id := OLD.settlement_id;
    ELSE
        v_settlement_id := NEW.settlement_id;
    END IF;

    PERFORM 1 FROM "application_settlement" WHERE "id" = v_settlement_id FOR UPDATE;
    SELECT COALESCE(SUM("amount_refunded"), 0) INTO v_refunded FROM "refund_payment" WHERE "settlement_id" = v_settlement_id;
    SELECT "refund_due" INTO v_allowed FROM "application_settlement" WHERE "id" = v_settlement_id;
    IF v_allowed IS NOT NULL AND v_refunded > v_allowed THEN
        RAISE EXCEPTION 'refund payments exceed refund due';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION enforce_commission_payment_totals() RETURNS trigger AS $$
DECLARE
    v_commission_id INTEGER;
    v_paid NUMERIC(14,2);
    v_allowed NUMERIC(14,2);
BEGIN
    IF TG_TABLE_NAME = 'partner_commission' THEN
        v_commission_id := NEW.id;
    ELSIF TG_OP = 'DELETE' THEN
        v_commission_id := OLD.commission_id;
    ELSE
        v_commission_id := NEW.commission_id;
    END IF;

    PERFORM 1 FROM "partner_commission" WHERE "id" = v_commission_id FOR UPDATE;
    SELECT COALESCE(SUM("amount_paid"), 0) INTO v_paid FROM "commission_payment" WHERE "commission_id" = v_commission_id;
    SELECT "agreed_amount" INTO v_allowed FROM "partner_commission" WHERE "id" = v_commission_id;
    IF v_allowed IS NOT NULL AND v_paid > v_allowed THEN
        RAISE EXCEPTION 'commission payments exceed agreed commission';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
