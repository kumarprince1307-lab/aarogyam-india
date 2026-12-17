-- ============================================================================
-- Migration 25: Include all assigned Team 2 targets in AC Radar Watch
-- Aarogyam India
-- Run in Supabase SQL Editor (Idempotent)
-- Run after Migration 24. If Migration 24 is rerun later, rerun this migration.
-- Run Migration 26 afterward to apply relative-leg subtree rollups.
-- ============================================================================

ALTER TABLE public.team_cycle_targets
    ADD COLUMN IF NOT EXISTS team2_watch_target NUMERIC NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS watch_total_target NUMERIC NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.fn_recalc_member_and_ancestors(
    p_cycle_key TEXT,
    p_member_mobile TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_cur_mob TEXT;
    v_next_mob TEXT;
    v_hops INT := 0;
    v_visited TEXT[] := ARRAY[]::TEXT[];
    v_dl_target NUMERIC;
    v_t1_target NUMERIC;
    v_t2_target NUMERIC;
    v_t2_watch_target NUMERIC;
    v_dl_ach NUMERIC;
    v_t1_ach NUMERIC;
    v_t2_ach NUMERIC;
    v_g1_target NUMERIC;
    v_g1_ach NUMERIC;
    v_gen_team_t NUMERIC;
    v_gen_team_a NUMERIC;
BEGIN
    IF NULLIF(TRIM(COALESCE(p_member_mobile, '')), '') IS NULL OR UPPER(TRIM(p_member_mobile)) = 'ROOT' THEN
        RETURN;
    END IF;

    INSERT INTO public.team_cycle_targets (cycle_key, member_mobile)
    VALUES (p_cycle_key, p_member_mobile)
    ON CONFLICT (cycle_key, member_mobile) DO NOTHING;

    v_cur_mob := p_member_mobile;
    v_hops := 0;
    v_visited := ARRAY[]::TEXT[];
    WHILE v_hops < 60 AND NULLIF(TRIM(COALESCE(v_cur_mob, '')), '') IS NOT NULL AND UPPER(TRIM(v_cur_mob)) <> 'ROOT' AND NOT (v_cur_mob = ANY(v_visited)) LOOP
        v_visited := array_append(v_visited, v_cur_mob);

        INSERT INTO public.team_cycle_targets (cycle_key, member_mobile)
        VALUES (p_cycle_key, v_cur_mob)
        ON CONFLICT (cycle_key, member_mobile) DO NOTHING;

        SELECT
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN COALESCE(t.effective_total_target, 0) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_1' THEN COALESCE(t.effective_total_target, 0) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN COALESCE(t.effective_total_target, 0) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN GREATEST(
                COALESCE(t.self_target, 0) + COALESCE(t.consumer_target, 0) + COALESCE(t.team2_watch_target, 0),
                COALESCE(t.assigned_by_upline_target, 0)
            ) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.team_achieved_sum, 0)) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_1' THEN (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.team_achieved_sum, 0)) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.team_achieved_sum, 0)) ELSE 0 END), 0)
        INTO v_dl_target, v_t1_target, v_t2_target, v_t2_watch_target, v_dl_ach, v_t1_ach, v_t2_ach
        FROM public.team_network_nodes n
        LEFT JOIN public.team_cycle_targets t
            ON t.member_mobile = n.member_mobile AND t.cycle_key = p_cycle_key
        WHERE n.upline_mobile = v_cur_mob;

        UPDATE public.team_cycle_targets
        SET
            downline_target_sum = v_dl_target,
            team1_target = v_t1_target,
            team2_target = v_t2_target,
            team2_watch_target = v_t2_watch_target,
            watch_total_target = GREATEST(
                COALESCE(self_target, 0) + COALESCE(consumer_target, 0) + v_t2_watch_target,
                COALESCE(assigned_by_upline_target, 0)
            ),
            effective_total_target = COALESCE(self_target, 0) + COALESCE(consumer_target, 0) + v_dl_target,
            team_achieved_sum = v_dl_ach,
            team1_achieved = v_t1_ach,
            team2_achieved = v_t2_ach,
            updated_at = NOW()
        WHERE cycle_key = p_cycle_key AND member_mobile = v_cur_mob;

        v_next_mob := NULL;
        SELECT upline_mobile INTO v_next_mob
        FROM public.team_network_nodes
        WHERE member_mobile = v_cur_mob
        LIMIT 1;
        v_cur_mob := v_next_mob;
        v_hops := v_hops + 1;
    END LOOP;

    v_cur_mob := p_member_mobile;
    v_hops := 0;
    v_visited := ARRAY[]::TEXT[];
    WHILE v_hops < 60 AND NULLIF(TRIM(COALESCE(v_cur_mob, '')), '') IS NOT NULL AND UPPER(TRIM(v_cur_mob)) <> 'ROOT' AND NOT (v_cur_mob = ANY(v_visited)) LOOP
        v_visited := array_append(v_visited, v_cur_mob);

        INSERT INTO public.team_cycle_targets (cycle_key, member_mobile)
        VALUES (p_cycle_key, v_cur_mob)
        ON CONFLICT (cycle_key, member_mobile) DO NOTHING;

        SELECT
            COALESCE(SUM(COALESCE(t.consumer_target, 0)), 0),
            COALESCE(SUM(COALESCE(t.consumer_achieved, 0)), 0),
            COALESCE(SUM(CASE WHEN n.is_generation THEN (COALESCE(t.consumer_target, 0) + COALESCE(t.gen_team_target, 0)) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.is_generation THEN (COALESCE(t.consumer_achieved, 0) + COALESCE(t.gen_team_achieved, 0)) ELSE 0 END), 0)
        INTO v_g1_target, v_g1_ach, v_gen_team_t, v_gen_team_a
        FROM public.team_network_nodes n
        LEFT JOIN public.team_cycle_targets t
            ON t.member_mobile = n.member_mobile AND t.cycle_key = p_cycle_key
        WHERE n.gen1_sponsor_mobile = v_cur_mob;

        UPDATE public.team_cycle_targets
        SET
            gen1_business_target = v_g1_target,
            gen1_business_achieved = v_g1_ach,
            gen_team_target = v_gen_team_t,
            gen_team_achieved = v_gen_team_a,
            updated_at = NOW()
        WHERE cycle_key = p_cycle_key AND member_mobile = v_cur_mob;

        v_next_mob := NULL;
        SELECT gen1_sponsor_mobile INTO v_next_mob
        FROM public.team_network_nodes
        WHERE member_mobile = v_cur_mob
        LIMIT 1;
        v_cur_mob := v_next_mob;
        v_hops := v_hops + 1;
    END LOOP;
END;
$$;

DO $$
DECLARE
    v_cycle_key TEXT;
    v_member_mobile TEXT;
BEGIN
    FOR v_cycle_key IN
        SELECT DISTINCT cycle_key
        FROM public.team_cycle_targets
        WHERE COALESCE(is_closed, FALSE) = FALSE
    LOOP
        FOR v_member_mobile IN
            SELECT n.member_mobile
            FROM public.team_network_nodes n
            ORDER BY
                CASE
                    WHEN jsonb_typeof(n.upline_chain) = 'array'
                    THEN jsonb_array_length(n.upline_chain)
                    ELSE 0
                END DESC
        LOOP
            PERFORM public.fn_recalc_member_and_ancestors(v_cycle_key, v_member_mobile);
        END LOOP;
    END LOOP;
END;
$$;
