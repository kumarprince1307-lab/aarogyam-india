-- ============================================================================
-- Migration 26: Roll up each leg relative to its immediate upline
-- Run after Migration 25 in the Supabase SQL Editor (Idempotent).
--
-- A member's direct Team 1/Team 2 placement determines which of that member's
-- full subtree belongs to the upline's corresponding leg. Lower placements do
-- not break the ancestor's branch: each lower member still keeps separate
-- Team 1 and Team 2 totals for their own upline.
-- ============================================================================

ALTER TABLE public.team_cycle_targets
    ADD COLUMN IF NOT EXISTS team2_watch_target NUMERIC NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS watch_total_target NUMERIC NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.fn_relative_branch_totals(
    p_cycle_key TEXT,
    p_member_mobile TEXT,
    p_depth INT,
    p_visited TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_self_target NUMERIC := 0;
    v_consumer_target NUMERIC := 0;
    v_assigned_target NUMERIC := 0;
    v_self_achieved NUMERIC := 0;
    v_consumer_achieved NUMERIC := 0;
    v_branch_target NUMERIC := 0;
    v_branch_achieved NUMERIC := 0;
    v_branch_watch_target NUMERIC := 0;
    v_child RECORD;
    v_child_totals JSONB;
BEGIN
    IF p_depth >= 60
       OR NULLIF(TRIM(COALESCE(p_member_mobile, '')), '') IS NULL
       OR UPPER(TRIM(p_member_mobile)) = 'ROOT'
       OR p_member_mobile = ANY(COALESCE(p_visited, ARRAY[]::TEXT[])) THEN
        RETURN jsonb_build_object(
            'target', 0,
            'achieved', 0,
            'watch_target', 0
        );
    END IF;

    SELECT
        COALESCE(t.self_target, 0),
        COALESCE(t.consumer_target, 0),
        COALESCE(t.assigned_by_upline_target, 0),
        COALESCE(t.self_achieved, 0),
        COALESCE(t.consumer_achieved, 0)
    INTO
        v_self_target,
        v_consumer_target,
        v_assigned_target,
        v_self_achieved,
        v_consumer_achieved
    FROM (SELECT 1) AS seed
    LEFT JOIN public.team_cycle_targets t
        ON t.cycle_key = p_cycle_key AND t.member_mobile = p_member_mobile;

    FOR v_child IN
        SELECT n.member_mobile
        FROM public.team_network_nodes n
        WHERE n.upline_mobile = p_member_mobile
    LOOP
        v_child_totals := public.fn_relative_branch_totals(
            p_cycle_key,
            v_child.member_mobile,
            p_depth + 1,
            array_append(COALESCE(p_visited, ARRAY[]::TEXT[]), p_member_mobile)
        );
        v_branch_target := v_branch_target
            + COALESCE((v_child_totals->>'target')::NUMERIC, 0);
        v_branch_achieved := v_branch_achieved
            + COALESCE((v_child_totals->>'achieved')::NUMERIC, 0);
        v_branch_watch_target := v_branch_watch_target
            + COALESCE((v_child_totals->>'watch_target')::NUMERIC, 0);
    END LOOP;

    RETURN jsonb_build_object(
        'target', v_self_target + v_consumer_target + v_branch_target,
        'achieved', v_self_achieved + v_consumer_achieved + v_branch_achieved,
        'watch_target', GREATEST(
            v_self_target + v_consumer_target + v_branch_watch_target,
            v_assigned_target
        )
    );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_relative_branch_totals(TEXT, TEXT, INT, TEXT[]) FROM PUBLIC;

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
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (b.branch_totals->>'target')::NUMERIC ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_1' THEN (b.branch_totals->>'target')::NUMERIC ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (b.branch_totals->>'target')::NUMERIC ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (b.branch_totals->>'watch_target')::NUMERIC ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (b.branch_totals->>'achieved')::NUMERIC ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_1' THEN (b.branch_totals->>'achieved')::NUMERIC ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (b.branch_totals->>'achieved')::NUMERIC ELSE 0 END), 0)
        INTO v_dl_target, v_t1_target, v_t2_target, v_t2_watch_target, v_dl_ach, v_t1_ach, v_t2_ach
        FROM public.team_network_nodes n
        CROSS JOIN LATERAL (
            SELECT public.fn_relative_branch_totals(
                p_cycle_key,
                n.member_mobile,
                0,
                ARRAY[]::TEXT[]
            ) AS branch_totals
        ) b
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
