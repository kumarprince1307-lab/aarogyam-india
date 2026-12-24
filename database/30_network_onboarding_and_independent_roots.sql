-- =========================================================================
-- MIGRATION 30: Independent (Other Team) vs Neutral vs Aarogyam Onboarding
-- Zero new tables. Complete data isolation so Other Team / Independent data
-- NEVER mixes with Aarogyam India main team targets, watch, lookup, or payouts.
-- Admin can 1-click connect/shift an Independent subtree into an Aarogyam leg later.
-- =========================================================================

ALTER TABLE public.team_network_nodes
    ADD COLUMN IF NOT EXISTS network_origin TEXT NOT NULL DEFAULT 'aarogyam';

ALTER TABLE public.team_network_nodes
    ADD COLUMN IF NOT EXISTS declared_upline_info TEXT NOT NULL DEFAULT '';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_team_network_nodes_origin'
    ) THEN
        ALTER TABLE public.team_network_nodes
            ADD CONSTRAINT chk_team_network_nodes_origin
            CHECK (network_origin IN ('aarogyam', 'other_independent', 'neutral_auto', 'pending_upline_match'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tnn_network_origin ON public.team_network_nodes(network_origin);

-- 1. Universal Lookup with STRICT Isolation (Other Independent nodes hidden from Aarogyam searches)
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
    v_viewer TEXT := TRIM(COALESCE(p_viewer_mobile, ''));
    v_is_admin BOOLEAN := (v_viewer IN ('7974422572', '7049294111'));
    v_viewer_origin TEXT := 'aarogyam';
    v_results JSONB;
BEGIN
    IF LENGTH(v_q) < 2 THEN
        RETURN '[]'::jsonb;
    END IF;

    IF v_viewer <> '' THEN
        SELECT COALESCE(network_origin, 'aarogyam') INTO v_viewer_origin
        FROM public.team_network_nodes
        WHERE member_mobile = v_viewer
        LIMIT 1;
        v_viewer_origin := COALESCE(v_viewer_origin, 'aarogyam');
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
            'network_origin', COALESCE(n.network_origin, 'aarogyam'),
            'declared_upline_info', COALESCE(n.declared_upline_info, ''),
            'is_registered_profile', (p.id IS NOT NULL),
            'is_in_network', (n.id IS NOT NULL),
            'upline_mobile', COALESCE(n.upline_mobile, ''),
            'upline_name', COALESCE(up.full_name, un.member_name, n.upline_mobile, ''),
            'upline_netsurf_id', COALESCE(n.upline_netsurf_id, ''),
            'gen1_sponsor_mobile', COALESCE(n.gen1_sponsor_mobile, ''),
            'team_side', COALESCE(n.team_side, ''),
            'team_category', COALESCE(n.team_category, ''),
            'is_in_viewer_downline', (
                n.id IS NOT NULL AND v_viewer <> '' AND (
                    n.upline_mobile = v_viewer OR
                    EXISTS (
                        SELECT 1 FROM jsonb_array_elements(COALESCE(n.upline_chain, '[]'::jsonb)) el
                        WHERE el->>'mobile' = v_viewer
                    )
                )
            )
        ) AS row_obj
        FROM public.profiles p
        FULL OUTER JOIN public.team_network_nodes n ON n.member_mobile = p.mobile
        LEFT JOIN public.profiles up ON up.mobile = n.upline_mobile
        LEFT JOIN public.team_network_nodes un ON un.member_mobile = n.upline_mobile
        WHERE
            (
                (LENGTH(v_digits) >= 6 AND COALESCE(n.member_mobile, p.mobile) LIKE '%' || v_digits || '%')
                OR UPPER(COALESCE(n.company_distributor_id, '')) = UPPER(v_q)
                OR UPPER(COALESCE(p.share_id, n.member_share_id, '')) = UPPER(v_q)
                OR COALESCE(n.member_name, p.full_name, '') ILIKE '%' || v_q || '%'
            )
            AND (
                v_is_admin
                OR n.id IS NULL
                OR n.member_mobile = v_viewer
                OR (
                    CASE WHEN v_viewer_origin = 'other_independent' THEN (
                        COALESCE(n.network_origin, 'aarogyam') = 'other_independent' AND (
                            n.upline_mobile = v_viewer OR
                            EXISTS (
                                SELECT 1 FROM jsonb_array_elements(COALESCE(n.upline_chain, '[]'::jsonb)) el
                                WHERE el->>'mobile' = v_viewer
                            )
                        )
                    )
                    ELSE COALESCE(n.network_origin, 'aarogyam') <> 'other_independent'
                    END
                )
            )
        LIMIT 10
    ) sub;

    RETURN v_results;
END;
$$;

-- 2. Upgrade fn_register_team_node cleanly: inherit 'other_independent' isolation strictly
DROP FUNCTION IF EXISTS public.fn_register_team_node(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, BOOLEAN);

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
    p_auto_spillover BOOLEAN DEFAULT TRUE,
    p_network_origin TEXT DEFAULT NULL,
    p_declared_upline_info TEXT DEFAULT ''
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
    v_final_origin TEXT := 'aarogyam';
    v_req_origin TEXT := NULLIF(TRIM(COALESCE(p_network_origin, '')), '');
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

    -- Determine isolated network_origin
    IF UPPER(COALESCE(v_actual_upline, '')) = 'ROOT' THEN
        IF p_member_mobile IN ('7974422572', '7049294111') THEN
            v_final_origin := 'aarogyam';
        ELSE
            v_final_origin := COALESCE(v_req_origin, 'other_independent');
        END IF;
    ELSE
        IF COALESCE(v_up_node.network_origin, 'aarogyam') = 'other_independent' THEN
            -- Strict isolation: every child placed under Other Independent stays Other Independent!
            v_final_origin := 'other_independent';
        ELSE
            IF v_req_origin = 'other_independent' THEN
                RETURN jsonb_build_object('ok', false, 'status', 'cross_team_blocked', 'message', 'अन्य टीम (Independent) डेटा को Aarogyam मुख्य टीम के नीचे सीधे मिक्स नहीं किया जा सकता।');
            END IF;
            v_final_origin := COALESCE(v_req_origin, 'aarogyam');
        END IF;
    END IF;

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
        team_side, team_category, is_cabinet, is_generation, node_status, placed_by_mobile,
        network_origin, declared_upline_info
    ) VALUES (
        p_member_mobile, p_member_name, p_member_profile_id, COALESCE(p_member_share_id, ''), v_clean_cid,
        v_actual_upline, COALESCE(v_upline_sid, ''), UPPER(TRIM(COALESCE(v_actual_upline_cid, ''))), v_new_upline_chain,
        v_g1, UPPER(TRIM(COALESCE(v_g1_cid, ''))), v_new_gen_chain,
        v_side, p_team_category, COALESCE(p_is_cabinet, false), COALESCE(p_is_generation, true),
        COALESCE(p_node_status, 'joined'), COALESCE(NULLIF(p_placed_by_mobile, ''), p_upline_mobile),
        v_final_origin, COALESCE(p_declared_upline_info, '')
    );

    RETURN jsonb_build_object(
        'ok', true,
        'status', 'created',
        'member_mobile', p_member_mobile,
        'company_distributor_id', v_clean_cid,
        'network_origin', v_final_origin,
        'placed_under_mobile', v_actual_upline,
        'placed_under_name', v_actual_upline_name,
        'placed_under_cid', v_actual_upline_cid,
        'spillover_applied', (v_actual_upline <> p_upline_mobile),
        'team_side', v_side,
        'gen1_sponsor_mobile', v_g1
    );
END;
$$;

-- 3. Self-Onboarding RPC for Users Without Any Network Node
CREATE OR REPLACE FUNCTION public.fn_self_onboard_network_node(
    p_member_mobile TEXT,
    p_member_name TEXT,
    p_company_id TEXT,
    p_mode TEXT, -- 'aarogyam_upline' | 'other_independent' | 'neutral_auto'
    p_upline_query TEXT DEFAULT '',
    p_member_profile_id UUID DEFAULT NULL,
    p_member_share_id TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_mob TEXT := TRIM(COALESCE(p_member_mobile, ''));
    v_mode TEXT := LOWER(TRIM(COALESCE(p_mode, 'neutral_auto')));
    v_q TEXT := TRIM(COALESCE(p_upline_query, ''));
    v_digits TEXT := RIGHT(REGEXP_REPLACE(v_q, '\D', '', 'g'), 10);
    v_clean_cid TEXT := UPPER(TRIM(COALESCE(p_company_id, '')));
    v_anchor_node RECORD;
    v_ref_code TEXT := '';
    v_ref_node RECORD;
    v_origin TEXT := 'aarogyam';
    v_up_mob TEXT := 'ROOT';
    v_up_cid TEXT := 'ROOT';
    v_g1_mob TEXT := 'ROOT';
    v_g1_cid TEXT := 'ROOT';
BEGIN
    IF v_mob = '' THEN
        RETURN jsonb_build_object('ok', false, 'message', 'मोबाइल नंबर आवश्यक है।');
    END IF;
    IF v_clean_cid = '' THEN
        v_clean_cid := 'NEW' || RIGHT(v_mob, 6);
    END IF;

    -- Mode 1: Independent Other Team (100% Isolated ROOT; NEVER touches Aarogyam Team)
    IF v_mode = 'other_independent' THEN
        RETURN public.fn_register_team_node(
            p_member_mobile => v_mob,
            p_member_name => p_member_name,
            p_upline_mobile => 'ROOT',
            p_company_id => v_clean_cid,
            p_team_side => 'team_1',
            p_team_category => 'normal',
            p_is_cabinet => false,
            p_is_generation => true,
            p_gen1_sponsor_mobile => 'ROOT',
            p_upline_netsurf_id => 'ROOT',
            p_gen1_sponsor_netsurf_id => 'ROOT',
            p_node_status => 'joined',
            p_placed_by_mobile => v_mob,
            p_member_profile_id => p_member_profile_id,
            p_member_share_id => p_member_share_id,
            p_auto_spillover => false,
            p_network_origin => 'other_independent',
            p_declared_upline_info => v_q
        );
    END IF;

    -- Resolve Aarogyam Referrer (never independent!)
    SELECT COALESCE(referred_by, '') INTO v_ref_code
    FROM public.profiles
    WHERE mobile = v_mob
    ORDER BY is_active DESC, created_at DESC
    LIMIT 1;

    IF COALESCE(v_ref_code, '') <> '' THEN
        SELECT * INTO v_ref_node
        FROM public.team_network_nodes n
        LEFT JOIN public.profiles p ON p.mobile = n.member_mobile
        WHERE COALESCE(n.network_origin, 'aarogyam') <> 'other_independent'
          AND (
            UPPER(COALESCE(n.member_share_id, '')) = UPPER(v_ref_code)
            OR UPPER(COALESCE(p.referral_code, '')) = UPPER(v_ref_code)
            OR UPPER(COALESCE(n.company_distributor_id, '')) = UPPER(v_ref_code)
          )
        LIMIT 1;
    END IF;

    IF v_mode = 'aarogyam_upline' AND v_q <> '' THEN
        SELECT * INTO v_anchor_node
        FROM public.team_network_nodes n
        WHERE COALESCE(n.network_origin, 'aarogyam') <> 'other_independent'
          AND (
            (LENGTH(v_digits) >= 6 AND n.member_mobile LIKE '%' || v_digits || '%')
            OR UPPER(n.company_distributor_id) = UPPER(v_q)
            OR UPPER(n.member_share_id) = UPPER(v_q)
            OR n.member_name ILIKE '%' || v_q || '%'
          )
        ORDER BY (CASE WHEN UPPER(n.company_distributor_id) = UPPER(v_q) OR n.member_mobile = v_digits THEN 0 ELSE 1 END), n.created_at ASC
        LIMIT 1;
    END IF;

    IF v_anchor_node.id IS NOT NULL THEN
        v_origin := 'aarogyam';
        v_up_mob := v_anchor_node.member_mobile;
        v_up_cid := v_anchor_node.company_distributor_id;
        v_g1_mob := v_anchor_node.member_mobile;
        v_g1_cid := v_anchor_node.company_distributor_id;
    ELSIF v_ref_node.id IS NOT NULL THEN
        v_origin := CASE WHEN v_mode = 'aarogyam_upline' THEN 'pending_upline_match' ELSE 'neutral_auto' END;
        v_up_mob := v_ref_node.member_mobile;
        v_up_cid := v_ref_node.company_distributor_id;
        v_g1_mob := v_ref_node.member_mobile;
        v_g1_cid := v_ref_node.company_distributor_id;
    ELSE
        -- Fallback: Main Root Working Leg extreme bottom
        SELECT * INTO v_ref_node
        FROM public.team_network_nodes
        WHERE member_mobile = '7974422572'
        LIMIT 1;
        IF v_ref_node.id IS NULL THEN
            SELECT * INTO v_ref_node
            FROM public.team_network_nodes
            WHERE UPPER(upline_mobile) = 'ROOT' AND COALESCE(network_origin, 'aarogyam') <> 'other_independent'
            ORDER BY created_at ASC
            LIMIT 1;
        END IF;
        v_origin := CASE WHEN v_mode = 'aarogyam_upline' THEN 'pending_upline_match' ELSE 'neutral_auto' END;
        v_up_mob := COALESCE(v_ref_node.member_mobile, '7974422572');
        v_up_cid := COALESCE(v_ref_node.company_distributor_id, 'ANVEA00007');
        v_g1_mob := v_up_mob;
        v_g1_cid := v_up_cid;
    END IF;

    RETURN public.fn_register_team_node(
        p_member_mobile => v_mob,
        p_member_name => p_member_name,
        p_upline_mobile => v_up_mob,
        p_company_id => v_clean_cid,
        p_team_side => 'team_2', -- Strict Working Leg Extreme Bottom Placement
        p_team_category => 'normal',
        p_is_cabinet => false,
        p_is_generation => true,
        p_gen1_sponsor_mobile => v_g1_mob,
        p_upline_netsurf_id => v_up_cid,
        p_gen1_sponsor_netsurf_id => v_g1_cid,
        p_node_status => 'joined',
        p_placed_by_mobile => v_mob,
        p_member_profile_id => p_member_profile_id,
        p_member_share_id => p_member_share_id,
        p_auto_spillover => true,
        p_network_origin => v_origin,
        p_declared_upline_info => v_q
    );
END;
$$;

-- 4. Admin Subtree Origin Sync (When Admin shifts an Independent Root or Neutral node into Aarogyam leg)
CREATE OR REPLACE FUNCTION public.fn_admin_sync_subtree_origin(
    p_root_mobile TEXT,
    p_new_origin TEXT DEFAULT 'aarogyam',
    p_admin_mobile TEXT DEFAULT '7974422572'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_root TEXT := TRIM(COALESCE(p_root_mobile, ''));
    v_orig TEXT := CASE
        WHEN p_new_origin IN ('aarogyam', 'other_independent', 'neutral_auto', 'pending_upline_match') THEN p_new_origin
        ELSE 'aarogyam'
    END;
    v_cnt INT := 0;
BEGIN
    IF COALESCE(p_admin_mobile, '') NOT IN ('7974422572', '7049294111') THEN
        RETURN jsonb_build_object('ok', false, 'message', 'केवल Master Admin अनुमत हैं।');
    END IF;
    UPDATE public.team_network_nodes
    SET network_origin = v_orig, updated_at = NOW()
    WHERE member_mobile = v_root
       OR upline_chain @> jsonb_build_array(jsonb_build_object('mobile', v_root));
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    RETURN jsonb_build_object('ok', true, 'updated_nodes', v_cnt, 'network_origin', v_orig);
END;
$$;
