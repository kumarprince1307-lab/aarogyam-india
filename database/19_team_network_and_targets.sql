
-- 1. UNIVERSAL TEAM NETWORK NODES
-- Separate from Aarogyam website referral (profiles.referred_by) so binary
-- placement (Team 1 / Team 2) and Generation 1 sponsor work cleanly.
-- 1 member_mobile = 1 permanent node (prevents double-counting across lists).
CREATE TABLE IF NOT EXISTS public.team_network_nodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_mobile TEXT NOT NULL UNIQUE,
    member_name TEXT NOT NULL DEFAULT '',
    member_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    member_share_id TEXT DEFAULT '',
    company_distributor_id TEXT NOT NULL DEFAULT '',

    -- Binary Placement Tree (Team 1 = Power Team, Team 2 = Working Team)
    upline_mobile TEXT NOT NULL,
    upline_share_id TEXT DEFAULT '',
    upline_netsurf_id TEXT DEFAULT '',
    team_side TEXT NOT NULL DEFAULT 'team_1' CHECK (team_side IN ('team_1', 'team_2')),
    -- Ordered bottom-up: [{"mobile":"parent","side":"team_1"}, {"mobile":"grandparent","side":"team_2"}, ...]
    upline_chain JSONB NOT NULL DEFAULT '[]'::jsonb,

    -- Generation Tree (Direct G1 Sponsor + G2, G3... ancestors)
    gen1_sponsor_mobile TEXT NOT NULL,
    gen1_sponsor_netsurf_id TEXT DEFAULT '',
    -- Ordered bottom-up: ["g1_mobile", "g2_mobile", ...]
    gen_chain JSONB NOT NULL DEFAULT '[]'::jsonb,

    -- Team Category & Status (Unlimited members allowed)
    team_category TEXT NOT NULL DEFAULT 'normal' CHECK (team_category IN ('cabinet', 'normal', 'generation')),
    is_cabinet BOOLEAN NOT NULL DEFAULT FALSE,
    is_generation BOOLEAN NOT NULL DEFAULT TRUE,
    node_status TEXT NOT NULL DEFAULT 'joined' CHECK (node_status IN ('prospect', 'joined', 'active', 'core')),

    placed_by_mobile TEXT DEFAULT '',
    is_parent_locked BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tnn_upline_mobile ON public.team_network_nodes(upline_mobile);
CREATE INDEX IF NOT EXISTS idx_tnn_gen1_sponsor ON public.team_network_nodes(gen1_sponsor_mobile);
CREATE INDEX IF NOT EXISTS idx_tnn_share_id ON public.team_network_nodes(member_share_id);
CREATE INDEX IF NOT EXISTS idx_tnn_company_id ON public.team_network_nodes(company_distributor_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tnn_company_id_nonempty
    ON public.team_network_nodes(UPPER(company_distributor_id))
    WHERE NULLIF(TRIM(company_distributor_id), '') IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tnn_upline_chain_gin ON public.team_network_nodes USING GIN (upline_chain);
CREATE INDEX IF NOT EXISTS idx_tnn_gen_chain_gin ON public.team_network_nodes USING GIN (gen_chain);

-- 2. CYCLE TARGETS, TWO-WAY ROLLUP, WEEKLY RETAIL & FREEZE LOCK
CREATE TABLE IF NOT EXISTS public.team_cycle_targets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cycle_key TEXT NOT NULL,
    member_mobile TEXT NOT NULL,

    -- Personal / Consumer / Upline-Assigned Targets
    self_target NUMERIC NOT NULL DEFAULT 0,
    consumer_target NUMERIC NOT NULL DEFAULT 0,
    assigned_by_upline_target NUMERIC NOT NULL DEFAULT 0,
    assigned_by_mobile TEXT DEFAULT '',

    -- Server-Computed Binary Rollups (Team 1 Power vs Team 2 Working)
    downline_target_sum NUMERIC NOT NULL DEFAULT 0,
    effective_total_target NUMERIC NOT NULL DEFAULT 0,
    team1_target NUMERIC NOT NULL DEFAULT 0,
    team2_target NUMERIC NOT NULL DEFAULT 0,

    -- Server-Computed Generation Rollups (Dual Credit: G1 + Team Turnover)
    gen1_business_target NUMERIC NOT NULL DEFAULT 0,
    gen_team_target NUMERIC NOT NULL DEFAULT 0,

    -- Achievements & Weekly Sat-Fri Retail (5%, 10%, 12%, 15%)
    self_achieved NUMERIC NOT NULL DEFAULT 0,
    consumer_achieved NUMERIC NOT NULL DEFAULT 0,
    weekly_retail_json JSONB NOT NULL DEFAULT '{"weeksCount":1,"weeks":[0,0,0,0]}'::jsonb,
    team_achieved_sum NUMERIC NOT NULL DEFAULT 0,
    team1_achieved NUMERIC NOT NULL DEFAULT 0,
    team2_achieved NUMERIC NOT NULL DEFAULT 0,
    gen1_business_achieved NUMERIC NOT NULL DEFAULT 0,
    gen_team_achieved NUMERIC NOT NULL DEFAULT 0,

    -- Dates & Freeze Lock (Once frozen, cannot be reduced; only Admin can Unfreeze)
    target_start_date DATE,
    target_end_date DATE,
    target_status TEXT NOT NULL DEFAULT 'draft' CHECK (target_status IN ('draft', 'assigned_by_upline', 'confirmed_frozen')),
    is_frozen BOOLEAN NOT NULL DEFAULT FALSE,
    confirmed_by_mobile TEXT DEFAULT '',
    confirmed_at TIMESTAMPTZ,
    unfrozen_by_admin_at TIMESTAMPTZ,
    unfreeze_reason TEXT DEFAULT '',
    audit_log_json JSONB NOT NULL DEFAULT '[]'::jsonb,

    updated_by_mobile TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_team_cycle_member UNIQUE (cycle_key, member_mobile)
);

CREATE INDEX IF NOT EXISTS idx_tct_cycle_member ON public.team_cycle_targets(cycle_key, member_mobile);
CREATE INDEX IF NOT EXISTS idx_tct_frozen ON public.team_cycle_targets(cycle_key, is_frozen);

-- Row Level Security (Compatible with existing anon/authenticated client + SECURITY DEFINER RPCs)
ALTER TABLE public.team_network_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_cycle_targets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tnn_all_access" ON public.team_network_nodes;
CREATE POLICY "tnn_all_access" ON public.team_network_nodes
    FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "tct_all_access" ON public.team_cycle_targets;
CREATE POLICY "tct_all_access" ON public.team_cycle_targets
    FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 3. HELPER: Recalculate BOTH Binary Placement (upline_chain) AND Generation (gen_chain)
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

-- 4. RPC 1: Universal Member Search (by Mobile, Netsurf ID, Share ID, or Name)
CREATE OR REPLACE FUNCTION public.fn_lookup_member_universal(
    p_query TEXT,
    p_viewer_mobile TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_q TEXT := TRIM(COALESCE(p_query, ''));
    v_digits TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_query, ''), '\D', '', 'g'), 10);
    v_results JSONB;
BEGIN
    IF LENGTH(v_q) < 2 THEN
        RETURN '[]'::jsonb;
    END IF;

    SELECT COALESCE(jsonb_agg(row_obj), '[]'::jsonb)
    INTO v_results
    FROM (
        SELECT jsonb_build_object(
            'mobile', COALESCE(n.member_mobile, p.mobile),
            'name', COALESCE(NULLIF(n.member_name, ''), p.full_name, ''),
            'share_id', COALESCE(NULLIF(n.member_share_id, ''), p.share_id, ''),
            'profile_id', p.id,
            'company_distributor_id', COALESCE(n.company_distributor_id, ''),
            'is_registered_profile', (p.id IS NOT NULL),
            'is_in_network', (n.id IS NOT NULL),
            'upline_mobile', COALESCE(n.upline_mobile, ''),
            'upline_name', COALESCE(up.full_name, un.member_name, n.upline_mobile, ''),
            'upline_netsurf_id', COALESCE(n.upline_netsurf_id, ''),
            'gen1_sponsor_mobile', COALESCE(n.gen1_sponsor_mobile, ''),
            'team_side', COALESCE(n.team_side, ''),
            'team_category', COALESCE(n.team_category, ''),
            'is_in_viewer_downline', (
                n.id IS NOT NULL AND p_viewer_mobile <> '' AND (
                    n.upline_mobile = p_viewer_mobile OR
                    EXISTS (
                        SELECT 1 FROM jsonb_array_elements(COALESCE(n.upline_chain, '[]'::jsonb)) el
                        WHERE el->>'mobile' = p_viewer_mobile
                    )
                )
            )
        ) AS row_obj
        FROM public.profiles p
        FULL OUTER JOIN public.team_network_nodes n ON n.member_mobile = p.mobile
        LEFT JOIN public.profiles up ON up.mobile = n.upline_mobile
        LEFT JOIN public.team_network_nodes un ON un.member_mobile = n.upline_mobile
        WHERE
            (LENGTH(v_digits) >= 6 AND COALESCE(n.member_mobile, p.mobile) LIKE '%' || v_digits || '%')
            OR UPPER(COALESCE(n.company_distributor_id, '')) = UPPER(v_q)
            OR UPPER(COALESCE(p.share_id, n.member_share_id, '')) = UPPER(v_q)
            OR COALESCE(n.member_name, p.full_name, '') ILIKE '%' || v_q || '%'
        LIMIT 10
    ) sub;

    RETURN v_results;
END;
$$;

-- 5. RPC 2: Register Team Node (Mandatory Netsurf ID + 1-Sponsor Lock + Dual Chains)
CREATE OR REPLACE FUNCTION public.fn_register_team_node(
    p_member_mobile TEXT,
    p_member_name TEXT,
    p_upline_mobile TEXT,
    p_company_id TEXT,
    p_upline_netsurf_id TEXT DEFAULT '',
    p_gen1_sponsor_mobile TEXT DEFAULT NULL,
    p_gen1_sponsor_netsurf_id TEXT DEFAULT '',
    p_team_side TEXT DEFAULT 'team_1',
    p_team_category TEXT DEFAULT 'normal',
    p_is_cabinet BOOLEAN DEFAULT FALSE,
    p_is_generation BOOLEAN DEFAULT TRUE,
    p_node_status TEXT DEFAULT 'joined',
    p_placed_by_mobile TEXT DEFAULT '',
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

    -- Check existing network membership by mobile
    SELECT * INTO v_existing FROM public.team_network_nodes WHERE member_mobile = p_member_mobile LIMIT 1;
    IF FOUND THEN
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

    -- Check duplicate Netsurf / Company ID
    SELECT * INTO v_dup_cid
    FROM public.team_network_nodes
    WHERE UPPER(company_distributor_id) = v_clean_cid
    LIMIT 1;
    IF FOUND THEN
        RETURN jsonb_build_object(
            'ok', false,
            'status', 'duplicate_netsurf_id',
            'member_mobile', v_dup_cid.member_mobile,
            'member_name', v_dup_cid.member_name,
            'message', 'यह Netsurf ID (' || v_clean_cid || ') पहले से ' || COALESCE(v_dup_cid.member_name, v_dup_cid.member_mobile) || ' के नाम पर दर्ज है।'
        );
    END IF;

    -- Build Binary Placement upline_chain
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

    -- Build Generation gen_chain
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

-- 6. RPC 3: Save / Confirm Target + Freeze Lock (Can Increase, Cannot Reduce; Admin Unfreezes)
CREATE OR REPLACE FUNCTION public.fn_upsert_cycle_target_and_rollup(
    p_cycle_key TEXT,
    p_member_mobile TEXT,
    p_actor_mobile TEXT,
    p_actor_role TEXT DEFAULT 'user', -- 'user' | 'upline' | 'admin'
    p_self_target NUMERIC DEFAULT NULL,
    p_consumer_target NUMERIC DEFAULT NULL,
    p_assigned_by_upline_target NUMERIC DEFAULT NULL,
    p_self_achieved NUMERIC DEFAULT NULL,
    p_consumer_achieved NUMERIC DEFAULT NULL,
    p_weekly_retail_json JSONB DEFAULT NULL,
    p_confirm_freeze BOOLEAN DEFAULT FALSE,
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_cur RECORD;
    v_new_audit JSONB;
    v_is_reducing BOOLEAN := FALSE;
BEGIN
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

    -- Enforce Freeze Lock: once frozen, user/upline CANNOT reduce or edit downward; only Admin can Unfreeze
    IF v_cur.is_frozen AND v_is_reducing AND p_actor_role <> 'admin' THEN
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

-- 7. RPC 4: Admin-Only Unfreeze Target
CREATE OR REPLACE FUNCTION public.fn_admin_unfreeze_target(
    p_cycle_key TEXT,
    p_member_mobile TEXT,
    p_admin_mobile TEXT,
    p_reason TEXT DEFAULT 'Admin unlocked from Profile/Coaching panel'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE public.team_cycle_targets
    SET
        is_frozen = FALSE,
        target_status = 'draft',
        unfrozen_by_admin_at = NOW(),
        unfreeze_reason = COALESCE(p_reason, ''),
        audit_log_json = COALESCE(audit_log_json, '[]'::jsonb) || jsonb_build_array(
            jsonb_build_object('action', 'admin_unfreeze', 'by', p_admin_mobile, 'reason', p_reason, 'at', NOW())
        ),
        updated_at = NOW()
    WHERE cycle_key = p_cycle_key AND member_mobile = p_member_mobile;

    RETURN jsonb_build_object('ok', true, 'status', 'unfrozen');
END;
$$;

-- 8. RPC 5: Admin-Only Reassign Node Placement / Sponsor / Netsurf ID
CREATE OR REPLACE FUNCTION public.fn_admin_reassign_node(
    p_member_mobile TEXT,
    p_new_upline_mobile TEXT,
    p_new_team_side TEXT,
    p_new_gen1_sponsor_mobile TEXT,
    p_new_company_id TEXT DEFAULT NULL,
    p_cycle_key TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_old RECORD;
    v_up_node RECORD;
    v_g1_node RECORD;
    v_new_upline_chain JSONB;
    v_new_gen_chain JSONB;
BEGIN
    SELECT * INTO v_old FROM public.team_network_nodes WHERE member_mobile = p_member_mobile LIMIT 1;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'message', 'नेटवर्क नोड नहीं मिला।');
    END IF;

    SELECT * INTO v_up_node FROM public.team_network_nodes WHERE member_mobile = p_new_upline_mobile LIMIT 1;
    IF FOUND AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(v_up_node.upline_chain, '[]'::jsonb)) el
        WHERE el->>'mobile' = p_member_mobile
    ) THEN
        RETURN jsonb_build_object('ok', false, 'message', 'सर्कुलर अपलाइन अनुमत नहीं है।');
    END IF;

    v_new_upline_chain := jsonb_build_array(jsonb_build_object('mobile', p_new_upline_mobile, 'side', p_new_team_side));
    IF FOUND AND jsonb_array_length(COALESCE(v_up_node.upline_chain, '[]'::jsonb)) > 0 THEN
        v_new_upline_chain := v_new_upline_chain || v_up_node.upline_chain;
    END IF;

    SELECT * INTO v_g1_node FROM public.team_network_nodes WHERE member_mobile = p_new_gen1_sponsor_mobile LIMIT 1;
    v_new_gen_chain := jsonb_build_array(p_new_gen1_sponsor_mobile);
    IF FOUND AND jsonb_array_length(COALESCE(v_g1_node.gen_chain, '[]'::jsonb)) > 0 THEN
        v_new_gen_chain := v_new_gen_chain || v_g1_node.gen_chain;
    END IF;

    UPDATE public.team_network_nodes
    SET
        upline_mobile = p_new_upline_mobile,
        team_side = p_new_team_side,
        upline_chain = v_new_upline_chain,
        gen1_sponsor_mobile = p_new_gen1_sponsor_mobile,
        gen_chain = v_new_gen_chain,
        company_distributor_id = COALESCE(NULLIF(UPPER(TRIM(p_new_company_id)), ''), company_distributor_id),
        updated_at = NOW()
    WHERE member_mobile = p_member_mobile;

    IF NULLIF(p_cycle_key, '') IS NOT NULL THEN
        PERFORM public.fn_recalc_member_and_ancestors(p_cycle_key, v_old.upline_mobile);
        PERFORM public.fn_recalc_member_and_ancestors(p_cycle_key, p_member_mobile);
    END IF;

    RETURN jsonb_build_object('ok', true, 'status', 'reassigned');
END;
$$;

-- 9. RPC 6: Zero-Egress Radar Snapshot (Self Summary + Direct Level-1 + G1 List)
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

    -- Direct Generation 1 (G1) Members (even if placed deeper in Binary spillover)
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
        ORDER BY (COALESCE(t.self_target, 0) + COALESCE(t.consumer_target, 0)) DESC
    ), '[]'::jsonb)
    INTO v_g1_list
    FROM public.team_network_nodes n
    LEFT JOIN public.team_cycle_targets t
        ON t.member_mobile = n.member_mobile AND t.cycle_key = p_cycle_key
    WHERE n.gen1_sponsor_mobile = p_member_mobile;

    RETURN jsonb_build_object(
        'self_node', COALESCE(v_self_node, '{}'::jsonb),
        'self_target', COALESCE(v_self_target, '{}'::jsonb),
        'direct_children', v_children,
        'g1_members', v_g1_list
    );
END;
$$;

-- 10. RPC 7: Lazy Downline Drilldown (Loads Level 2, 3, 4... ONLY when clicked)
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
