-- ============================================================================
-- Migration 21: Strict Binary 2-Slot Auto-Spillover, G1 Upline-Only Guard,
--               Power Carry-Forward Business & FY Cycle Summary Snapshot
-- Aarogyam India | Rule XXXIX Upgrade
-- Date: 2026-12-15
-- Run in Supabase SQL Editor (Idempotent)
-- ============================================================================

-- 1. Add Power Carry-Forward, Cycle Closing & Previous Total Income columns
ALTER TABLE IF EXISTS public.team_cycle_targets
    ADD COLUMN IF NOT EXISTS power_carry_forward NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_closed BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS closed_net_payout NUMERIC NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS closed_matched_amount NUMERIC NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS closed_remaining_power_cf NUMERIC NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;

ALTER TABLE IF EXISTS public.team_network_nodes
    ADD COLUMN IF NOT EXISTS previous_total_income NUMERIC NOT NULL DEFAULT 0;

-- Drop older parameter signatures cleanly so no ambiguous overload exists
DROP FUNCTION IF EXISTS public.fn_register_team_node(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.fn_upsert_cycle_target_and_rollup(TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, JSONB, BOOLEAN, DATE, DATE);
DROP FUNCTION IF EXISTS public.fn_set_member_previous_income(TEXT, TEXT, TEXT, NUMERIC);

-- 2. Update fn_recalc_member_and_ancestors (Bottom-Up Real Target + Power Carry-Forward)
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
    v_next_mob TEXT;
    v_hops INT := 0;
    v_visited TEXT[] := ARRAY[]::TEXT[];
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

    -- Pass A: Strict Bottom-Up Binary Placement Rollup (walks upline_mobile directly, cycle-safe)
    v_cur_mob := p_member_mobile;
    v_hops := 0;
    v_visited := ARRAY[]::TEXT[];
    WHILE v_hops < 60 AND NULLIF(TRIM(COALESCE(v_cur_mob, '')), '') IS NOT NULL AND UPPER(TRIM(v_cur_mob)) <> 'ROOT' AND NOT (v_cur_mob = ANY(v_visited)) LOOP
        v_visited := array_append(v_visited, v_cur_mob);

        INSERT INTO public.team_cycle_targets (cycle_key, member_mobile)
        VALUES (p_cycle_key, v_cur_mob)
        ON CONFLICT (cycle_key, member_mobile) DO NOTHING;

        -- Note: power_carry_forward is NEVER added into team_achieved_sum / team1_achieved (Target Achievement stays 100% pure current-cycle)
        -- Only a member placed in Team 2 contributes to this upline's committed
        -- target and achievement rollup. Team 1 remains separately measurable
        -- as the power leg, but never inflates this upline's personal totals.
        SELECT
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN COALESCE(t.effective_total_target, 0) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_1' THEN COALESCE(t.effective_total_target, 0) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN COALESCE(t.effective_total_target, 0) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.team_achieved_sum, 0)) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_1' THEN (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.team_achieved_sum, 0)) ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN n.team_side = 'team_2' THEN (COALESCE(t.self_achieved, 0) + COALESCE(t.consumer_achieved, 0) + COALESCE(t.team_achieved_sum, 0)) ELSE 0 END), 0)
        INTO v_dl_target, v_t1_target, v_t2_target, v_dl_ach, v_t1_ach, v_t2_ach
        FROM public.team_network_nodes n
        LEFT JOIN public.team_cycle_targets t
            ON t.member_mobile = n.member_mobile AND t.cycle_key = p_cycle_key
        WHERE n.upline_mobile = v_cur_mob;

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

        v_next_mob := NULL;
        SELECT upline_mobile INTO v_next_mob FROM public.team_network_nodes WHERE member_mobile = v_cur_mob LIMIT 1;
        v_cur_mob := v_next_mob;
        v_hops := v_hops + 1;
    END LOOP;

    -- Pass B: Strict Bottom-Up Generation Rollup (walks gen1_sponsor_mobile directly, independent of binary spill)
    v_cur_mob := p_member_mobile;
    v_hops := 0;
    v_visited := ARRAY[]::TEXT[];
    WHILE v_hops < 60 AND NULLIF(TRIM(COALESCE(v_cur_mob, '')), '') IS NOT NULL AND UPPER(TRIM(v_cur_mob)) <> 'ROOT' AND NOT (v_cur_mob = ANY(v_visited)) LOOP
        v_visited := array_append(v_visited, v_cur_mob);

        INSERT INTO public.team_cycle_targets (cycle_key, member_mobile)
        VALUES (p_cycle_key, v_cur_mob)
        ON CONFLICT (cycle_key, member_mobile) DO NOTHING;

        -- Strict G1 Business Rule: ONLY Consumer/Retail business rolls up into Upline G1 (NOT general team self_target!)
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

-- 3. New RPC: Live Binary Slot Checker & Auto Bottom-Spillover Finder
CREATE OR REPLACE FUNCTION public.fn_find_bottom_binary_slot(
    p_upline_mobile TEXT,
    p_team_side TEXT DEFAULT 'team_1'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_cur_mob TEXT := TRIM(COALESCE(p_upline_mobile, ''));
    v_side TEXT := CASE WHEN p_team_side = 'team_2' THEN 'team_2' ELSE 'team_1' END;
    v_next RECORD;
    v_direct_occupant_mob TEXT := '';
    v_direct_occupant_name TEXT := '';
    v_direct_occupant_cid TEXT := '';
    v_cur_name TEXT := '';
    v_cur_cid TEXT := '';
    v_hops INT := 0;
BEGIN
    IF v_cur_mob = '' THEN
        RETURN jsonb_build_object('ok', false, 'message', 'Upline मोबाइल आवश्यक है');
    END IF;

    LOOP
        EXIT WHEN v_hops >= 60;
        SELECT member_mobile, member_name, company_distributor_id
        INTO v_next
        FROM public.team_network_nodes
        WHERE upline_mobile = v_cur_mob
          AND team_side = v_side
        ORDER BY created_at ASC
        LIMIT 1;

        IF NOT FOUND THEN
            EXIT;
        END IF;

        IF v_hops = 0 THEN
            v_direct_occupant_mob := v_next.member_mobile;
            v_direct_occupant_name := v_next.member_name;
            v_direct_occupant_cid := v_next.company_distributor_id;
        END IF;

        v_cur_mob := v_next.member_mobile;
        v_hops := v_hops + 1;
    END LOOP;

    SELECT COALESCE(n.member_name, p.full_name, v_cur_mob), COALESCE(n.company_distributor_id, '')
    INTO v_cur_name, v_cur_cid
    FROM (SELECT v_cur_mob AS m) x
    LEFT JOIN public.team_network_nodes n ON n.member_mobile = x.m
    LEFT JOIN public.profiles p ON p.mobile = x.m;

    RETURN jsonb_build_object(
        'ok', true,
        'requested_upline_mobile', p_upline_mobile,
        'team_side', v_side,
        'is_direct_free', (v_hops = 0),
        'spillover_hops', v_hops,
        'direct_occupant_mobile', v_direct_occupant_mob,
        'direct_occupant_name', v_direct_occupant_name,
        'direct_occupant_cid', v_direct_occupant_cid,
        'slot_upline_mobile', v_cur_mob,
        'slot_upline_name', COALESCE(v_cur_name, v_cur_mob),
        'slot_upline_cid', COALESCE(v_cur_cid, '')
    );
END;
$$;

-- 4. Upgrade fn_register_team_node:
--    - Strict 2-slot binary placement with automatic extreme-bottom spillover
--    - Strict G1 rule: G1 MUST be in upline lineage (NO Cross-Line G1 & NO Downline G1)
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
    p_member_share_id TEXT DEFAULT '',
    p_auto_spillover BOOLEAN DEFAULT TRUE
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
    v_slot JSONB;
    v_actual_upline TEXT;
    v_actual_upline_name TEXT := '';
    v_actual_upline_cid TEXT := '';
    v_new_upline_chain JSONB;
    v_new_gen_chain JSONB;
    v_g1 TEXT;
    v_g1_cid TEXT := UPPER(TRIM(COALESCE(p_gen1_sponsor_netsurf_id, '')));
    v_upline_sid TEXT := '';
    v_up_name TEXT := '';
    v_side TEXT := CASE WHEN p_team_side = 'team_2' THEN 'team_2' ELSE 'team_1' END;
    v_clean_cid TEXT := UPPER(TRIM(COALESCE(p_company_id, '')));
    v_existing_slot RECORD;
BEGIN
    IF NULLIF(v_clean_cid, '') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'status', 'missing_netsurf_id', 'message', 'टीम में जोड़ने के लिए साथी की Netsurf / कंपनी ID दर्ज करना अनिवार्य है।');
    END IF;

    IF p_member_mobile = p_upline_mobile THEN
        RETURN jsonb_build_object('ok', false, 'status', 'self_loop_blocked', 'message', 'स्वयं को अपनी डाउनलाइन में नहीं जोड़ा जा सकता।');
    END IF;

    -- Already linked check (Anti-Hijack)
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

    -- Duplicate Netsurf ID check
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

    -- Resolve Binary Slot (Strict 2-Slot + Auto Extreme-Bottom Spillover)
    v_actual_upline := p_upline_mobile;
    IF UPPER(COALESCE(p_upline_mobile, '')) <> 'ROOT' THEN
        SELECT * INTO v_existing_slot
        FROM public.team_network_nodes
        WHERE upline_mobile = p_upline_mobile AND team_side = v_side
        LIMIT 1;

        IF v_existing_slot.id IS NOT NULL THEN
            IF NOT COALESCE(p_auto_spillover, TRUE) THEN
                RETURN jsonb_build_object(
                    'ok', false,
                    'status', 'binary_slot_occupied',
                    'existing_member_mobile', v_existing_slot.member_mobile,
                    'existing_member_name', v_existing_slot.member_name,
                    'message', 'इस अपलाइन का ' || CASE WHEN v_side = 'team_2' THEN 'Team 2 (Right)' ELSE 'Team 1 (Left)' END || ' स्लॉट पहले से ' || COALESCE(v_existing_slot.member_name, v_existing_slot.member_mobile) || ' से भरा है।'
                );
            END IF;
            v_slot := public.fn_find_bottom_binary_slot(p_upline_mobile, v_side);
            v_actual_upline := COALESCE(NULLIF(v_slot->>'slot_upline_mobile', ''), p_upline_mobile);
            v_actual_upline_name := COALESCE(v_slot->>'slot_upline_name', '');
            v_actual_upline_cid := COALESCE(NULLIF(v_slot->>'slot_upline_cid', ''), UPPER(TRIM(COALESCE(p_upline_netsurf_id, ''))));
        END IF;
    END IF;

    IF v_actual_upline = p_member_mobile THEN
        RETURN jsonb_build_object('ok', false, 'status', 'self_loop_blocked', 'message', 'स्वयं को अपनी डाउनलाइन में नहीं जोड़ा जा सकता।');
    END IF;

    SELECT share_id INTO v_upline_sid FROM public.profiles WHERE mobile = v_actual_upline LIMIT 1;
    SELECT * INTO v_up_node FROM public.team_network_nodes WHERE member_mobile = v_actual_upline LIMIT 1;

    IF v_actual_upline_name = '' THEN
        v_actual_upline_name := COALESCE(v_up_node.member_name, v_actual_upline);
    END IF;
    IF v_actual_upline_cid = '' THEN
        v_actual_upline_cid := COALESCE(v_up_node.company_distributor_id, UPPER(TRIM(COALESCE(p_upline_netsurf_id, ''))));
    END IF;

    IF v_up_node.id IS NOT NULL AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(v_up_node.upline_chain, '[]'::jsonb)) el
        WHERE el->>'mobile' = p_member_mobile
    ) THEN
        RETURN jsonb_build_object('ok', false, 'status', 'cycle_blocked', 'message', 'सर्कुलर प्लेसमेंट अमान्य है।');
    END IF;

    v_new_upline_chain := CASE
        WHEN UPPER(COALESCE(v_actual_upline, '')) = 'ROOT' THEN '[]'::jsonb
        ELSE jsonb_build_array(jsonb_build_object('mobile', v_actual_upline, 'side', v_side))
    END;
    IF v_up_node.id IS NOT NULL AND jsonb_array_length(COALESCE(v_up_node.upline_chain, '[]'::jsonb)) > 0 THEN
        v_new_upline_chain := v_new_upline_chain || v_up_node.upline_chain;
    END IF;

    -- G1 Sponsor Validation: MUST be in this node's upline lineage (NO Cross-Line & NO Downline!)
    v_g1 := COALESCE(NULLIF(TRIM(p_gen1_sponsor_mobile), ''), p_upline_mobile);
    IF v_g1 = p_member_mobile THEN
        RETURN jsonb_build_object('ok', false, 'status', 'self_loop_blocked', 'message', 'स्वयं को अपना G1 स्पॉन्सर नहीं बनाया जा सकता।');
    END IF;

    IF UPPER(v_g1) <> 'ROOT'
       AND UPPER(COALESCE(v_actual_upline, '')) <> 'ROOT'
       AND v_g1 <> v_actual_upline
       AND v_g1 <> p_upline_mobile
       AND NOT EXISTS (
           SELECT 1 FROM jsonb_array_elements(COALESCE(v_new_upline_chain, '[]'::jsonb)) el
           WHERE el->>'mobile' = v_g1
       ) THEN
        RETURN jsonb_build_object(
            'ok', false,
            'status', 'crossline_g1_blocked',
            'message', '❌ Cross-Line या Downline व्यक्ति को G1 स्पॉन्सर नहीं बनाया जा सकता! G1 स्पॉन्सर केवल आपकी अपलाइन चेन में से ही हो सकता है।'
        );
    END IF;

    SELECT * INTO v_g1_node FROM public.team_network_nodes WHERE member_mobile = v_g1 LIMIT 1;
    IF v_g1_node.id IS NOT NULL THEN
        IF v_g1_cid = '' THEN
            v_g1_cid := COALESCE(v_g1_node.company_distributor_id, '');
        END IF;
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(COALESCE(v_g1_node.gen_chain, '[]'::jsonb)) gm
            WHERE gm = p_member_mobile
        ) THEN
            RETURN jsonb_build_object('ok', false, 'status', 'cycle_blocked', 'message', 'सर्कुलर जनरेशन चेन अमान्य है।');
        END IF;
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
        v_actual_upline, COALESCE(v_upline_sid, ''), UPPER(TRIM(COALESCE(v_actual_upline_cid, ''))), v_new_upline_chain,
        v_g1, UPPER(TRIM(COALESCE(v_g1_cid, ''))), v_new_gen_chain,
        v_side, p_team_category, COALESCE(p_is_cabinet, false), COALESCE(p_is_generation, true),
        COALESCE(p_node_status, 'joined'), COALESCE(NULLIF(p_placed_by_mobile, ''), p_upline_mobile)
    );

    RETURN jsonb_build_object(
        'ok', true,
        'status', 'created',
        'member_mobile', p_member_mobile,
        'company_distributor_id', v_clean_cid,
        'placed_under_mobile', v_actual_upline,
        'placed_under_name', v_actual_upline_name,
        'placed_under_cid', v_actual_upline_cid,
        'spillover_applied', (v_actual_upline <> p_upline_mobile),
        'team_side', v_side,
        'gen1_sponsor_mobile', v_g1
    );
END;
$$;

-- 5. Update fn_upsert_cycle_target_and_rollup to accept p_power_carry_forward
CREATE OR REPLACE FUNCTION public.fn_upsert_cycle_target_and_rollup(
    p_cycle_key TEXT,
    p_member_mobile TEXT,
    p_actor_mobile TEXT,
    p_actor_role TEXT DEFAULT 'user',
    p_self_target NUMERIC DEFAULT NULL,
    p_consumer_target NUMERIC DEFAULT NULL,
    p_assigned_by_upline_target NUMERIC DEFAULT NULL,
    p_self_achieved NUMERIC DEFAULT NULL,
    p_consumer_achieved NUMERIC DEFAULT NULL,
    p_weekly_retail_json JSONB DEFAULT NULL,
    p_confirm_freeze BOOLEAN DEFAULT FALSE,
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL,
    p_power_carry_forward NUMERIC DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_cur RECORD;
    v_node RECORD;
    v_new_audit JSONB;
    v_is_reducing BOOLEAN := FALSE;
    v_is_master_admin BOOLEAN := (
        p_actor_role = 'admin'
        AND p_actor_mobile IN ('7974422572', '7049294111')
    );
    v_is_authorized BOOLEAN := FALSE;
BEGIN
    SELECT id, member_name, upline_mobile, upline_chain, gen1_sponsor_mobile, gen_chain
    INTO v_node
    FROM public.team_network_nodes
    WHERE member_mobile = p_member_mobile
    LIMIT 1;

    -- Cross-Line & Hijack Guard: if member is in network, only Self, Ancestor Upline, or Master Admin may touch their cycle target/freeze!
    IF v_node.id IS NOT NULL THEN
        IF v_is_master_admin OR COALESCE(p_actor_mobile, '') = COALESCE(p_member_mobile, '') THEN
            v_is_authorized := TRUE;
        ELSIF COALESCE(v_node.upline_mobile, '') = COALESCE(p_actor_mobile, '')
           OR COALESCE(v_node.gen1_sponsor_mobile, '') = COALESCE(p_actor_mobile, '') THEN
            v_is_authorized := TRUE;
        ELSIF EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(v_node.upline_chain, '[]'::jsonb)) elem
            WHERE elem->>'mobile' = p_actor_mobile
        ) OR EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(COALESCE(v_node.gen_chain, '[]'::jsonb)) gm
            WHERE gm = p_actor_mobile
        ) THEN
            v_is_authorized := TRUE;
        END IF;

        IF NOT v_is_authorized THEN
            RETURN jsonb_build_object(
                'ok', false,
                'status', 'cross_line_blocked',
                'message', 'यह साथी दूसरी अपलाइन की टीम में जुड़ा है — क्रॉस-लाइन से इनका टारगेट/फ़्रीज़ नहीं बदला जा सकता।'
            );
        END IF;
    END IF;

    INSERT INTO public.team_cycle_targets (cycle_key, member_mobile)
    VALUES (p_cycle_key, p_member_mobile)
    ON CONFLICT (cycle_key, member_mobile) DO NOTHING;

    SELECT * INTO v_cur
    FROM public.team_cycle_targets
    WHERE cycle_key = p_cycle_key AND member_mobile = p_member_mobile
    FOR UPDATE;

    v_is_reducing := (
        (p_self_target IS NOT NULL AND p_self_target < v_cur.self_target) OR
        (p_consumer_target IS NOT NULL AND p_consumer_target < v_cur.consumer_target) OR
        (p_assigned_by_upline_target IS NOT NULL AND p_assigned_by_upline_target < v_cur.assigned_by_upline_target)
    );

    IF v_cur.is_frozen AND v_is_reducing AND NOT v_is_master_admin THEN
        RETURN jsonb_build_object(
            'ok', false,
            'status', 'frozen_locked',
            'message', 'यह टारगेट फ़्रीज़ (Lock) है — इसे कम नहीं किया जा सकता (केवल बढ़ाया जा सकता है)। अनफ़्रीज़ केवल Admin कर सकते हैं।'
        );
    END IF;

    v_new_audit := COALESCE(v_cur.audit_log_json, '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object(
            'by', p_actor_mobile,
            'role', p_actor_role,
            'at', NOW(),
            'self_t', COALESCE(p_self_target, v_cur.self_target),
            'cons_t', COALESCE(p_consumer_target, v_cur.consumer_target),
            'up_t', COALESCE(p_assigned_by_upline_target, v_cur.assigned_by_upline_target),
            'pwr_cf', COALESCE(p_power_carry_forward, v_cur.power_carry_forward, 0),
            'freeze', (p_confirm_freeze OR v_cur.is_frozen)
        )
    );

    UPDATE public.team_cycle_targets
    SET
        self_target = COALESCE(p_self_target, self_target),
        consumer_target = COALESCE(p_consumer_target, consumer_target),
        assigned_by_upline_target = COALESCE(p_assigned_by_upline_target, assigned_by_upline_target),
        assigned_by_mobile = CASE WHEN p_assigned_by_upline_target IS NOT NULL THEN p_actor_mobile ELSE assigned_by_mobile END,
        self_achieved = COALESCE(p_self_achieved, self_achieved),
        consumer_achieved = COALESCE(p_consumer_achieved, consumer_achieved),
        power_carry_forward = COALESCE(p_power_carry_forward, power_carry_forward, 0),
        weekly_retail_json = COALESCE(p_weekly_retail_json, weekly_retail_json),
        target_start_date = COALESCE(p_start_date, target_start_date),
        target_end_date = COALESCE(p_end_date, target_end_date),
        is_frozen = CASE WHEN p_confirm_freeze THEN TRUE ELSE is_frozen END,
        target_status = CASE
            WHEN p_confirm_freeze OR is_frozen THEN 'confirmed_frozen'
            WHEN p_assigned_by_upline_target IS NOT NULL THEN 'assigned_by_upline'
            ELSE target_status
        END,
        confirmed_by_mobile = CASE WHEN p_confirm_freeze AND NOT is_frozen THEN p_actor_mobile ELSE confirmed_by_mobile END,
        confirmed_at = CASE WHEN p_confirm_freeze AND NOT is_frozen THEN NOW() ELSE confirmed_at END,
        updated_by_mobile = p_actor_mobile,
        audit_log_json = v_new_audit,
        updated_at = NOW()
    WHERE cycle_key = p_cycle_key AND member_mobile = p_member_mobile;

    PERFORM public.fn_recalc_member_and_ancestors(p_cycle_key, p_member_mobile);

    RETURN jsonb_build_object('ok', true, 'status', 'saved_and_rolled_up');
END;
$$;

-- 6. Update fn_get_radar_tree_snapshot to include fy_cycles_summary & power_carry_forward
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
BEGIN
    SELECT to_jsonb(n) INTO v_self_node
    FROM public.team_network_nodes n WHERE n.member_mobile = p_member_mobile LIMIT 1;

    SELECT to_jsonb(t) INTO v_self_target
    FROM public.team_cycle_targets t WHERE t.cycle_key = p_cycle_key AND t.member_mobile = p_member_mobile LIMIT 1;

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
            'effective_total_target', COALESCE(t.effective_total_target, 0),
            'self_achieved', COALESCE(t.self_achieved, 0),
            'consumer_achieved', COALESCE(t.consumer_achieved, 0),
            'team_achieved_sum', COALESCE(t.team_achieved_sum, 0),
            'power_carry_forward', COALESCE(t.power_carry_forward, 0),
            'previous_total_income', COALESCE(n.previous_total_income, 0),
            'team1_achieved', COALESCE(t.team1_achieved, 0),
            'team2_achieved', COALESCE(t.team2_achieved, 0),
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
        'fy_cycles', v_fy_cycles
    );
END;
$$;

-- 7. Update fn_get_downline_children so L2/L3 drilldowns also include power_carry_forward cleanly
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
            'effective_total_target', COALESCE(t.effective_total_target, 0),
            'self_achieved', COALESCE(t.self_achieved, 0),
            'consumer_achieved', COALESCE(t.consumer_achieved, 0),
            'team_achieved_sum', COALESCE(t.team_achieved_sum, 0),
            'power_carry_forward', COALESCE(t.power_carry_forward, 0),
            'previous_total_income', COALESCE(n.previous_total_income, 0),
            'team1_achieved', COALESCE(t.team1_achieved, 0),
            'team2_achieved', COALESCE(t.team2_achieved, 0),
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

-- 8. Compact Zero-Egress RPC: Track whether Diary/Survey/KhataBook contacts belong to Own Downline vs Cross-Line Network
CREATE OR REPLACE FUNCTION public.fn_check_contacts_network_status(
    p_mobiles TEXT[],
    p_viewer_mobile TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_res JSONB;
BEGIN
    IF p_mobiles IS NULL OR array_length(p_mobiles, 1) IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'member_mobile', n.member_mobile,
            'member_name', n.member_name,
            'company_distributor_id', n.company_distributor_id,
            'upline_mobile', n.upline_mobile,
            'upline_netsurf_id', n.upline_netsurf_id,
            'upline_name', COALESCE(up.member_name, pr.full_name, n.upline_mobile),
            'is_in_viewer_downline', (
                COALESCE(p_viewer_mobile, '') <> '' AND (
                    n.upline_mobile = p_viewer_mobile
                    OR n.gen1_sponsor_mobile = p_viewer_mobile
                    OR EXISTS (
                        SELECT 1 FROM jsonb_array_elements(COALESCE(n.upline_chain, '[]'::jsonb)) elem
                        WHERE elem->>'mobile' = p_viewer_mobile
                    )
                    OR EXISTS (
                        SELECT 1 FROM jsonb_array_elements_text(COALESCE(n.gen_chain, '[]'::jsonb)) gm
                        WHERE gm = p_viewer_mobile
                    )
                )
            )
        )
    ), '[]'::jsonb)
    INTO v_res
    FROM public.team_network_nodes n
    LEFT JOIN public.team_network_nodes up ON up.member_mobile = n.upline_mobile
    LEFT JOIN public.profiles pr ON pr.mobile = n.upline_mobile
    WHERE n.member_mobile = ANY(p_mobiles);

    RETURN v_res;
END;
$$;

-- 9. Admin / Self RPC: Set or Add User Previous Total Income (My Account Cloud Baseline)
CREATE OR REPLACE FUNCTION public.fn_set_member_previous_income(
    p_member_mobile TEXT,
    p_actor_mobile TEXT,
    p_actor_role TEXT DEFAULT 'user',
    p_previous_income NUMERIC DEFAULT 0,
    p_mode TEXT DEFAULT 'set'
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
    v_clean_amt NUMERIC := GREATEST(0, COALESCE(p_previous_income, 0));
    v_new_total NUMERIC := 0;
BEGIN
    IF NULLIF(TRIM(COALESCE(p_member_mobile, '')), '') IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'message', 'मोबाइल नंबर आवश्यक है।');
    END IF;
    IF NOT v_is_master_admin AND COALESCE(p_actor_mobile, '') <> COALESCE(p_member_mobile, '') THEN
        RETURN jsonb_build_object('ok', false, 'status', 'unauthorized', 'message', 'केवल स्वयं यूज़र या Admin ही पिछली आय अपडेट कर सकते हैं।');
    END IF;

    IF LOWER(COALESCE(p_mode, 'set')) = 'add' THEN
        UPDATE public.team_network_nodes
        SET previous_total_income = GREATEST(0, COALESCE(previous_total_income, 0) + v_clean_amt), updated_at = NOW()
        WHERE member_mobile = p_member_mobile
        RETURNING previous_total_income INTO v_new_total;
    ELSE
        UPDATE public.team_network_nodes
        SET previous_total_income = v_clean_amt, updated_at = NOW()
        WHERE member_mobile = p_member_mobile
        RETURNING previous_total_income INTO v_new_total;
    END IF;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'status', 'not_found', 'message', 'यह सदस्य नेटवर्क में नहीं मिला।');
    END IF;

    RETURN jsonb_build_object('ok', true, 'member_mobile', p_member_mobile, 'previous_total_income', v_new_total);
END;
$$;

-- 10. Zero-Egress Admin Cycle Closing RPC (Matches Power vs Working + Silently Computes Net Payout + Rolls Power CF to Next Cycle)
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
        -- Silent 14% deduction applied cleanly on Cycle Net Payout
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

        IF NULLIF(TRIM(COALESCE(p_next_cycle_key, '')), '') IS NOT NULL AND v_rem_cf > 0 THEN
            INSERT INTO public.team_cycle_targets (cycle_key, member_mobile, power_carry_forward)
            VALUES (p_next_cycle_key, v_row.member_mobile, v_rem_cf)
            ON CONFLICT (cycle_key, member_mobile)
            DO UPDATE SET power_carry_forward = EXCLUDED.power_carry_forward, updated_at = NOW();
        END IF;

        v_closed_cnt := v_closed_cnt + 1;
        v_total_payout := v_total_payout + v_net_payout;
    END LOOP;

    RETURN jsonb_build_object(
        'ok', true,
        'cycle_key', p_cycle_key,
        'next_cycle_key', p_next_cycle_key,
        'closed_count', v_closed_cnt,
        'total_payout_distributed', v_total_payout
    );
END;
$$;
