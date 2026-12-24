-- =========================================================================
-- MIGRATION 31: Bulletproof Closing Reset + Power Minus Working + Active Cycle Sync
-- Fixes 3 bugs discovered after closing audit:
--   1. ON CONFLICT (cycle_key, member_mobile) DO UPDATE now ALWAYS resets all
--      *_achieved columns to 0 (previously pre-existing next-cycle rows kept old amounts).
--   2. ON CONFLICT DO UPDATE always sets power_carry_forward = EXCLUDED.power_carry_forward
--      even when 0 (so consumed Power clears cleanly instead of sticking to old value).
--   3. Closing automatically switches site_configs.smart_etailer_config.active_cycle_key
--      (and cycle dates) to p_next_cycle_key so BOTH Admin Panel & MyTeam Watch/Radar
--      immediately show the fresh cycle with 0 Achievement and subtracted Power CF.
--   4. One-time safe repair at bottom transitions any stuck already-closed cycle to its
--      next open cycle cleanly.
-- =========================================================================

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
    v_total_matched NUMERIC := 0;
    v_total_rem_cf NUMERIC := 0;
    v_next_key TEXT := NULLIF(TRIM(COALESCE(p_next_cycle_key, '')), '');
    v_cfg JSONB := '{}'::jsonb;
    v_cy_year INT;
    v_cy_month INT;
    v_cy_slot TEXT;
    v_next_year INT;
    v_next_month INT;
    v_start_date TEXT;
    v_end_date TEXT;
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
        -- Power pool = Carried Power + Team 1 Business; Working = Team 2 Business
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

        -- Lock & record closed cycle audit figures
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

        -- Carry remaining Power CF & editable targets forward to next cycle with ALL achievements strictly 0
        IF v_next_key IS NOT NULL THEN
            INSERT INTO public.team_cycle_targets (
                cycle_key, member_mobile, power_carry_forward,
                self_target, consumer_target, assigned_by_upline_target,
                team1_target, team2_target, team2_watch_target, watch_total_target,
                downline_target_sum, effective_total_target, gen1_business_target, gen_team_target,
                self_achieved, consumer_achieved, team1_achieved, team2_achieved,
                team_achieved_sum, gen1_business_achieved, gen_team_achieved,
                is_frozen, is_closed, target_status
            )
            VALUES (
                v_next_key, v_row.member_mobile, v_rem_cf,
                COALESCE(v_row.self_target, 0), COALESCE(v_row.consumer_target, 0), COALESCE(v_row.assigned_by_upline_target, 0),
                COALESCE(v_row.team1_target, 0), COALESCE(v_row.team2_target, 0), COALESCE(v_row.team2_watch_target, 0), COALESCE(v_row.watch_total_target, 0),
                COALESCE(v_row.downline_target_sum, 0), COALESCE(v_row.effective_total_target, 0), COALESCE(v_row.gen1_business_target, 0), COALESCE(v_row.gen_team_target, 0),
                0, 0, 0, 0, 0, 0, 0,
                FALSE, FALSE, 'draft'
            )
            ON CONFLICT (cycle_key, member_mobile)
            DO UPDATE SET
                power_carry_forward = EXCLUDED.power_carry_forward,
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
                self_achieved = 0,
                consumer_achieved = 0,
                team1_achieved = 0,
                team2_achieved = 0,
                team_achieved_sum = 0,
                gen1_business_achieved = 0,
                gen_team_achieved = 0,
                is_frozen = FALSE,
                is_closed = FALSE,
                target_status = 'draft',
                updated_at = NOW();
        END IF;

        v_closed_cnt := v_closed_cnt + 1;
        v_total_payout := v_total_payout + v_net_payout;
        v_total_matched := v_total_matched + v_matched;
        v_total_rem_cf := v_total_rem_cf + v_rem_cf;
    END LOOP;

    -- Zero any extra open rows in p_next_cycle_key & switch active_cycle_key globally
    IF v_next_key IS NOT NULL THEN
        UPDATE public.team_cycle_targets
        SET
            self_achieved = 0,
            consumer_achieved = 0,
            team1_achieved = 0,
            team2_achieved = 0,
            team_achieved_sum = 0,
            gen1_business_achieved = 0,
            gen_team_achieved = 0,
            updated_at = NOW()
        WHERE cycle_key = v_next_key
          AND COALESCE(is_closed, FALSE) = FALSE;

        SELECT COALESCE(value, '{}'::jsonb)
        INTO v_cfg
        FROM public.site_configs
        WHERE key = 'smart_etailer_config';

        v_cfg := COALESCE(v_cfg, '{}'::jsonb) || jsonb_build_object('active_cycle_key', v_next_key);

        IF v_next_key ~ '^\d{4}-\d{2}-(C1|C2)$' THEN
            v_cy_year := SUBSTRING(v_next_key FROM 1 FOR 4)::INT;
            v_cy_month := SUBSTRING(v_next_key FROM 6 FOR 2)::INT;
            v_cy_slot := SUBSTRING(v_next_key FROM 9 FOR 2);
            IF v_cy_slot = 'C1' THEN
                v_start_date := TO_CHAR(v_cy_year, 'FM0000') || '-' || TO_CHAR(v_cy_month, 'FM00') || '-05';
                v_end_date := TO_CHAR(v_cy_year, 'FM0000') || '-' || TO_CHAR(v_cy_month, 'FM00') || '-20';
            ELSE
                v_next_year := CASE WHEN v_cy_month = 12 THEN v_cy_year + 1 ELSE v_cy_year END;
                v_next_month := CASE WHEN v_cy_month = 12 THEN 1 ELSE v_cy_month + 1 END;
                v_start_date := TO_CHAR(v_cy_year, 'FM0000') || '-' || TO_CHAR(v_cy_month, 'FM00') || '-21';
                v_end_date := TO_CHAR(v_next_year, 'FM0000') || '-' || TO_CHAR(v_next_month, 'FM00') || '-05';
            END IF;
            v_cfg := v_cfg || jsonb_build_object(
                'official_cycle_start_date', v_start_date,
                'official_cycle_end_date', v_end_date
            );
        END IF;

        INSERT INTO public.site_configs (key, value, updated_at)
        VALUES ('smart_etailer_config', v_cfg, NOW())
        ON CONFLICT (key)
        DO UPDATE SET
            value = EXCLUDED.value,
            updated_at = NOW();
    END IF;

    RETURN jsonb_build_object(
        'ok', true,
        'cycle_key', p_cycle_key,
        'next_cycle_key', v_next_key,
        'closed_count', v_closed_cnt,
        'total_matched_amount', v_total_matched,
        'total_remaining_power_cf', v_total_rem_cf,
        'total_payout_distributed', v_total_payout,
        'per_user_rates_applied', true,
        'targets_carried_unfrozen', true,
        'active_cycle_switched', (v_next_key IS NOT NULL)
    );
END;
$$;

-- One-time Safe Repair: if the most recent closed cycle never advanced site_configs.active_cycle_key
-- (or left non-zero achievements in the carried next cycle), cleanly advance & zero achievements now.
DO $$
DECLARE
    v_last_closed_key TEXT;
    v_cur_active_key TEXT;
    v_next_key TEXT;
    v_cy_year INT;
    v_cy_month INT;
    v_cy_slot TEXT;
    v_next_year INT;
    v_next_month INT;
    v_start_date TEXT;
    v_end_date TEXT;
    v_cfg JSONB := '{}'::jsonb;
    v_c RECORD;
    v_rem NUMERIC;
BEGIN
    SELECT t.cycle_key
    INTO v_last_closed_key
    FROM public.team_cycle_targets t
    WHERE COALESCE(t.is_closed, FALSE) = TRUE
    ORDER BY t.closed_at DESC NULLS LAST, t.cycle_key DESC
    LIMIT 1;

    IF v_last_closed_key IS NULL OR v_last_closed_key !~ '^\d{4}-\d{2}-(C1|C2)$' THEN
        RETURN;
    END IF;

    SELECT COALESCE(value, '{}'::jsonb)
    INTO v_cfg
    FROM public.site_configs
    WHERE key = 'smart_etailer_config';

    v_cur_active_key := NULLIF(TRIM(COALESCE(v_cfg->>'active_cycle_key', '')), '');

    v_cy_year := SUBSTRING(v_last_closed_key FROM 1 FOR 4)::INT;
    v_cy_month := SUBSTRING(v_last_closed_key FROM 6 FOR 2)::INT;
    v_cy_slot := SUBSTRING(v_last_closed_key FROM 9 FOR 2);

    IF v_cy_slot = 'C1' THEN
        v_next_key := TO_CHAR(v_cy_year, 'FM0000') || '-' || TO_CHAR(v_cy_month, 'FM00') || '-C2';
        v_start_date := TO_CHAR(v_cy_year, 'FM0000') || '-' || TO_CHAR(v_cy_month, 'FM00') || '-21';
        v_next_year := CASE WHEN v_cy_month = 12 THEN v_cy_year + 1 ELSE v_cy_year END;
        v_next_month := CASE WHEN v_cy_month = 12 THEN 1 ELSE v_cy_month + 1 END;
        v_end_date := TO_CHAR(v_next_year, 'FM0000') || '-' || TO_CHAR(v_next_month, 'FM00') || '-05';
    ELSE
        v_next_year := CASE WHEN v_cy_month = 12 THEN v_cy_year + 1 ELSE v_cy_year END;
        v_next_month := CASE WHEN v_cy_month = 12 THEN 1 ELSE v_cy_month + 1 END;
        v_next_key := TO_CHAR(v_next_year, 'FM0000') || '-' || TO_CHAR(v_next_month, 'FM00') || '-C1';
        v_start_date := TO_CHAR(v_next_year, 'FM0000') || '-' || TO_CHAR(v_next_month, 'FM00') || '-05';
        v_end_date := TO_CHAR(v_next_year, 'FM0000') || '-' || TO_CHAR(v_next_month, 'FM00') || '-20';
    END IF;

    -- Repair only if active_cycle_key was stuck on the closed cycle or null
    IF v_cur_active_key IS NULL OR v_cur_active_key = v_last_closed_key THEN
        FOR v_c IN
            SELECT * FROM public.team_cycle_targets
            WHERE cycle_key = v_last_closed_key
              AND COALESCE(is_closed, FALSE) = TRUE
        LOOP
            v_rem := COALESCE(
                v_c.closed_remaining_power_cf,
                GREATEST(0, COALESCE(v_c.power_carry_forward, 0) + COALESCE(v_c.team1_achieved, 0) - COALESCE(v_c.team2_achieved, 0))
            );

            INSERT INTO public.team_cycle_targets (
                cycle_key, member_mobile, power_carry_forward,
                self_target, consumer_target, assigned_by_upline_target,
                team1_target, team2_target, team2_watch_target, watch_total_target,
                downline_target_sum, effective_total_target, gen1_business_target, gen_team_target,
                self_achieved, consumer_achieved, team1_achieved, team2_achieved,
                team_achieved_sum, gen1_business_achieved, gen_team_achieved,
                is_frozen, is_closed, target_status
            )
            VALUES (
                v_next_key, v_c.member_mobile, v_rem,
                COALESCE(v_c.self_target, 0), COALESCE(v_c.consumer_target, 0), COALESCE(v_c.assigned_by_upline_target, 0),
                COALESCE(v_c.team1_target, 0), COALESCE(v_c.team2_target, 0), COALESCE(v_c.team2_watch_target, 0), COALESCE(v_c.watch_total_target, 0),
                COALESCE(v_c.downline_target_sum, 0), COALESCE(v_c.effective_total_target, 0), COALESCE(v_c.gen1_business_target, 0), COALESCE(v_c.gen_team_target, 0),
                0, 0, 0, 0, 0, 0, 0,
                FALSE, FALSE, 'draft'
            )
            ON CONFLICT (cycle_key, member_mobile)
            DO UPDATE SET
                power_carry_forward = EXCLUDED.power_carry_forward,
                self_achieved = 0,
                consumer_achieved = 0,
                team1_achieved = 0,
                team2_achieved = 0,
                team_achieved_sum = 0,
                gen1_business_achieved = 0,
                gen_team_achieved = 0,
                is_frozen = FALSE,
                is_closed = FALSE,
                target_status = 'draft',
                updated_at = NOW();
        END LOOP;

        UPDATE public.team_cycle_targets
        SET
            self_achieved = 0,
            consumer_achieved = 0,
            team1_achieved = 0,
            team2_achieved = 0,
            team_achieved_sum = 0,
            gen1_business_achieved = 0,
            gen_team_achieved = 0,
            updated_at = NOW()
        WHERE cycle_key = v_next_key
          AND COALESCE(is_closed, FALSE) = FALSE;

        v_cfg := COALESCE(v_cfg, '{}'::jsonb) || jsonb_build_object(
            'active_cycle_key', v_next_key,
            'official_cycle_start_date', v_start_date,
            'official_cycle_end_date', v_end_date
        );

        INSERT INTO public.site_configs (key, value, updated_at)
        VALUES ('smart_etailer_config', v_cfg, NOW())
        ON CONFLICT (key)
        DO UPDATE SET
            value = EXCLUDED.value,
            updated_at = NOW();
    END IF;
END $$;
