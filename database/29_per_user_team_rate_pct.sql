-- =========================================================================
-- MIGRATION 29: Per-User Persistent Team Turnover Commission Rate (3% / 4% / 5%)
-- Zero new tables. Safe additive column + per-user auto/manual closing RPC.
-- Rules:
--   1. User (Income Tab / My Account) OR Admin can save a member's team_rate_pct (3, 4, or 5).
--      Once set, it stays persistent across cycles until explicitly changed (or reset to NULL = Auto).
--   2. When team_rate_pct IS NULL (Auto mode):
--        Effective Total Income = previous_total_income + sum of closed cycle payouts
--        (Weekly Saturday-to-Friday Retail income is NEVER added into Total Income).
--        > 50,000 => 5%, > 25,000 => 4%, otherwise default 3%.
--   3. Generation slab remains unchanged (10k:3%, 20k:4%, 40k:5%, 80k:6%, 1.2L:7%, 1.6L:8%).
-- =========================================================================

ALTER TABLE public.team_network_nodes
    ADD COLUMN IF NOT EXISTS team_rate_pct SMALLINT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_team_network_nodes_team_rate_pct'
    ) THEN
        ALTER TABLE public.team_network_nodes
            ADD CONSTRAINT chk_team_network_nodes_team_rate_pct
            CHECK (team_rate_pct IS NULL OR team_rate_pct IN (3, 4, 5));
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.fn_set_member_team_rate(
    p_member_mobile TEXT,
    p_actor_mobile TEXT,
    p_actor_role TEXT DEFAULT 'user',
    p_team_rate_pct INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_is_master_admin BOOLEAN := (
        p_actor_role = 'admin'
        AND p_actor_mobile IN ('7974422572', '7049294111')
    );
    v_clean_rate SMALLINT := NULL;
BEGIN
    IF NULLIF(TRIM(COALESCE(p_member_mobile, '')), '') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'message', 'मोबाइल नंबर आवश्यक है।');
    END IF;
    IF NOT v_is_master_admin AND COALESCE(p_actor_mobile, '') <> COALESCE(p_member_mobile, '') THEN
        RETURN jsonb_build_object('ok', false, 'status', 'unauthorized', 'message', 'केवल स्वयं यूज़र या Admin ही टीम कमीशन % बदल सकते हैं।');
    END IF;

    IF p_team_rate_pct IS NOT NULL THEN
        IF p_team_rate_pct NOT IN (3, 4, 5) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'टीम कमीशन % केवल 3, 4 या 5 हो सकता है।');
        END IF;
        v_clean_rate := p_team_rate_pct::SMALLINT;
    END IF;

    UPDATE public.team_network_nodes
    SET team_rate_pct = v_clean_rate, updated_at = NOW()
    WHERE member_mobile = p_member_mobile;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'status', 'not_found', 'message', 'यह सदस्य नेटवर्क में नहीं मिला।');
    END IF;

    RETURN jsonb_build_object('ok', true, 'member_mobile', p_member_mobile, 'team_rate_pct', v_clean_rate);
END;
$$;

-- Updated Zero-Egress Admin Closing RPC: Uses EACH member's OWN team_rate_pct or Total Income Tier
-- (No global % prompt required at closing time; Weekly Sat-Fri Retail income never merged)
CREATE OR REPLACE FUNCTION public.fn_admin_close_cycle(
    p_cycle_key TEXT,
    p_next_cycle_key TEXT,
    p_admin_mobile TEXT,
    p_team_pct NUMERIC DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_row RECORD;
    v_tot_pwr NUMERIC;
    v_wrk NUMERIC;
    v_matched NUMERIC;
    v_rem_cf NUMERIC;
    v_g1_ach NUMERIC;
    v_gen_pct NUMERIC;
    v_eff_income NUMERIC;
    v_member_rate NUMERIC;
    v_gross NUMERIC;
    v_net_payout NUMERIC;
    v_closed_cnt INT := 0;
    v_total_payout NUMERIC := 0;
    v_has_carry BOOLEAN := FALSE;
BEGIN
    IF COALESCE(p_admin_mobile, '') NOT IN ('7974422572', '7049294111') THEN
        RETURN jsonb_build_object('ok', false, 'status', 'unauthorized', 'message', 'केवल Master Admin ही साइकिल क्लोज़िंग चला सकते हैं।');
    END IF;

    IF NULLIF(TRIM(COALESCE(p_cycle_key, '')), '') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'message', 'साइकिल कोड आवश्यक है।');
    END IF;

    FOR v_row IN
        SELECT
            t.*,
            n.team_rate_pct AS node_saved_rate,
            COALESCE(n.previous_total_income, 0) AS node_prev_income,
            COALESCE((
                SELECT SUM(COALESCE(tc.closed_net_payout, 0))
                FROM public.team_cycle_targets tc
                WHERE tc.member_mobile = t.member_mobile
                  AND COALESCE(tc.is_closed, FALSE) = TRUE
                  AND tc.cycle_key <> p_cycle_key
            ), 0) AS prior_closed_income
        FROM public.team_cycle_targets t
        LEFT JOIN public.team_network_nodes n ON n.member_mobile = t.member_mobile
        WHERE t.cycle_key = p_cycle_key
          AND COALESCE(t.is_closed, FALSE) = FALSE
    LOOP
        v_tot_pwr := GREATEST(0, COALESCE(v_row.power_carry_forward, 0) + COALESCE(v_row.team1_achieved, 0));
        v_wrk := GREATEST(0, COALESCE(v_row.team2_achieved, 0));
        v_matched := LEAST(v_tot_pwr, v_wrk);
        v_rem_cf := GREATEST(0, v_tot_pwr - v_wrk);
        v_g1_ach := GREATEST(0, COALESCE(v_row.gen1_business_achieved, 0));

        v_gen_pct := CASE
            WHEN v_g1_ach >= 160000 THEN 8
            WHEN v_g1_ach >= 120000 THEN 7
            WHEN v_g1_ach >= 80000 THEN 6
            WHEN v_g1_ach >= 40000 THEN 5
            WHEN v_g1_ach >= 20000 THEN 4
            WHEN v_g1_ach >= 10000 THEN 3
            ELSE 0
        END;

        v_eff_income := GREATEST(0, COALESCE(v_row.node_prev_income, 0)) + GREATEST(0, COALESCE(v_row.prior_closed_income, 0));
        v_member_rate := CASE
            WHEN COALESCE(v_row.node_saved_rate, 0) IN (3, 4, 5) THEN v_row.node_saved_rate
            WHEN v_eff_income > 50000 THEN 5
            WHEN v_eff_income > 25000 THEN 4
            ELSE 3
        END;

        v_gross := ROUND((v_g1_ach * v_gen_pct) / 100.0) + ROUND((v_matched * (v_member_rate * 2)) / 100.0);
        v_net_payout := ROUND(v_gross * 0.86);

        UPDATE public.team_cycle_targets
        SET
            is_closed = TRUE,
            closed_net_payout = v_net_payout,
            closed_matched_amount = v_matched,
            closed_remaining_power_cf = v_rem_cf,
            closed_at = NOW(),
            is_frozen = TRUE,
            updated_at = NOW()
        WHERE id = v_row.id;

        v_has_carry := (v_rem_cf > 0)
            OR (COALESCE(v_row.self_target, 0) > 0)
            OR (COALESCE(v_row.consumer_target, 0) > 0)
            OR (COALESCE(v_row.assigned_by_upline_target, 0) > 0)
            OR (COALESCE(v_row.team1_target, 0) > 0)
            OR (COALESCE(v_row.team2_target, 0) > 0)
            OR (COALESCE(v_row.team2_watch_target, 0) > 0)
            OR (COALESCE(v_row.gen1_business_target, 0) > 0);

        IF NULLIF(TRIM(COALESCE(p_next_cycle_key, '')), '') IS NOT NULL AND v_has_carry THEN
            INSERT INTO public.team_cycle_targets (
                cycle_key, member_mobile, power_carry_forward,
                self_target, consumer_target, assigned_by_upline_target,
                team1_target, team2_target, team2_watch_target, watch_total_target,
                downline_target_sum, effective_total_target, gen1_business_target, gen_team_target,
                self_achieved, consumer_achieved, team1_achieved, team2_achieved,
                team_achieved_sum, gen1_business_achieved, gen_team_achieved,
                is_frozen, target_status
            )
            VALUES (
                p_next_cycle_key, v_row.member_mobile, v_rem_cf,
                COALESCE(v_row.self_target, 0), COALESCE(v_row.consumer_target, 0), COALESCE(v_row.assigned_by_upline_target, 0),
                COALESCE(v_row.team1_target, 0), COALESCE(v_row.team2_target, 0), COALESCE(v_row.team2_watch_target, 0), COALESCE(v_row.watch_total_target, 0),
                COALESCE(v_row.downline_target_sum, 0), COALESCE(v_row.effective_total_target, 0), COALESCE(v_row.gen1_business_target, 0), COALESCE(v_row.gen_team_target, 0),
                0, 0, 0, 0, 0, 0, 0,
                FALSE, 'draft'
            )
            ON CONFLICT (cycle_key, member_mobile)
            DO UPDATE SET
                power_carry_forward = CASE WHEN EXCLUDED.power_carry_forward > 0 THEN EXCLUDED.power_carry_forward ELSE public.team_cycle_targets.power_carry_forward END,
                self_target = GREATEST(public.team_cycle_targets.self_target, EXCLUDED.self_target),
                consumer_target = GREATEST(public.team_cycle_targets.consumer_target, EXCLUDED.consumer_target),
                assigned_by_upline_target = GREATEST(public.team_cycle_targets.assigned_by_upline_target, EXCLUDED.assigned_by_upline_target),
                team1_target = GREATEST(public.team_cycle_targets.team1_target, EXCLUDED.team1_target),
                team2_target = GREATEST(public.team_cycle_targets.team2_target, EXCLUDED.team2_target),
                team2_watch_target = GREATEST(public.team_cycle_targets.team2_watch_target, EXCLUDED.team2_watch_target),
                watch_total_target = GREATEST(public.team_cycle_targets.watch_total_target, EXCLUDED.watch_total_target),
                downline_target_sum = GREATEST(public.team_cycle_targets.downline_target_sum, EXCLUDED.downline_target_sum),
                effective_total_target = GREATEST(public.team_cycle_targets.effective_total_target, EXCLUDED.effective_total_target),
                gen1_business_target = GREATEST(public.team_cycle_targets.gen1_business_target, EXCLUDED.gen1_business_target),
                gen_team_target = GREATEST(public.team_cycle_targets.gen_team_target, EXCLUDED.gen_team_target),
                is_frozen = FALSE,
                target_status = 'draft',
                updated_at = NOW();
        END IF;

        v_closed_cnt := v_closed_cnt + 1;
        v_total_payout := v_total_payout + v_net_payout;
    END LOOP;

    RETURN jsonb_build_object(
        'ok', true,
        'cycle_key', p_cycle_key,
        'next_cycle_key', p_next_cycle_key,
        'closed_count', v_closed_cnt,
        'total_payout_distributed', v_total_payout,
        'per_user_rates_applied', true,
        'targets_carried_unfrozen', true
    );
END;
$$;
