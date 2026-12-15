-- ============================================================================
-- Migration 20: Real Bottom-Up Target Rollup Fix (No Forced Upline Fake Target)
-- Aarogyam India | Rule XXXIX Compliance
-- Date: 2026-12-15
-- Run in Supabase SQL Editor (Idempotent)
--
-- What this fixes:
-- 1. Upline-assigned target (`assigned_by_upline_target`) is stored ONLY as a
--    Proposed / Suggested Target for the downline member. It NEVER artificially
--    inflates `effective_total_target` or upline watches until the downline
--    member either distributes real targets to their own downline or sets/confirms
--    their own `self_target` / `consumer_target`.
-- 2. Excludes 'ROOT' sentinel from `team_cycle_targets` rollup loops.
-- 3. Fixes `v_up_node` / `v_g1_node` check in `fn_register_team_node`.
-- 4. Recalculates any existing cycle rows bottom-up immediately.
-- ============================================================================

-- 1. Fix fn_recalc_member_and_ancestors (Pure Bottom-Up Effective Target)
CREATE OR REPLACE FUNCTION public.fn_recalc_member_and_ancestors(
    p_cycle_key TEXT,
    p_member_mobile TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_upline_chain JSONB := '[]'::jsonb;
    v_gen_chain JSONB := '[]'::jsonb;
    v_cur_mob TEXT;
    v_dl_target NUMERIC;
    v_t1_target NUMERIC;
    v_t2_target NUMERIC;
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

    SELECT COALESCE(upline_chain, '[]'::jsonb), COALESCE(gen_chain, '[]'::jsonb)
    INTO v_upline_chain, v_gen_chain
    FROM public.team_network_nodes
    WHERE member_mobile = p_member_mobile;

    -- Pass A: Binary Placement Rollup (bottom-up along upline_chain)
    FOR v_cur_mob IN
        SELECT p_member_mobile AS mob
        UNION ALL
        SELECT elem->>'mobile' AS mob
        FROM jsonb_array_elements(COALESCE(v_upline_chain, '[]'::jsonb)) AS elem
        WHERE NULLIF(elem->>'mobile', '') IS NOT NULL
          AND UPPER(elem->>'mobile') <> 'ROOT'
    LOOP
        INSERT INTO public.team_cycle_targets (cycle_key, member_mobile)
        VALUES (p_cycle_key, v_cur_mob)
        ON CONFLICT (cycle_key, member_mobile) DO NOTHING;

        SELECT
            COALESCE(SUM(COALESCE(t.effective_total_target, 0)), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_1' THEN COALESCE(t.effective_total_target, 0) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN COALESCE(t.effective_total_target, 0) ELSE 0 END), 0),
            COALESCE(SUM(COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.team_achieved_sum, 0)), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_1' THEN (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.team_achieved_sum, 0)) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.team_achieved_sum, 0)) ELSE 0 END), 0)
        INTO v_dl_target, v_t1_target, v_t2_target, v_dl_ach, v_t1_ach, v_t2_ach
        FROM public.team_network_nodes n
        LEFT JOIN public.team_cycle_targets t
            ON t.member_mobile = n.member_mobile AND t.cycle_key = p_cycle_key
        WHERE n.upline_mobile = v_cur_mob;

        -- IMPORTANT: Only committed self + consumer + real downline rollup counts as effective_total_target!
        -- `assigned_by_upline_target` remains purely a proposed/suggested target until accepted or distributed.
        UPDATE public.team_cycle_targets
        SET
            downline_target_sum = v_dl_target,
            team1_target = v_t1_target,
            team2_target = v_t2_target,
            effective_total_target = COALESCE(self_target, 0) + COALESCE(consumer_target, 0) + v_dl_target,
            team_achieved_sum = v_dl_ach,
            team1_achieved = v_t1_ach,
            team2_achieved = v_t2_ach,
            updated_at = NOW()
        WHERE cycle_key = p_cycle_key AND member_mobile = v_cur_mob;
    END LOOP;

    -- Pass B: Generation Rollup (bottom-up along gen_chain — independent of binary spill)
    FOR v_cur_mob IN
        SELECT p_member_mobile AS mob
        UNION ALL
        SELECT elem #>> '{}' AS mob
        FROM jsonb_array_elements(COALESCE(v_gen_chain, '[]'::jsonb)) AS elem
        WHERE NULLIF(elem #>> '{}', '') IS NOT NULL
          AND UPPER(elem #>> '{}') <> 'ROOT'
    LOOP
        INSERT INTO public.team_cycle_targets (cycle_key, member_mobile)
        VALUES (p_cycle_key, v_cur_mob)
        ON CONFLICT (cycle_key, member_mobile) DO NOTHING;

        SELECT
            COALESCE(SUM(COALESCE(t.self_target, 0) + COALESCE(t.consumer_target, 0)), 0),
            COALESCE(SUM(COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0)), 0),
            COALESCE(SUM(CASE WHEN n.is_generation THEN (COALESCE(t.self_target, 0) + COALESCE(t.consumer_target, 0) + COALESCE(t.gen_team_target, 0)) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.is_generation THEN (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.gen_team_achieved, 0)) ELSE 0 END), 0)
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
    END LOOP;
END;
$$;

-- 2. Fix v_up_node / v_upline_sid ordering in fn_register_team_node
CREATE OR REPLACE FUNCTION public.fn_register_team_node(
    p_member_mobile TEXT,
    p_member_name TEXT,
    p_upline_mobile TEXT,
    p_company_id TEXT,
    p_team_side TEXT DEFAULT 'team_1',
    p_team_category TEXT DEFAULT 'normal',
    p_is_cabinet BOOLEAN DEFAULT FALSE,
    p_is_generation BOOLEAN DEFAULT TRUE,
    p_gen1_sponsor_mobile TEXT DEFAULT NULL,
    p_upline_netsurf_id TEXT DEFAULT '',
    p_gen1_sponsor_netsurf_id TEXT DEFAULT '',
    p_node_status TEXT DEFAULT 'joined',
    p_placed_by_mobile TEXT DEFAULT NULL,
    p_member_profile_id UUID DEFAULT NULL,
    p_member_share_id TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_existing RECORD;
    v_dup_cid RECORD;
    v_up_node RECORD;
    v_g1_node RECORD;
    v_new_upline_chain JSONB;
    v_new_gen_chain JSONB;
    v_g1 TEXT;
    v_upline_sid TEXT := '';
    v_up_name TEXT := '';
    v_clean_cid TEXT := UPPER(TRIM(COALESCE(p_company_id, '')));
BEGIN
    IF NULLIF(v_clean_cid, '') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'status', 'missing_netsurf_id', 'message', 'टीम में जोड़ने के लिए साथी की Netsurf / कंपनी ID दर्ज करना अनिवार्य है।');
    END IF;

    IF p_member_mobile = p_upline_mobile THEN
        RETURN jsonb_build_object('ok', false, 'status', 'self_loop_blocked', 'message', 'स्वयं को अपनी डाउनलाइन में नहीं जोड़ा जा सकता।');
    END IF;

    SELECT * INTO v_existing FROM public.team_network_nodes WHERE member_mobile = p_member_mobile LIMIT 1;
    IF v_existing.id IS NOT NULL THEN
        SELECT full_name INTO v_up_name FROM public.profiles WHERE mobile = v_existing.upline_mobile LIMIT 1;
        RETURN jsonb_build_object(
            'ok', false,
            'status', 'already_linked',
            'member_mobile', v_existing.member_mobile,
            'member_name', v_existing.member_name,
            'member_share_id', v_existing.member_share_id,
            'company_distributor_id', v_existing.company_distributor_id,
            'existing_upline_mobile', v_existing.upline_mobile,
            'existing_upline_name', COALESCE(v_up_name, v_existing.upline_mobile),
            'existing_team_side', v_existing.team_side,
            'existing_category', v_existing.team_category,
            'message', 'यह साथी पहले से किसी अन्य अपलाइन नेटवर्क में जुड़ा है — बदलाव केवल Admin कर सकते हैं।'
        );
    END IF;

    SELECT * INTO v_dup_cid
    FROM public.team_network_nodes
    WHERE UPPER(company_distributor_id) = v_clean_cid
    LIMIT 1;
    IF v_dup_cid.id IS NOT NULL THEN
        RETURN jsonb_build_object(
            'ok', false,
            'status', 'duplicate_netsurf_id',
            'member_mobile', v_dup_cid.member_mobile,
            'member_name', v_dup_cid.member_name,
            'message', 'यह Netsurf ID (' || v_clean_cid || ') पहले से ' || COALESCE(v_dup_cid.member_name, v_dup_cid.member_mobile) || ' के नाम पर दर्ज है।'
        );
    END IF;

    -- Fetch upline share_id first, then upline node (so record check is explicit via v_up_node.id)
    SELECT share_id INTO v_upline_sid FROM public.profiles WHERE mobile = p_upline_mobile LIMIT 1;
    SELECT * INTO v_up_node FROM public.team_network_nodes WHERE member_mobile = p_upline_mobile LIMIT 1;

    IF v_up_node.id IS NOT NULL AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(v_up_node.upline_chain, '[]'::jsonb)) el
        WHERE el->>'mobile' = p_member_mobile
    ) THEN
        RETURN jsonb_build_object('ok', false, 'status', 'cycle_blocked', 'message', 'सर्कुलर प्लेसमेंट अमान्य है।');
    END IF;

    v_new_upline_chain := CASE
        WHEN UPPER(COALESCE(p_upline_mobile, '')) = 'ROOT' THEN '[]'::jsonb
        ELSE jsonb_build_array(jsonb_build_object('mobile', p_upline_mobile, 'side', p_team_side))
    END;
    IF v_up_node.id IS NOT NULL AND jsonb_array_length(COALESCE(v_up_node.upline_chain, '[]'::jsonb)) > 0 THEN
        v_new_upline_chain := v_new_upline_chain || v_up_node.upline_chain;
    END IF;

    v_g1 := COALESCE(NULLIF(TRIM(p_gen1_sponsor_mobile), ''), p_upline_mobile);
    IF v_g1 = p_member_mobile THEN
        RETURN jsonb_build_object('ok', false, 'status', 'self_loop_blocked', 'message', 'स्वयं को अपना G1 स्पॉन्सर नहीं बनाया जा सकता।');
    END IF;

    SELECT * INTO v_g1_node FROM public.team_network_nodes WHERE member_mobile = v_g1 LIMIT 1;
    IF v_g1_node.id IS NOT NULL AND EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(COALESCE(v_g1_node.gen_chain, '[]'::jsonb)) gm
        WHERE gm = p_member_mobile
    ) THEN
        RETURN jsonb_build_object('ok', false, 'status', 'cycle_blocked', 'message', 'सर्कुलर जनरेशन चेन अमान्य है।');
    END IF;

    v_new_gen_chain := CASE
        WHEN UPPER(COALESCE(v_g1, '')) = 'ROOT' THEN '[]'::jsonb
        ELSE jsonb_build_array(v_g1)
    END;
    IF v_g1_node.id IS NOT NULL AND jsonb_array_length(COALESCE(v_g1_node.gen_chain, '[]'::jsonb)) > 0 THEN
        v_new_gen_chain := v_new_gen_chain || v_g1_node.gen_chain;
    END IF;

    INSERT INTO public.team_network_nodes (
        member_mobile, member_name, member_profile_id, member_share_id, company_distributor_id,
        upline_mobile, upline_share_id, upline_netsurf_id, upline_chain,
        gen1_sponsor_mobile, gen1_sponsor_netsurf_id, gen_chain,
        team_side, team_category, is_cabinet, is_generation, node_status, placed_by_mobile
    ) VALUES (
        p_member_mobile, p_member_name, p_member_profile_id, COALESCE(p_member_share_id, ''), v_clean_cid,
        p_upline_mobile, COALESCE(v_upline_sid, ''), UPPER(TRIM(COALESCE(p_upline_netsurf_id, ''))), v_new_upline_chain,
        v_g1, UPPER(TRIM(COALESCE(p_gen1_sponsor_netsurf_id, ''))), v_new_gen_chain,
        p_team_side, p_team_category, COALESCE(p_is_cabinet, false), COALESCE(p_is_generation, true),
        COALESCE(p_node_status, 'joined'), COALESCE(NULLIF(p_placed_by_mobile, ''), p_upline_mobile)
    );

    RETURN jsonb_build_object('ok', true, 'status', 'created', 'member_mobile', p_member_mobile, 'company_distributor_id', v_clean_cid);
END;
$$;

-- 3. Cleanup any accidental ROOT target rows & recalculate all existing cycle rows bottom-up
DELETE FROM public.team_cycle_targets WHERE UPPER(member_mobile) = 'ROOT';

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT DISTINCT t.cycle_key, t.member_mobile
        FROM public.team_cycle_targets t
        ORDER BY t.cycle_key, t.member_mobile
    LOOP
        PERFORM public.fn_recalc_member_and_ancestors(r.cycle_key, r.member_mobile);
    END LOOP;
END;
$$;
