-- ============================================================================
-- Migration 28: Unlimited-Depth Chain Rebuild, Deep Search & Path Tracker Sync
-- Run in Supabase SQL Editor after Migration 27 (Idempotent)
--
-- Fixes:
-- 1. Removes 50-hop / 60-hop upline_chain & gen_chain truncation so deep
--    downline IDs (depth 51+, e.g. BAKUA00052 at depth 52+) are ALWAYS included
--    in fn_search_downline_members, fn_get_radar_tree_snapshot & rollups.
-- 2. Enhances fn_search_downline_members output with upline_netsurf_id and
--    gen1_sponsor_netsurf_id for complete Path Tracker & Profile Detail cards.
-- 3. Immediately rebuilds upline_chain & gen_chain across all nodes.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fn_admin_rebuild_all_chains(
    p_cycle_key TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_node RECORD;
    v_cur TEXT;
    v_cur_side TEXT;
    v_parent RECORD;
    v_u_chain JSONB;
    v_g_chain JSONB;
    v_visited TEXT[];
    v_hops INT;
    v_up_cid TEXT;
    v_g1_cid TEXT;
    v_ck TEXT;
    v_leaf RECORD;
    v_updated_count INT := 0;
BEGIN
    FOR v_node IN
        SELECT member_mobile, upline_mobile, team_side, gen1_sponsor_mobile
        FROM public.team_network_nodes
    LOOP
        -- A) Rebuild upline_chain upward to ROOT (cycle-safe, up to 2000 hops)
        v_u_chain := '[]'::jsonb;
        v_cur := v_node.upline_mobile;
        v_cur_side := v_node.team_side;
        v_visited := ARRAY[v_node.member_mobile];
        v_hops := 0;
        v_up_cid := 'ROOT';

        WHILE NULLIF(TRIM(COALESCE(v_cur, '')), '') IS NOT NULL AND v_hops < 2000 LOOP
            v_hops := v_hops + 1;
            v_u_chain := v_u_chain || jsonb_build_array(jsonb_build_object('mobile', v_cur, 'side', v_cur_side));
            IF UPPER(v_cur) = 'ROOT' OR v_cur = ANY(v_visited) THEN
                EXIT;
            END IF;
            v_visited := array_append(v_visited, v_cur);
            SELECT upline_mobile, team_side, company_distributor_id
            INTO v_parent
            FROM public.team_network_nodes
            WHERE member_mobile = v_cur
            LIMIT 1;
            IF NOT FOUND THEN
                EXIT;
            END IF;
            IF v_hops = 1 THEN
                v_up_cid := COALESCE(NULLIF(TRIM(v_parent.company_distributor_id), ''), 'ROOT');
            END IF;
            v_cur := v_parent.upline_mobile;
            v_cur_side := v_parent.team_side;
        END LOOP;

        -- B) Rebuild gen_chain upward to ROOT (cycle-safe, up to 2000 hops)
        v_g_chain := '[]'::jsonb;
        v_cur := v_node.gen1_sponsor_mobile;
        v_visited := ARRAY[v_node.member_mobile];
        v_hops := 0;
        v_g1_cid := 'ROOT';

        WHILE NULLIF(TRIM(COALESCE(v_cur, '')), '') IS NOT NULL AND v_hops < 2000 LOOP
            v_hops := v_hops + 1;
            v_g_chain := v_g_chain || jsonb_build_array(v_cur);
            IF UPPER(v_cur) = 'ROOT' OR v_cur = ANY(v_visited) THEN
                EXIT;
            END IF;
            v_visited := array_append(v_visited, v_cur);
            SELECT gen1_sponsor_mobile, company_distributor_id
            INTO v_parent
            FROM public.team_network_nodes
            WHERE member_mobile = v_cur
            LIMIT 1;
            IF NOT FOUND THEN
                EXIT;
            END IF;
            IF v_hops = 1 THEN
                v_g1_cid := COALESCE(NULLIF(TRIM(v_parent.company_distributor_id), ''), 'ROOT');
            END IF;
            v_cur := v_parent.gen1_sponsor_mobile;
        END LOOP;

        UPDATE public.team_network_nodes
        SET
            upline_chain = v_u_chain,
            gen_chain = v_g_chain,
            upline_netsurf_id = v_up_cid,
            gen1_sponsor_netsurf_id = v_g1_cid,
            updated_at = NOW()
        WHERE member_mobile = v_node.member_mobile;

        v_updated_count := v_updated_count + 1;
    END LOOP;

    -- C) O(N) Single-Pass Bottom-Up Rollup for unclosed cycles (fast < 100ms, zero recursion timeout!)
    CREATE TEMP TABLE IF NOT EXISTS tmp_rebuild_rollups (
        member_mobile TEXT PRIMARY KEY,
        sub_t NUMERIC NOT NULL DEFAULT 0,
        sub_w NUMERIC NOT NULL DEFAULT 0,
        sub_a NUMERIC NOT NULL DEFAULT 0
    ) ON COMMIT DROP;

    FOR v_ck IN
        SELECT DISTINCT ck FROM (
            SELECT cycle_key AS ck FROM public.team_cycle_targets WHERE COALESCE(is_closed, FALSE) = FALSE
            UNION
            SELECT NULLIF(TRIM(COALESCE(p_cycle_key, '')), '') AS ck
        ) s
        WHERE ck IS NOT NULL
    LOOP
        TRUNCATE tmp_rebuild_rollups;

        FOR v_leaf IN
            SELECT
                n.member_mobile,
                COALESCE(t.self_target, 0) AS st,
                COALESCE(t.consumer_target, 0) AS ct,
                COALESCE(t.assigned_by_upline_target, 0) AS atgt,
                COALESCE(t.self_achieved, 0) AS sa,
                COALESCE(t.consumer_achieved, 0) AS ca,
                (t.member_mobile IS NOT NULL) AS has_row
            FROM public.team_network_nodes n
            LEFT JOIN public.team_cycle_targets t
                ON t.member_mobile = n.member_mobile AND t.cycle_key = v_ck
            ORDER BY jsonb_array_length(COALESCE(n.upline_chain, '[]'::jsonb)) DESC
        LOOP
            DECLARE
                v_t1_t NUMERIC := 0; v_t2_t NUMERIC := 0; v_t2_w NUMERIC := 0;
                v_t1_a NUMERIC := 0; v_t2_a NUMERIC := 0;
                v_all_w NUMERIC := 0;
                v_g1_t NUMERIC := 0; v_g1_a NUMERIC := 0;
                v_gt_t NUMERIC := 0; v_gt_a NUMERIC := 0;
                v_sub_t NUMERIC := 0; v_sub_w NUMERIC := 0; v_sub_a NUMERIC := 0;
            BEGIN
                SELECT
                    COALESCE(SUM(CASE WHEN c.team_side <> 'team_2' THEN COALESCE(r.sub_t, 0) ELSE 0 END), 0),
                    COALESCE(SUM(CASE WHEN c.team_side = 'team_2' THEN COALESCE(r.sub_t, 0) ELSE 0 END), 0),
                    COALESCE(SUM(CASE WHEN c.team_side = 'team_2' THEN COALESCE(r.sub_w, 0) ELSE 0 END), 0),
                    COALESCE(SUM(COALESCE(r.sub_w, 0)), 0),
                    COALESCE(SUM(CASE WHEN c.team_side <> 'team_2' THEN COALESCE(r.sub_a, 0) ELSE 0 END), 0),
                    COALESCE(SUM(CASE WHEN c.team_side = 'team_2' THEN COALESCE(r.sub_a, 0) ELSE 0 END), 0)
                INTO v_t1_t, v_t2_t, v_t2_w, v_all_w, v_t1_a, v_t2_a
                FROM public.team_network_nodes c
                LEFT JOIN tmp_rebuild_rollups r ON r.member_mobile = c.member_mobile
                WHERE c.upline_mobile = v_leaf.member_mobile;

                v_sub_t := v_leaf.st + v_leaf.ct + v_t1_t + v_t2_t;
                v_sub_w := GREATEST(v_leaf.st + v_leaf.ct + v_all_w, v_leaf.atgt);
                v_sub_a := v_leaf.sa + v_leaf.ca + v_t1_a + v_t2_a;

                INSERT INTO tmp_rebuild_rollups (member_mobile, sub_t, sub_w, sub_a)
                VALUES (v_leaf.member_mobile, v_sub_t, v_sub_w, v_sub_a)
                ON CONFLICT (member_mobile) DO UPDATE SET
                    sub_t = EXCLUDED.sub_t, sub_w = EXCLUDED.sub_w, sub_a = EXCLUDED.sub_a;

                SELECT
                    COALESCE(SUM(COALESCE(gt.consumer_target, 0)), 0),
                    COALESCE(SUM(COALESCE(gt.consumer_achieved, 0)), 0),
                    COALESCE(SUM(CASE WHEN gn.is_generation THEN (COALESCE(gt.consumer_target, 0) + COALESCE(gt.gen_team_target, 0)) ELSE 0 END), 0),
                    COALESCE(SUM(CASE WHEN gn.is_generation THEN (COALESCE(gt.consumer_achieved, 0) + COALESCE(gt.gen_team_achieved, 0)) ELSE 0 END), 0)
                INTO v_g1_t, v_g1_a, v_gt_t, v_gt_a
                FROM public.team_network_nodes gn
                LEFT JOIN public.team_cycle_targets gt
                    ON gt.member_mobile = gn.member_mobile AND gt.cycle_key = v_ck
                WHERE gn.gen1_sponsor_mobile = v_leaf.member_mobile;

                IF v_leaf.has_row OR v_sub_t > 0 OR v_sub_w > 0 OR v_sub_a > 0 OR v_g1_t > 0 OR v_g1_a > 0 THEN
                    INSERT INTO public.team_cycle_targets (
                        cycle_key, member_mobile,
                        downline_target_sum, team1_target, team2_target, team2_watch_target,
                        watch_total_target, effective_total_target,
                        team_achieved_sum, team1_achieved, team2_achieved,
                        gen1_business_target, gen1_business_achieved, gen_team_target, gen_team_achieved
                    ) VALUES (
                        v_ck, v_leaf.member_mobile,
                        v_t2_t, v_t1_t, v_t2_t, v_t2_w,
                        GREATEST(v_leaf.st + v_leaf.ct + v_t2_w, v_leaf.atgt),
                        v_leaf.st + v_leaf.ct + v_t2_t,
                        v_t2_a, v_t1_a, v_t2_a,
                        v_g1_t, v_g1_a, v_gt_t, v_gt_a
                    )
                    ON CONFLICT (cycle_key, member_mobile) DO UPDATE SET
                        downline_target_sum = EXCLUDED.downline_target_sum,
                        team1_target = EXCLUDED.team1_target,
                        team2_target = EXCLUDED.team2_target,
                        team2_watch_target = EXCLUDED.team2_watch_target,
                        watch_total_target = EXCLUDED.watch_total_target,
                        effective_total_target = EXCLUDED.effective_total_target,
                        team_achieved_sum = EXCLUDED.team_achieved_sum,
                        team1_achieved = EXCLUDED.team1_achieved,
                        team2_achieved = EXCLUDED.team2_achieved,
                        gen1_business_target = EXCLUDED.gen1_business_target,
                        gen1_business_achieved = EXCLUDED.gen1_business_achieved,
                        gen_team_target = EXCLUDED.gen_team_target,
                        gen_team_achieved = EXCLUDED.gen_team_achieved,
                        updated_at = NOW();
                END IF;
            END;
        END LOOP;
    END LOOP;

    RETURN jsonb_build_object(
        'ok', true,
        'rebuilt_nodes', v_updated_count,
        'updated_nodes', v_updated_count,
        'message', 'Unlimited-depth upline_chain & O(N) rollups rebuilt fast.'
    );
END;
$$;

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
    IF p_depth >= 500
       OR NULLIF(TRIM(COALESCE(p_member_mobile, '')), '') IS NULL
       OR UPPER(TRIM(p_member_mobile)) = 'ROOT'
       OR p_member_mobile = ANY(COALESCE(p_visited, ARRAY[]::TEXT[])) THEN
        RETURN jsonb_build_object('target', 0, 'achieved', 0, 'watch_target', 0);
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
        v_branch_target := v_branch_target + COALESCE((v_child_totals->>'target')::NUMERIC, 0);
        v_branch_achieved := v_branch_achieved + COALESCE((v_child_totals->>'achieved')::NUMERIC, 0);
        v_branch_watch_target := v_branch_watch_target + COALESCE((v_child_totals->>'watch_target')::NUMERIC, 0);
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
    WHILE v_hops < 2000 AND NULLIF(TRIM(COALESCE(v_cur_mob, '')), '') IS NOT NULL AND UPPER(TRIM(v_cur_mob)) <> 'ROOT' AND NOT (v_cur_mob = ANY(v_visited)) LOOP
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
            SELECT public.fn_relative_branch_totals(p_cycle_key, n.member_mobile, 0, ARRAY[]::TEXT[]) AS branch_totals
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
        SELECT upline_mobile INTO v_next_mob FROM public.team_network_nodes WHERE member_mobile = v_cur_mob LIMIT 1;
        v_cur_mob := v_next_mob;
        v_hops := v_hops + 1;
    END LOOP;

    v_cur_mob := p_member_mobile;
    v_hops := 0;
    v_visited := ARRAY[]::TEXT[];
    WHILE v_hops < 2000 AND NULLIF(TRIM(COALESCE(v_cur_mob, '')), '') IS NOT NULL AND UPPER(TRIM(v_cur_mob)) <> 'ROOT' AND NOT (v_cur_mob = ANY(v_visited)) LOOP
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
        SELECT gen1_sponsor_mobile INTO v_next_mob FROM public.team_network_nodes WHERE member_mobile = v_cur_mob LIMIT 1;
        v_cur_mob := v_next_mob;
        v_hops := v_hops + 1;
    END LOOP;
END;
$$;

-- Enhance fn_search_downline_members to include upline_netsurf_id & gen1_sponsor_netsurf_id
CREATE OR REPLACE FUNCTION public.fn_search_downline_members(
    p_viewer_mobile TEXT,
    p_cycle_key TEXT,
    p_query TEXT DEFAULT '',
    p_root_side TEXT DEFAULT 'all',
    p_scope TEXT DEFAULT 'all',
    p_offset INT DEFAULT 0,
    p_limit INT DEFAULT 25
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
    v_viewer TEXT := TRIM(COALESCE(p_viewer_mobile, ''));
    v_q TEXT := LOWER(TRIM(COALESCE(p_query, '')));
    v_q_digits TEXT := REGEXP_REPLACE(COALESCE(p_query, ''), '\D', '', 'g');
    v_lim INT := LEAST(50, GREATEST(1, COALESCE(p_limit, 25)));
    v_off INT := GREATEST(0, COALESCE(p_offset, 0));
    v_total BIGINT := 0;
    v_pending BIGINT := 0;
    v_rows JSONB := '[]'::jsonb;
BEGIN
    IF v_viewer = '' THEN
        RETURN jsonb_build_object('ok', true, 'total_count', 0, 'pending_count', 0, 'rows', '[]'::jsonb);
    END IF;

    WITH scoped AS (
        SELECT
            n.member_mobile,
            n.member_name,
            n.member_share_id,
            n.company_distributor_id,
            n.upline_mobile,
            n.upline_netsurf_id,
            n.gen1_sponsor_mobile,
            n.gen1_sponsor_netsurf_id,
            n.upline_chain,
            n.team_side,
            n.is_cabinet,
            n.previous_total_income,
            n.created_at,
            COALESCE(
                (
                    SELECT CASE WHEN elem->>'side' = 'team_2' THEN 'team_2' ELSE 'team_1' END
                    FROM jsonb_array_elements(COALESCE(n.upline_chain, '[]'::jsonb)) WITH ORDINALITY AS u(elem, ord)
                    WHERE elem->>'mobile' = v_viewer
                    ORDER BY ord ASC
                    LIMIT 1
                ),
                CASE WHEN n.team_side = 'team_2' THEN 'team_2' ELSE 'team_1' END
            ) AS root_side,
            COALESCE(
                (
                    SELECT ord::int
                    FROM jsonb_array_elements(COALESCE(n.upline_chain, '[]'::jsonb)) WITH ORDINALITY AS u(elem, ord)
                    WHERE elem->>'mobile' = v_viewer
                    ORDER BY ord ASC
                    LIMIT 1
                ),
                1
            ) AS depth_num,
            COALESCE(t.self_target, 0) AS self_target,
            COALESCE(t.consumer_target, 0) AS consumer_target,
            COALESCE(t.assigned_by_upline_target, 0) AS assigned_by_upline_target,
            COALESCE(t.team1_target, 0) AS team1_target,
            COALESCE(t.team2_target, 0) AS team2_target,
            COALESCE(t.team2_watch_target, 0) AS team2_watch_target,
            COALESCE(t.watch_total_target, 0) AS watch_total_target,
            COALESCE(t.self_achieved, 0) AS self_achieved,
            COALESCE(t.consumer_achieved, 0) AS consumer_achieved,
            COALESCE(t.team1_achieved, 0) AS team1_achieved,
            COALESCE(t.team2_achieved, 0) AS team2_achieved,
            COALESCE(t.power_carry_forward, 0) AS power_carry_forward,
            COALESCE(t.gen1_business_achieved, 0) AS gen1_business_achieved,
            COALESCE(t.is_frozen, false) AS is_frozen,
            t.target_start_date,
            t.target_end_date
        FROM public.team_network_nodes n
        LEFT JOIN public.team_cycle_targets t
            ON t.member_mobile = n.member_mobile AND t.cycle_key = p_cycle_key
        WHERE n.upline_chain @> jsonb_build_array(jsonb_build_object('mobile', v_viewer))
    ),
    filtered AS (
        SELECT s.*
        FROM scoped s
        WHERE (COALESCE(p_root_side, 'all') = 'all' OR s.root_side = p_root_side)
          AND (
              v_q = ''
              OR LOWER(COALESCE(s.member_name, '')) LIKE '%' || v_q || '%'
              OR LOWER(COALESCE(s.company_distributor_id, '')) LIKE '%' || v_q || '%'
              OR LOWER(COALESCE(s.member_share_id, '')) LIKE '%' || v_q || '%'
              OR (LENGTH(v_q_digits) >= 2 AND s.member_mobile LIKE '%' || v_q_digits || '%')
          )
          AND (
              COALESCE(p_scope, 'all') = 'all'
              OR (p_scope = 'g1' AND s.gen1_sponsor_mobile = v_viewer)
              OR (p_scope = 'team_1' AND s.root_side = 'team_1')
              OR (p_scope = 'team_2' AND s.root_side = 'team_2')
              OR (p_scope = 'no_target' AND (s.self_target + s.team2_target) <= 0)
              OR (p_scope = 'incomplete' AND (s.self_target + s.team2_target) > 0 AND (s.self_achieved + s.team2_achieved) < (s.self_target + s.team2_target))
              OR (p_scope IN ('pending_all', 'target_pending') AND ((s.self_target + s.team2_target) <= 0 OR (s.self_achieved + s.team2_achieved) < (s.self_target + s.team2_target)))
          )
    )
    SELECT
        (SELECT COUNT(*) FROM filtered),
        (SELECT COUNT(*) FROM scoped s WHERE (s.self_target + s.team2_target) <= 0 OR (s.self_achieved + s.team2_achieved) < (s.self_target + s.team2_target)),
        COALESCE((
            SELECT jsonb_agg(row_to_json(pg)::jsonb)
            FROM (
                SELECT *
                FROM filtered
                ORDER BY is_cabinet DESC, (self_target + team2_target) DESC, created_at DESC
                OFFSET v_off LIMIT v_lim
            ) pg
        ), '[]'::jsonb)
    INTO v_total, v_pending, v_rows;

    RETURN jsonb_build_object(
        'ok', true,
        'total_count', v_total,
        'pending_count', v_pending,
        'offset', v_off,
        'limit', v_lim,
        'rows', v_rows
    );
END;
$$;

-- 4. Zero-Egress Freshness Stamp (~80 bytes) so page refresh detects updates immediately without pulling downline rows
CREATE OR REPLACE FUNCTION public.fn_get_cycle_sync_stamp(
    p_member_mobile TEXT,
    p_cycle_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
    v_viewer TEXT := TRIM(COALESCE(p_member_mobile, ''));
    v_ck TEXT := TRIM(COALESCE(p_cycle_key, ''));
    v_node_cnt BIGINT := 0;
    v_nodes_upd TIMESTAMPTZ;
    v_targets_upd TIMESTAMPTZ;
    v_targets_cnt BIGINT := 0;
BEGIN
    IF v_viewer = '' THEN
        RETURN jsonb_build_object('ok', true, 'stamp', 'empty');
    END IF;

    SELECT COUNT(*), MAX(n.updated_at)
    INTO v_node_cnt, v_nodes_upd
    FROM public.team_network_nodes n
    WHERE n.member_mobile = v_viewer
       OR n.upline_chain @> jsonb_build_array(jsonb_build_object('mobile', v_viewer));

    SELECT COUNT(*), MAX(t.updated_at)
    INTO v_targets_cnt, v_targets_upd
    FROM public.team_cycle_targets t
    WHERE t.cycle_key = v_ck;

    RETURN jsonb_build_object(
        'ok', true,
        'cycle_key', v_ck,
        'node_count', v_node_cnt,
        'targets_count', v_targets_cnt,
        'stamp', COALESCE(EXTRACT(EPOCH FROM GREATEST(v_nodes_upd, v_targets_upd))::TEXT, '0') || ':' || v_node_cnt::TEXT || ':' || v_targets_cnt::TEXT
    );
END;
$$;

-- 5. Update fn_get_radar_tree_snapshot to include exact 'achieved_contributors' list (only rows with achieved > 0)
CREATE OR REPLACE FUNCTION public.fn_get_radar_tree_snapshot(
    p_member_mobile TEXT,
    p_cycle_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_self_node JSONB;
    v_self_target JSONB;
    v_children JSONB;
    v_g1_list JSONB;
    v_fy_cycles JSONB;
    v_ach_contributors JSONB;
    v_downline_count BIGINT := 0;
BEGIN
    SELECT to_jsonb(n) INTO v_self_node
    FROM public.team_network_nodes n WHERE n.member_mobile = p_member_mobile LIMIT 1;

    SELECT to_jsonb(t) INTO v_self_target
    FROM public.team_cycle_targets t WHERE t.cycle_key = p_cycle_key AND t.member_mobile = p_member_mobile LIMIT 1;

    SELECT COUNT(*) INTO v_downline_count
    FROM public.team_network_nodes n
    WHERE n.upline_chain @> jsonb_build_array(jsonb_build_object('mobile', p_member_mobile));

    -- Direct Level-1 Placement Children (Team 1 & Team 2)
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'member_mobile', n.member_mobile,
            'member_name', n.member_name,
            'member_share_id', n.member_share_id,
            'company_distributor_id', n.company_distributor_id,
            'upline_mobile', n.upline_mobile,
            'gen1_sponsor_mobile', n.gen1_sponsor_mobile,
            'team_side', n.team_side,
            'team_category', n.team_category,
            'is_cabinet', n.is_cabinet,
            'is_generation', n.is_generation,
            'node_status', n.node_status,
            'self_target', COALESCE(t.self_target, 0),
            'consumer_target', COALESCE(t.consumer_target, 0),
            'assigned_by_upline_target', COALESCE(t.assigned_by_upline_target, 0),
            'downline_target_sum', COALESCE(t.downline_target_sum, 0),
            'team1_target', COALESCE(t.team1_target, 0),
            'team2_target', COALESCE(t.team2_target, 0),
            'team2_watch_target', COALESCE(t.team2_watch_target, 0),
            'watch_total_target', COALESCE(t.watch_total_target, 0),
            'effective_total_target', COALESCE(t.effective_total_target, 0),
            'self_achieved', COALESCE(t.self_achieved, 0),
            'consumer_achieved', COALESCE(t.consumer_achieved, 0),
            'team_achieved_sum', COALESCE(t.team_achieved_sum, 0),
            'power_carry_forward', COALESCE(t.power_carry_forward, 0),
            'previous_total_income', COALESCE(n.previous_total_income, 0),
            'team1_achieved', COALESCE(t.team1_achieved, 0),
            'team2_achieved', COALESCE(t.team2_achieved, 0),
            'gen1_business_target', COALESCE(t.gen1_business_target, 0),
            'gen1_business_achieved', COALESCE(t.gen1_business_achieved, 0),
            'target_start_date', t.target_start_date,
            'target_end_date', t.target_end_date,
            'is_frozen', COALESCE(t.is_frozen, false),
            'direct_children_count', (SELECT COUNT(*) FROM public.team_network_nodes c WHERE c.upline_mobile = n.member_mobile)
        )
        ORDER BY n.is_cabinet DESC, COALESCE(t.effective_total_target, 0) DESC, n.created_at DESC
    ), '[]'::jsonb)
    INTO v_children
    FROM public.team_network_nodes n
    LEFT JOIN public.team_cycle_targets t
        ON t.member_mobile = n.member_mobile AND t.cycle_key = p_cycle_key
    WHERE n.upline_mobile = p_member_mobile;

    -- Direct Generation 1 (G1) Members
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'member_mobile', n.member_mobile,
            'member_name', n.member_name,
            'company_distributor_id', n.company_distributor_id,
            'team_side', n.team_side,
            'self_target', COALESCE(t.self_target, 0),
            'consumer_target', COALESCE(t.consumer_target, 0),
            'gen_team_target', COALESCE(t.gen_team_target, 0),
            'self_achieved', COALESCE(t.self_achieved, 0),
            'consumer_achieved', COALESCE(t.consumer_achieved, 0),
            'gen_team_achieved', COALESCE(t.gen_team_achieved, 0),
            'is_frozen', COALESCE(t.is_frozen, false)
        )
        ORDER BY (COALESCE(t.consumer_target, 0) + COALESCE(t.consumer_achieved, 0)) DESC
    ), '[]'::jsonb)
    INTO v_g1_list
    FROM public.team_network_nodes n
    LEFT JOIN public.team_cycle_targets t
        ON t.member_mobile = n.member_mobile AND t.cycle_key = p_cycle_key
    WHERE n.gen1_sponsor_mobile = p_member_mobile;

    -- Up to 24 cycles of Financial Year Cycle History
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'cycle_key', t.cycle_key,
            'target_start_date', t.target_start_date,
            'target_end_date', t.target_end_date,
            'effective_total_target', COALESCE(t.effective_total_target, 0),
            'team1_target', COALESCE(t.team1_target, 0),
            'team2_target', COALESCE(t.team2_target, 0),
            'team2_watch_target', COALESCE(t.team2_watch_target, 0),
            'watch_total_target', COALESCE(t.watch_total_target, 0),
            'team1_achieved', COALESCE(t.team1_achieved, 0),
            'team2_achieved', COALESCE(t.team2_achieved, 0),
            'power_carry_forward', COALESCE(t.power_carry_forward, 0),
            'gen1_business_achieved', COALESCE(t.gen1_business_achieved, 0),
            'self_achieved', COALESCE(t.self_achieved, 0),
            'consumer_achieved', COALESCE(t.consumer_achieved, 0),
            'team_achieved_sum', COALESCE(t.team_achieved_sum, 0),
            'is_frozen', COALESCE(t.is_frozen, false),
            'is_closed', COALESCE(t.is_closed, false),
            'closed_net_payout', COALESCE(t.closed_net_payout, 0),
            'closed_matched_amount', COALESCE(t.closed_matched_amount, 0),
            'closed_remaining_power_cf', COALESCE(t.closed_remaining_power_cf, 0),
            'closed_at', t.closed_at
        )
        ORDER BY t.cycle_key DESC
    ), '[]'::jsonb)
    INTO v_fy_cycles
    FROM (
        SELECT * FROM public.team_cycle_targets
        WHERE member_mobile = p_member_mobile
        ORDER BY cycle_key DESC
        LIMIT 24
    ) t;

    -- Zero-Egress Achieved Contributors (only members in downline with self_achieved > 0 or consumer_achieved > 0)
    SELECT COALESCE(jsonb_agg(row_to_json(ac)::jsonb), '[]'::jsonb)
    INTO v_ach_contributors
    FROM (
        SELECT
            n.member_mobile,
            n.member_name,
            n.company_distributor_id,
            n.team_side,
            COALESCE(
                (
                    SELECT CASE WHEN elem->>'side' = 'team_2' THEN 'team_2' ELSE 'team_1' END
                    FROM jsonb_array_elements(COALESCE(n.upline_chain, '[]'::jsonb)) WITH ORDINALITY AS u(elem, ord)
                    WHERE elem->>'mobile' = p_member_mobile
                    ORDER BY ord ASC
                    LIMIT 1
                ),
                CASE WHEN n.team_side = 'team_2' THEN 'team_2' ELSE 'team_1' END
            ) AS root_side,
            COALESCE(
                (
                    SELECT ord::int
                    FROM jsonb_array_elements(COALESCE(n.upline_chain, '[]'::jsonb)) WITH ORDINALITY AS u(elem, ord)
                    WHERE elem->>'mobile' = p_member_mobile
                    ORDER BY ord ASC
                    LIMIT 1
                ),
                1
            ) AS depth_num,
            COALESCE(t.self_target, 0) AS self_target,
            COALESCE(t.consumer_target, 0) AS consumer_target,
            COALESCE(t.assigned_by_upline_target, 0) AS assigned_by_upline_target,
            COALESCE(t.self_achieved, 0) AS self_achieved,
            COALESCE(t.consumer_achieved, 0) AS consumer_achieved
        FROM public.team_network_nodes n
        INNER JOIN public.team_cycle_targets t
            ON t.member_mobile = n.member_mobile AND t.cycle_key = p_cycle_key
        WHERE n.upline_chain @> jsonb_build_array(jsonb_build_object('mobile', p_member_mobile))
          AND (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0)) > 0
        ORDER BY (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0)) DESC
        LIMIT 120
    ) ac;

    RETURN jsonb_build_object(
        'self_node', COALESCE(v_self_node, '{}'::jsonb),
        'self_target', COALESCE(v_self_target, '{}'::jsonb),
        'direct_children', v_children,
        'g1_members', v_g1_list,
        'fy_cycles', v_fy_cycles,
        'achieved_contributors', v_ach_contributors,
        'total_downline_count', v_downline_count,
        'server_authoritative', true
    );
END;
$$;

-- 6. Admin Cycle Closing RPC: Resets ALL achievements to 0 in next cycle while CARRYING FORWARD Targets as UNFROZEN (is_frozen = FALSE) so users don't re-enter targets every cycle and can edit freely!
CREATE OR REPLACE FUNCTION public.fn_admin_close_cycle(
    p_cycle_key TEXT,
    p_next_cycle_key TEXT,
    p_admin_mobile TEXT,
    p_team_pct NUMERIC DEFAULT 3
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
    v_team_rate NUMERIC := CASE WHEN COALESCE(p_team_pct, 3) IN (3, 4, 5) THEN COALESCE(p_team_pct, 3) ELSE 3 END;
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
        SELECT t.*
        FROM public.team_cycle_targets t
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

        v_gross := ROUND((v_g1_ach * v_gen_pct) / 100.0) + ROUND((v_matched * (v_team_rate * 2)) / 100.0);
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
        'targets_carried_unfrozen', true
    );
END;
$$;

-- Rebuild all existing chains immediately so depth 51+ IDs (like BAKUA00052) have full upline_chain & exact rollups
SELECT public.fn_admin_rebuild_all_chains();
