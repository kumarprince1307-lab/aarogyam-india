-- ============================================================================
-- Migration 27: Lakh-Scale Zero-Egress Downline Search, GIN Indexes & Calc Parity
-- Run in Supabase SQL Editor after Migration 26 (Idempotent)
--
-- Fixes:
-- 1. GIN & B-Tree indexes on team_network_nodes & team_cycle_targets for 1L+ nodes
-- 2. fn_get_radar_tree_snapshot & fn_get_downline_children now include team1_target,
--    team2_target, team2_watch_target, watch_total_target, gen1_business_*, gen_team_*,
--    total_downline_count (so UI never needs to download all rows to compute subtotals)
-- 3. New Zero-Egress paginated RPC fn_search_downline_members() supporting lakhs of
--    downline members inside Postgres while returning ONLY 25-50 rows per page
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_tn_nodes_upline_chain_gin
    ON public.team_network_nodes USING GIN (upline_chain);

CREATE INDEX IF NOT EXISTS idx_tn_nodes_gen_chain_gin
    ON public.team_network_nodes USING GIN (gen_chain);

CREATE INDEX IF NOT EXISTS idx_tn_nodes_upline_mob
    ON public.team_network_nodes (upline_mobile);

CREATE INDEX IF NOT EXISTS idx_tn_nodes_gen1_mob
    ON public.team_network_nodes (gen1_sponsor_mobile);

CREATE INDEX IF NOT EXISTS idx_tn_targets_cycle_mob
    ON public.team_cycle_targets (cycle_key, member_mobile);

-- 1. Update fn_get_radar_tree_snapshot with full team1/team2 target columns & downline count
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

    -- Up to 24 cycles of Financial Year Cycle History (Zero Extra Egress)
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

    RETURN jsonb_build_object(
        'self_node', COALESCE(v_self_node, '{}'::jsonb),
        'self_target', COALESCE(v_self_target, '{}'::jsonb),
        'direct_children', v_children,
        'g1_members', v_g1_list,
        'fy_cycles', v_fy_cycles,
        'total_downline_count', v_downline_count,
        'server_authoritative', true
    );
END;
$$;

-- 2. Update fn_get_downline_children to include team1/team2/watch target fields
CREATE OR REPLACE FUNCTION public.fn_get_downline_children(
    p_parent_mobile TEXT,
    p_cycle_key TEXT,
    p_filter_side TEXT DEFAULT NULL,
    p_filter_category TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_children JSONB;
BEGIN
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
    WHERE n.upline_mobile = p_parent_mobile
      AND (NULLIF(p_filter_side, '') IS NULL OR n.team_side = p_filter_side)
      AND (
          NULLIF(p_filter_category, '') IS NULL
          OR (p_filter_category = 'cabinet' AND n.is_cabinet)
          OR (p_filter_category = 'generation' AND n.is_generation)
          OR n.team_category = p_filter_category
      );

    RETURN v_children;
END;
$$;

-- 3. Lakh-Scale Zero-Egress Server-Side Paginated Search & Filter RPC (returns only 25-50 rows/page)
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
            n.gen1_sponsor_mobile,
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
