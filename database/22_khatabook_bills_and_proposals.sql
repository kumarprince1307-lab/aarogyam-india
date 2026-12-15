-- ============================================================================
-- Migration 22: KhataBook Pro — Digital Product Bills, Partial-Payment Split,
--               Flexible 2-Way Proposals (No Forced Lock) & Fast Delta Sync
-- Aarogyam India | Zero New Tables | Safe Idempotent Migration
-- Date: 2026-12-15
-- Run in Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Extend existing public.khatabook_entries table (0 new tables!)
ALTER TABLE IF EXISTS public.khatabook_entries
    ADD COLUMN IF NOT EXISTS bill_no TEXT,
    ADD COLUMN IF NOT EXISTS bill_items JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS bill_mrp_total NUMERIC(12, 2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS bill_discount_amount NUMERIC(12, 2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS paid_now_amount NUMERIC(12, 2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS linked_bill_no TEXT,
    ADD COLUMN IF NOT EXISTS proposal_status TEXT DEFAULT 'confirmed',
    ADD COLUMN IF NOT EXISTS proposed_by_mobile TEXT,
    ADD COLUMN IF NOT EXISTS counterparty_note TEXT,
    ADD COLUMN IF NOT EXISTS responded_at TIMESTAMPTZ;

-- Safe constraint for proposal_status (allows confirmed default + flexible counterparty edit/accept)
DO $$
BEGIN
    ALTER TABLE public.khatabook_entries
        DROP CONSTRAINT IF EXISTS khatabook_entries_proposal_status_check;
    ALTER TABLE public.khatabook_entries
        ADD CONSTRAINT khatabook_entries_proposal_status_check
        CHECK (proposal_status IN ('confirmed', 'pending_approval', 'edited_by_counterparty', 'rejected'));
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- Backfill existing rows cleanly so null proposal_status becomes 'confirmed'
UPDATE public.khatabook_entries
SET proposal_status = 'confirmed'
WHERE proposal_status IS NULL;

-- 2. Auto-update updated_at trigger (guarantees accurate fast Delta Sync)
CREATE OR REPLACE FUNCTION public.fn_kb_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_kb_touch_updated_at ON public.khatabook_entries;
CREATE TRIGGER trg_kb_touch_updated_at
    BEFORE UPDATE ON public.khatabook_entries
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_kb_touch_updated_at();

-- 3. High-speed indexes for 0ms Delta Sync, Bill Lookup & Pending Proposals
CREATE INDEX IF NOT EXISTS idx_kb_dist_updated
    ON public.khatabook_entries(distributor_mobile, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_kb_cust_updated
    ON public.khatabook_entries(customer_mobile, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_kb_bill_no
    ON public.khatabook_entries(bill_no)
    WHERE bill_no IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_kb_pending_proposals
    ON public.khatabook_entries(customer_mobile, proposal_status)
    WHERE proposal_status <> 'confirmed';

-- 4. RPC: Fast Zero-Egress Delta Sync (pulls ONLY new/changed rows after p_since)
CREATE OR REPLACE FUNCTION public.fn_kb_pull_delta(
    p_mobile TEXT,
    p_since TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_mob TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_mobile, ''), '\D', '', 'g'), 10);
    v_rows JSONB;
    v_server_now TIMESTAMPTZ := NOW();
BEGIN
    IF LENGTH(v_mob) <> 10 THEN
        RETURN jsonb_build_object('ok', false, 'rows', '[]'::jsonb, 'server_now', v_server_now);
    END IF;

    IF p_since IS NULL THEN
        SELECT COALESCE(jsonb_agg(row_to_json(sub)), '[]'::jsonb)
        INTO v_rows
        FROM (
            SELECT *
            FROM public.khatabook_entries
            WHERE distributor_mobile = v_mob OR customer_mobile = v_mob
            ORDER BY updated_at DESC
            LIMIT 500
        ) sub;
    ELSE
        SELECT COALESCE(jsonb_agg(row_to_json(sub)), '[]'::jsonb)
        INTO v_rows
        FROM (
            SELECT *
            FROM public.khatabook_entries
            WHERE (distributor_mobile = v_mob OR customer_mobile = v_mob)
              AND updated_at > p_since
            ORDER BY updated_at DESC
            LIMIT 500
        ) sub;
    END IF;

    RETURN jsonb_build_object(
        'ok', true,
        'is_delta', (p_since IS NOT NULL),
        'server_now', v_server_now,
        'rows', v_rows
    );
END;
$$;

-- 5. RPC: Flexible Proposal Response (No Hard Lock — Accept, Adjust/Add Note, or Reject)
CREATE OR REPLACE FUNCTION public.fn_kb_respond_proposal(
    p_entry_id UUID,
    p_actor_mobile TEXT,
    p_action TEXT DEFAULT 'accept', -- 'accept' | 'edit' | 'reject'
    p_note TEXT DEFAULT '',
    p_adjusted_amount NUMERIC DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_row RECORD;
    v_actor TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_actor_mobile, ''), '\D', '', 'g'), 10);
    v_next_status TEXT := 'confirmed';
    v_next_amt NUMERIC;
BEGIN
    SELECT * INTO v_row FROM public.khatabook_entries WHERE id = p_entry_id LIMIT 1;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'message', 'लेन-देन रिकॉर्ड नहीं मिला।');
    END IF;

    v_next_amt := v_row.amount;

    IF p_action = 'reject' THEN
        v_next_status := 'rejected';
    ELSIF p_action = 'edit' THEN
        v_next_status := 'edited_by_counterparty';
        IF p_adjusted_amount IS NOT NULL AND p_adjusted_amount > 0 THEN
            v_next_amt := ROUND(p_adjusted_amount, 2);
        END IF;
    ELSE
        v_next_status := 'confirmed';
    END IF;

    UPDATE public.khatabook_entries
    SET
        proposal_status = v_next_status,
        amount = v_next_amt,
        counterparty_note = COALESCE(NULLIF(TRIM(p_note), ''), counterparty_note),
        responded_at = NOW(),
        updated_at = NOW()
    WHERE id = p_entry_id;

    RETURN jsonb_build_object(
        'ok', true,
        'id', p_entry_id,
        'proposal_status', v_next_status,
        'amount', v_next_amt,
        'actor', v_actor
    );
END;
$$;
