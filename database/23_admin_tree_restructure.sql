-- ============================================================================
-- Migration 23: Admin Universal Tree Restructure System (Manas XXXIX Upgrade)
--   1. fn_admin_rebuild_all_chains  -> Cascading BFS rebuild of upline_chain,
--      gen_chain, upline_netsurf_id, gen1_sponsor_netsurf_id + bottom-up rollup
--   2. fn_admin_reassign_node       -> Upgraded Reassign with Subtree Cascade,
--      Binary 2-Slot Collision Guard & Optional Atomic Swap
--   3. fn_admin_insert_between_node -> Insert Middle ID between Parent & Child
--      ("बीच में कोई ID फँसाना") preserving child's entire subtree
--   4. fn_admin_remove_tree_node    -> Safe Leaf Delete or Single-Child Collapse
-- Aarogyam India | Safe to run multiple times (Idempotent)
-- ============================================================================

-- 1. CASCADING CHAIN REBUILDER + ROLLUP SYNC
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
        -- A) Rebuild upline_chain upward to ROOT (cycle-safe, max 50 hops)
        v_u_chain := '[]'::jsonb;
        v_cur := v_node.upline_mobile;
        v_cur_side := v_node.team_side;
        v_visited := ARRAY[v_node.member_mobile];
        v_hops := 0;
        v_up_cid := 'ROOT';

        WHILE NULLIF(TRIM(COALESCE(v_cur, '')), '') IS NOT NULL AND v_hops < 50 LOOP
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

        -- B) Rebuild gen_chain upward to ROOT (cycle-safe, max 50 hops)
        v_g_chain := '[]'::jsonb;
        v_cur := v_node.gen1_sponsor_mobile;
        v_visited := ARRAY[v_node.member_mobile];
        v_hops := 0;
        v_g1_cid := 'ROOT';

        WHILE NULLIF(TRIM(COALESCE(v_cur, '')), '') IS NOT NULL AND v_hops < 50 LOOP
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

    -- C) Recalculate all cycles bottom-up from leaf nodes
    FOR v_ck IN
        SELECT DISTINCT ck FROM (
            SELECT cycle_key AS ck FROM public.team_cycle_targets
            UNION
            SELECT NULLIF(TRIM(COALESCE(p_cycle_key, '')), '') AS ck
        ) s
        WHERE ck IS NOT NULL
    LOOP
        FOR v_leaf IN
            SELECT n.member_mobile
            FROM public.team_network_nodes n
            WHERE NOT EXISTS (
                SELECT 1 FROM public.team_network_nodes c
                WHERE c.upline_mobile = n.member_mobile
                   OR c.gen1_sponsor_mobile = n.member_mobile
            )
            OR UPPER(n.upline_mobile) = 'ROOT'
        LOOP
            PERFORM public.fn_recalc_member_and_ancestors(v_ck, v_leaf.member_mobile);
        END LOOP;
    END LOOP;

    RETURN jsonb_build_object('ok', true, 'rebuilt_nodes', v_updated_count);
END;
$$;

-- 2. UPGRADED REASSIGN: Subtree Cascade + Binary Slot Check + Optional Swap
DROP FUNCTION IF EXISTS public.fn_admin_reassign_node(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.fn_admin_reassign_node(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN);

CREATE OR REPLACE FUNCTION public.fn_admin_reassign_node(
    p_member_mobile TEXT,
    p_new_upline_mobile TEXT,
    p_new_team_side TEXT,
    p_new_gen1_sponsor_mobile TEXT,
    p_new_company_id TEXT DEFAULT NULL,
    p_cycle_key TEXT DEFAULT '',
    p_allow_swap BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_old RECORD;
    v_up_node RECORD;
    v_g1_node RECORD;
    v_occupant RECORD;
    v_side TEXT := CASE WHEN p_new_team_side = 'team_2' THEN 'team_2' ELSE 'team_1' END;
    v_mem TEXT := TRIM(COALESCE(p_member_mobile, ''));
    v_up TEXT := TRIM(COALESCE(p_new_upline_mobile, ''));
    v_g1 TEXT := TRIM(COALESCE(p_new_gen1_sponsor_mobile, ''));
    v_cid TEXT := UPPER(TRIM(COALESCE(p_new_company_id, '')));
    v_swapped BOOLEAN := FALSE;
BEGIN
    IF v_mem = '' OR v_up = '' OR v_g1 = '' THEN
        RETURN jsonb_build_object('ok', false, 'message', 'मोबाइल, नया Upline और G1 Sponsor आवश्यक हैं।');
    END IF;
    IF v_mem = v_up OR v_mem = v_g1 THEN
        RETURN jsonb_build_object('ok', false, 'message', 'सदस्य स्वयं अपना Upline या G1 Sponsor नहीं हो सकता।');
    END IF;

    SELECT * INTO v_old FROM public.team_network_nodes WHERE member_mobile = v_mem LIMIT 1;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'message', 'नेटवर्क नोड नहीं मिला।');
    END IF;

    IF UPPER(v_up) <> 'ROOT' THEN
        SELECT * INTO v_up_node FROM public.team_network_nodes WHERE member_mobile = v_up LIMIT 1;
        IF NOT FOUND THEN
            RETURN jsonb_build_object('ok', false, 'message', 'नया Upline नेटवर्क में नहीं मिला।');
        END IF;
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(v_up_node.upline_chain, '[]'::jsonb)) el
            WHERE el->>'mobile' = v_mem
        ) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'सर्कुलर Upline अनुमत नहीं है (नया Upline इस सदस्य के नीचे है)।');
        END IF;
    END IF;

    IF UPPER(v_g1) <> 'ROOT' THEN
        SELECT * INTO v_g1_node FROM public.team_network_nodes WHERE member_mobile = v_g1 LIMIT 1;
        IF NOT FOUND THEN
            RETURN jsonb_build_object('ok', false, 'message', 'नया G1 Sponsor नेटवर्क में नहीं मिला।');
        END IF;
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(v_g1_node.gen_chain, '[]'::jsonb)) el
            WHERE (el #>> '{}') = v_mem
        ) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'सर्कुलर G1 Sponsor अनुमत नहीं है।');
        END IF;
    END IF;

    -- Binary 2-slot collision check on target (v_up, v_side)
    SELECT * INTO v_occupant
    FROM public.team_network_nodes
    WHERE upline_mobile = v_up
      AND team_side = v_side
      AND member_mobile <> v_mem
    LIMIT 1;

    IF FOUND THEN
        IF NOT COALESCE(p_allow_swap, FALSE) THEN
            RETURN jsonb_build_object(
                'ok', false,
                'code', 'SLOT_OCCUPIED',
                'conflict_mobile', v_occupant.member_mobile,
                'conflict_name', v_occupant.member_name,
                'message', 'Upline ' || v_up || ' के ' || v_side || ' में पहले से ' || v_occupant.member_name || ' (' || v_occupant.member_mobile || ') जुड़ा है! खाली लेग चुनें या Swap विकल्प चुनें।'
            );
        END IF;

        -- Guard swap against ancestor/descendant inversion
        IF UPPER(v_old.upline_mobile) <> 'ROOT' AND (
            v_occupant.member_mobile = v_old.upline_mobile
            OR EXISTS (
                SELECT 1 FROM public.team_network_nodes par
                CROSS JOIN jsonb_array_elements(COALESCE(par.upline_chain, '[]'::jsonb)) el
                WHERE par.member_mobile = v_old.upline_mobile
                  AND el->>'mobile' = v_occupant.member_mobile
            )
        ) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'ऊपर-नीचे (Ancestor) नोड्स के बीच Swap अनुमत नहीं है।');
        END IF;

        UPDATE public.team_network_nodes
        SET upline_mobile = v_old.upline_mobile, team_side = v_old.team_side, updated_at = NOW()
        WHERE member_mobile = v_occupant.member_mobile;
        v_swapped := TRUE;
    END IF;

    IF v_cid <> '' AND EXISTS (
        SELECT 1 FROM public.team_network_nodes
        WHERE UPPER(company_distributor_id) = v_cid AND member_mobile <> v_mem
    ) THEN
        RETURN jsonb_build_object('ok', false, 'message', 'यह Netsurf ID किसी अन्य सदस्य के पास पहले से पंजीकृत है।');
    END IF;

    UPDATE public.team_network_nodes
    SET
        upline_mobile = v_up,
        team_side = v_side,
        gen1_sponsor_mobile = v_g1,
        company_distributor_id = COALESCE(NULLIF(v_cid, ''), company_distributor_id),
        updated_at = NOW()
    WHERE member_mobile = v_mem;

    PERFORM public.fn_admin_rebuild_all_chains(p_cycle_key);

    RETURN jsonb_build_object(
        'ok', true,
        'status', CASE WHEN v_swapped THEN 'swapped' ELSE 'reassigned' END,
        'swapped_with', CASE WHEN v_swapped THEN v_occupant.member_mobile ELSE NULL END
    );
END;
$$;

-- 3. INSERT NODE IN BETWEEN ("बीच में कोई ID फँसाना / Splice Node")
-- Transforms: Parent --(P_side)--> ExistingChild
-- Into:       Parent --(P_side)--> MiddleNode --(child_under_middle_side)--> ExistingChild
-- Preserves ExistingChild's entire downline subtree and rebuilds all chains!
DROP FUNCTION IF EXISTS public.fn_admin_insert_between_node(TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, BOOLEAN, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.fn_admin_insert_between_node(
    p_parent_mobile TEXT,
    p_existing_child_mobile TEXT,
    p_middle_mobile TEXT,
    p_middle_name TEXT DEFAULT '',
    p_middle_company_id TEXT DEFAULT '',
    p_middle_profile_id UUID DEFAULT NULL,
    p_middle_share_id TEXT DEFAULT '',
    p_child_under_middle_side TEXT DEFAULT 'team_1',
    p_update_child_g1_to_middle BOOLEAN DEFAULT FALSE,
    p_actor_mobile TEXT DEFAULT '7974422572',
    p_cycle_key TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_parent TEXT := TRIM(COALESCE(p_parent_mobile, ''));
    v_child_mob TEXT := TRIM(COALESCE(p_existing_child_mobile, ''));
    v_mid_mob TEXT := TRIM(COALESCE(p_middle_mobile, ''));
    v_mid_name TEXT := TRIM(COALESCE(p_middle_name, ''));
    v_mid_cid TEXT := UPPER(TRIM(COALESCE(p_middle_company_id, '')));
    v_child_side TEXT := CASE WHEN p_child_under_middle_side = 'team_2' THEN 'team_2' ELSE 'team_1' END;
    v_parent_rec RECORD;
    v_child_rec RECORD;
    v_mid_rec RECORD;
    v_slot_conflict RECORD;
    v_parent_side TEXT;
    v_parent_origin TEXT := 'aarogyam';
    v_g1_for_mid TEXT;
    v_g1_cid_for_mid TEXT;
    v_mid_exists BOOLEAN := FALSE;
BEGIN
    IF v_parent = '' OR v_child_mob = '' OR v_mid_mob = '' THEN
        RETURN jsonb_build_object('ok', false, 'message', 'Parent, Existing Child और Middle ID का मोबाइल आवश्यक है।');
    END IF;
    IF v_mid_mob = v_parent OR v_mid_mob = v_child_mob OR v_parent = v_child_mob THEN
        RETURN jsonb_build_object('ok', false, 'message', 'Parent, Middle और Child तीनों अलग-अलग सदस्य होने चाहिए।');
    END IF;
    IF UPPER(v_parent) = 'ROOT' THEN
        RETURN jsonb_build_object('ok', false, 'message', 'ROOT के ठीक नीचे बीच में जोड़ना अनुमत नहीं है।');
    END IF;

    SELECT * INTO v_parent_rec FROM public.team_network_nodes WHERE member_mobile = v_parent LIMIT 1;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'message', 'Parent सदस्य नेटवर्क में नहीं मिला।');
    END IF;
    v_parent_origin := COALESCE(NULLIF(v_parent_rec.network_origin, ''), 'aarogyam');

    SELECT * INTO v_child_rec
    FROM public.team_network_nodes
    WHERE member_mobile = v_child_mob AND upline_mobile = v_parent
    LIMIT 1;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'message', 'चयनित Child सदस्य वर्तमान में इस Parent के ठीक नीचे नहीं जुड़ा है।');
    END IF;

    v_parent_side := v_child_rec.team_side;

    -- Check if Middle ID already exists in team_network_nodes
    SELECT * INTO v_mid_rec FROM public.team_network_nodes WHERE member_mobile = v_mid_mob LIMIT 1;
    IF FOUND THEN
        v_mid_exists := TRUE;

        -- Cannot be an ancestor of Parent (would break tree into loop)
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(v_parent_rec.upline_chain, '[]'::jsonb)) el
            WHERE el->>'mobile' = v_mid_mob
        ) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'Middle ID वर्तमान Parent से ऊपर (Upline) में है — सर्कुलर ट्री अनुमत नहीं है।');
        END IF;

        -- Cannot already sit inside Child's own subtree
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(v_mid_rec.upline_chain, '[]'::jsonb)) el
            WHERE el->>'mobile' = v_child_mob
        ) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'Middle ID अभी इस Child के नीचे जुड़ी है — पहले उसे अलग हटाएँ या री-असाइन करें।');
        END IF;

        -- Target leg under Middle ID must be free (or already this child)
        SELECT * INTO v_slot_conflict
        FROM public.team_network_nodes
        WHERE upline_mobile = v_mid_mob
          AND team_side = v_child_side
          AND member_mobile <> v_child_mob
        LIMIT 1;
        IF FOUND THEN
            RETURN jsonb_build_object(
                'ok', false,
                'message', 'Middle ID के ' || v_child_side || ' में पहले से ' || v_slot_conflict.member_name || ' जुड़ा है — दूसरी लेग चुनें।'
            );
        END IF;

        -- Move existing Middle Node into Parent's slot
        UPDATE public.team_network_nodes
        SET
            upline_mobile = v_parent,
            team_side = v_parent_side,
            network_origin = v_parent_origin,
            company_distributor_id = COALESCE(NULLIF(v_mid_cid, ''), company_distributor_id),
            updated_at = NOW()
        WHERE member_mobile = v_mid_mob;
    ELSE
        -- Brand new Middle Node: require name + unique Netsurf ID
        IF v_mid_name = '' OR v_mid_cid = '' THEN
            RETURN jsonb_build_object('ok', false, 'message', 'नई Middle ID के लिए नाम और Netsurf ID दोनों भरें।');
        END IF;
        IF EXISTS (
            SELECT 1 FROM public.team_network_nodes
            WHERE UPPER(company_distributor_id) = v_mid_cid
        ) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'Netsurf ID ' || v_mid_cid || ' पहले से किसी अन्य सदस्य के पास है।');
        END IF;

        v_g1_for_mid := v_parent;
        v_g1_cid_for_mid := COALESCE(NULLIF(TRIM(v_parent_rec.company_distributor_id), ''), 'ROOT');

        INSERT INTO public.team_network_nodes (
            member_mobile, member_name, member_profile_id, member_share_id, company_distributor_id,
            upline_mobile, upline_netsurf_id, team_side, upline_chain,
            gen1_sponsor_mobile, gen1_sponsor_netsurf_id, gen_chain,
            team_category, is_cabinet, is_generation, node_status, placed_by_mobile, network_origin
        )
        VALUES (
            v_mid_mob, v_mid_name, p_middle_profile_id, COALESCE(p_middle_share_id, ''), v_mid_cid,
            v_parent, COALESCE(v_parent_rec.company_distributor_id, ''), v_parent_side, '[]'::jsonb,
            v_g1_for_mid, v_g1_cid_for_mid, '[]'::jsonb,
            'normal', FALSE, TRUE, 'joined', COALESCE(p_actor_mobile, v_parent), v_parent_origin
        );
    END IF;

    -- Now re-attach Existing Child under Middle Node
    UPDATE public.team_network_nodes
    SET
        upline_mobile = v_mid_mob,
        team_side = v_child_side,
        gen1_sponsor_mobile = CASE WHEN COALESCE(p_update_child_g1_to_middle, FALSE) THEN v_mid_mob ELSE gen1_sponsor_mobile END,
        updated_at = NOW()
    WHERE member_mobile = v_child_mob;

    PERFORM public.fn_admin_rebuild_all_chains(p_cycle_key);

    RETURN jsonb_build_object(
        'ok', true,
        'status', 'inserted_between',
        'middle_mobile', v_mid_mob,
        'middle_existed', v_mid_exists,
        'parent_side', v_parent_side,
        'child_under_middle_side', v_child_side
    );
END;
$$;

-- 4. SAFE NODE REMOVE / COLLAPSE
DROP FUNCTION IF EXISTS public.fn_admin_remove_tree_node(TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.fn_admin_remove_tree_node(
    p_member_mobile TEXT,
    p_child_mode TEXT DEFAULT 'block', -- 'block' | 'promote_single'
    p_cycle_key TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_mem TEXT := TRIM(COALESCE(p_member_mobile, ''));
    v_node RECORD;
    v_children_count INT := 0;
    v_single_child RECORD;
    v_promoted_mobile TEXT := NULL;
BEGIN
    IF v_mem = '' THEN
        RETURN jsonb_build_object('ok', false, 'message', 'मोबाइल नंबर आवश्यक है।');
    END IF;

    SELECT * INTO v_node FROM public.team_network_nodes WHERE member_mobile = v_mem LIMIT 1;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'message', 'यह सदस्य नेटवर्क ट्री में नहीं मिला।');
    END IF;

    IF UPPER(v_node.upline_mobile) = 'ROOT' THEN
        RETURN jsonb_build_object('ok', false, 'message', 'मुख्य ROOT ID को ट्री से नहीं हटाया जा सकता।');
    END IF;

    SELECT COUNT(*) INTO v_children_count
    FROM public.team_network_nodes
    WHERE upline_mobile = v_mem;

    IF v_children_count > 1 THEN
        RETURN jsonb_build_object(
            'ok', false,
            'child_count', v_children_count,
            'message', 'इस सदस्य के नीचे ' || v_children_count || ' डायरेक्ट लेग जुड़े हैं। पहले कम-से-कम एक लेग को री-असाइन करें।'
        );
    END IF;

    IF v_children_count = 1 THEN
        IF p_child_mode <> 'promote_single' THEN
            RETURN jsonb_build_object(
                'ok', false,
                'child_count', 1,
                'message', 'इस सदस्य के नीचे 1 डाउनलाइन जुड़ा है। "हटाएँ व बच्चे को ऊपर शिफ़्ट करें" विकल्प चुनें।'
            );
        END IF;

        SELECT * INTO v_single_child
        FROM public.team_network_nodes
        WHERE upline_mobile = v_mem
        LIMIT 1;

        UPDATE public.team_network_nodes
        SET
            upline_mobile = v_node.upline_mobile,
            team_side = v_node.team_side,
            updated_at = NOW()
        WHERE member_mobile = v_single_child.member_mobile;

        v_promoted_mobile := v_single_child.member_mobile;
    END IF;

    -- Promote any G1 sponsor pointers pointing to removed node up to removed node's own G1 sponsor
    UPDATE public.team_network_nodes
    SET
        gen1_sponsor_mobile = v_node.gen1_sponsor_mobile,
        updated_at = NOW()
    WHERE gen1_sponsor_mobile = v_mem;

    DELETE FROM public.team_network_nodes WHERE member_mobile = v_mem;

    -- Clean empty zero target rows for removed member to keep targets table spotless
    DELETE FROM public.team_cycle_targets
    WHERE member_mobile = v_mem
      AND COALESCE(self_target, 0) = 0
      AND COALESCE(consumer_target, 0) = 0
      AND COALESCE(self_achieved, 0) = 0
      AND COALESCE(consumer_achieved, 0) = 0;

    PERFORM public.fn_admin_rebuild_all_chains(p_cycle_key);

    RETURN jsonb_build_object(
        'ok', true,
        'status', 'removed',
        'removed_mobile', v_mem,
        'promoted_child', v_promoted_mobile
    );
END;
$$;

-- 5. UNIVERSAL JOINED MEMBER IDENTITY & MOBILE CASCADE UPDATE
-- Master Admin can update Name, 10-digit Mobile, Netsurf ID & Share ID for any joined node.
-- Safely cascades across team_network_nodes (upline_mobile, gen1_sponsor_mobile, placed_by_mobile),
-- team_cycle_targets, profiles, retail_distributor_vault, smart_diary_vault, khatabook_entries,
-- surveys, phonebook, and myteam_cycle_closings, then rebuilds all tree chains & rollups!
DROP FUNCTION IF EXISTS public.fn_admin_update_member_identity(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.fn_admin_update_member_identity(
    p_old_mobile TEXT,
    p_new_mobile TEXT,
    p_new_name TEXT DEFAULT '',
    p_new_company_id TEXT DEFAULT '',
    p_new_share_id TEXT DEFAULT '',
    p_admin_mobile TEXT DEFAULT '7974422572',
    p_cycle_key TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_old TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_old_mobile, ''), '\D', '', 'g'), 10);
    v_new TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_new_mobile, ''), '\D', '', 'g'), 10);
    v_name TEXT := TRIM(COALESCE(p_new_name, ''));
    v_cid TEXT := UPPER(TRIM(COALESCE(p_new_company_id, '')));
    v_sid TEXT := UPPER(TRIM(COALESCE(p_new_share_id, '')));
    v_admin TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_admin_mobile, ''), '\D', '', 'g'), 10);
    v_node RECORD;
    v_dup_prof_id UUID := NULL;
    v_target_prof_id UUID := NULL;
    v_mob_changed BOOLEAN := FALSE;
    v_children_updated INT := 0;
BEGIN
    IF v_admin NOT IN ('7974422572', '7049294111') THEN
        RETURN jsonb_build_object('ok', false, 'message', 'केवल Master Admin ही सदस्य की मुख्य ID / मोबाइल बदल सकता है।');
    END IF;

    IF LENGTH(v_old) <> 10 OR LENGTH(v_new) <> 10 THEN
        RETURN jsonb_build_object('ok', false, 'message', 'कृपया सही 10-अंकीय पुराना और नया मोबाइल नंबर दर्ज करें।');
    END IF;

    SELECT * INTO v_node FROM public.team_network_nodes WHERE member_mobile = v_old LIMIT 1;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'message', 'यह सदस्य (' || v_old || ') नेटवर्क ट्री में नहीं मिला।');
    END IF;

    IF v_name = '' THEN v_name := v_node.member_name; END IF;
    IF v_cid = '' THEN v_cid := COALESCE(v_node.company_distributor_id, ''); END IF;
    IF v_sid = '' THEN v_sid := COALESCE(v_node.member_share_id, ''); END IF;

    v_mob_changed := (v_new <> v_old);

    -- Check uniqueness of new mobile in team_network_nodes
    IF v_mob_changed AND EXISTS (
        SELECT 1 FROM public.team_network_nodes WHERE member_mobile = v_new
    ) THEN
        RETURN jsonb_build_object('ok', false, 'message', 'नया मोबाइल ' || v_new || ' पहले से किसी अन्य टीम सदस्य के पास जुड़ा है।');
    END IF;

    -- Check uniqueness of Netsurf ID across other members
    IF v_cid <> '' AND EXISTS (
        SELECT 1 FROM public.team_network_nodes
        WHERE UPPER(company_distributor_id) = v_cid
          AND member_mobile <> v_old
    ) THEN
        RETURN jsonb_build_object('ok', false, 'message', 'Netsurf ID ' || v_cid || ' पहले से किसी अन्य सदस्य के पास है।');
    END IF;

    -- Resolve / sync profiles table cleanly
    v_target_prof_id := v_node.member_profile_id;
    IF v_mob_changed THEN
        SELECT id INTO v_dup_prof_id FROM public.profiles WHERE mobile = v_new LIMIT 1;
        IF v_dup_prof_id IS NOT NULL THEN
            -- Link to existing profile with new mobile & update its name/share_id if empty
            v_target_prof_id := v_dup_prof_id;
            UPDATE public.profiles
            SET
                full_name = COALESCE(NULLIF(v_name, ''), full_name),
                share_id = CASE WHEN v_sid <> '' AND NOT EXISTS (
                    SELECT 1 FROM public.profiles WHERE UPPER(share_id) = v_sid AND id <> v_dup_prof_id
                ) THEN v_sid ELSE share_id END
            WHERE id = v_dup_prof_id;
        ELSIF v_target_prof_id IS NOT NULL THEN
            UPDATE public.profiles
            SET
                mobile = v_new,
                full_name = COALESCE(NULLIF(v_name, ''), full_name),
                share_id = CASE WHEN v_sid <> '' AND NOT EXISTS (
                    SELECT 1 FROM public.profiles WHERE UPPER(share_id) = v_sid AND id <> v_target_prof_id
                ) THEN v_sid ELSE share_id END
            WHERE id = v_target_prof_id;
        ELSE
            UPDATE public.profiles
            SET
                mobile = v_new,
                full_name = COALESCE(NULLIF(v_name, ''), full_name)
            WHERE mobile = v_old;
        END IF;
    ELSE
        IF v_target_prof_id IS NOT NULL THEN
            UPDATE public.profiles
            SET
                full_name = COALESCE(NULLIF(v_name, ''), full_name),
                share_id = CASE WHEN v_sid <> '' AND NOT EXISTS (
                    SELECT 1 FROM public.profiles WHERE UPPER(share_id) = v_sid AND id <> v_target_prof_id
                ) THEN v_sid ELSE share_id END
            WHERE id = v_target_prof_id;
        ELSE
            UPDATE public.profiles
            SET full_name = COALESCE(NULLIF(v_name, ''), full_name)
            WHERE mobile = v_old;
        END IF;
    END IF;

    -- 1) Update main member node row
    UPDATE public.team_network_nodes
    SET
        member_mobile = v_new,
        member_name = v_name,
        member_profile_id = v_target_prof_id,
        company_distributor_id = v_cid,
        member_share_id = v_sid,
        updated_at = NOW()
    WHERE member_mobile = v_old;

    -- 2) Cascade mobile / CID / Share ID to entire downline & sponsored children
    IF v_mob_changed THEN
        UPDATE public.team_network_nodes
        SET
            upline_mobile = v_new,
            upline_share_id = CASE WHEN v_sid <> '' THEN v_sid ELSE upline_share_id END,
            upline_netsurf_id = CASE WHEN v_cid <> '' THEN v_cid ELSE upline_netsurf_id END,
            updated_at = NOW()
        WHERE upline_mobile = v_old;
        GET DIAGNOSTICS v_children_updated = ROW_COUNT;

        UPDATE public.team_network_nodes
        SET
            gen1_sponsor_mobile = v_new,
            gen1_sponsor_netsurf_id = CASE WHEN v_cid <> '' THEN v_cid ELSE gen1_sponsor_netsurf_id END,
            updated_at = NOW()
        WHERE gen1_sponsor_mobile = v_old;

        UPDATE public.team_network_nodes
        SET placed_by_mobile = v_new
        WHERE placed_by_mobile = v_old;

        -- Remove any empty ghost target row at v_new if safe before renaming v_old targets
        DELETE FROM public.team_cycle_targets t_dup
        WHERE t_dup.member_mobile = v_new
          AND COALESCE(t_dup.self_target, 0) = 0
          AND COALESCE(t_dup.consumer_target, 0) = 0
          AND COALESCE(t_dup.self_achieved, 0) = 0
          AND COALESCE(t_dup.consumer_achieved, 0) = 0
          AND COALESCE(t_dup.power_carry_forward, 0) = 0
          AND EXISTS (
              SELECT 1 FROM public.team_cycle_targets t_old
              WHERE t_old.member_mobile = v_old AND t_old.cycle_key = t_dup.cycle_key
          );

        UPDATE public.team_cycle_targets t_old
        SET member_mobile = v_new, updated_at = NOW()
        WHERE t_old.member_mobile = v_old
          AND NOT EXISTS (
              SELECT 1 FROM public.team_cycle_targets t_ex
              WHERE t_ex.member_mobile = v_new AND t_ex.cycle_key = t_old.cycle_key
          );

        UPDATE public.team_cycle_targets SET assigned_by_mobile = v_new WHERE assigned_by_mobile = v_old;
        UPDATE public.team_cycle_targets SET confirmed_by_mobile = v_new WHERE confirmed_by_mobile = v_old;
        UPDATE public.team_cycle_targets SET updated_by_mobile = v_new WHERE updated_by_mobile = v_old;

        -- Cascade across Vault, Closings, Khatabook, Surveys & Phonebook safely
        UPDATE public.retail_distributor_vault r_old
        SET user_mobile = v_new,
            distributor_name = COALESCE(NULLIF(v_name, ''), r_old.distributor_name),
            last_synced_at = NOW()
        WHERE r_old.user_mobile = v_old
          AND NOT EXISTS (SELECT 1 FROM public.retail_distributor_vault r_ex WHERE r_ex.user_mobile = v_new);

        UPDATE public.smart_diary_vault s_old
        SET mobile = v_new, updated_at = NOW()
        WHERE s_old.mobile = v_old
          AND NOT EXISTS (SELECT 1 FROM public.smart_diary_vault s_ex WHERE s_ex.mobile = v_new);

        UPDATE public.myteam_cycle_closings c_old
        SET user_mobile = v_new
        WHERE c_old.user_mobile = v_old
          AND NOT EXISTS (
              SELECT 1 FROM public.myteam_cycle_closings c_ex
              WHERE c_ex.user_mobile = v_new AND c_ex.cycle_key = c_old.cycle_key
          );

        UPDATE public.khatabook_entries SET distributor_mobile = v_new WHERE distributor_mobile = v_old;
        UPDATE public.khatabook_entries SET customer_mobile = v_new WHERE customer_mobile = v_old;
        UPDATE public.surveys SET mobile = v_new, name = COALESCE(NULLIF(v_name, ''), name) WHERE mobile = v_old;
        UPDATE public.phonebook SET mobile = v_new, name = COALESCE(NULLIF(v_name, ''), name) WHERE mobile = v_old;
    ELSE
        IF v_cid <> '' OR v_sid <> '' THEN
            UPDATE public.team_network_nodes
            SET
                upline_share_id = CASE WHEN v_sid <> '' THEN v_sid ELSE upline_share_id END,
                upline_netsurf_id = CASE WHEN v_cid <> '' THEN v_cid ELSE upline_netsurf_id END
            WHERE upline_mobile = v_new;

            UPDATE public.team_network_nodes
            SET gen1_sponsor_netsurf_id = CASE WHEN v_cid <> '' THEN v_cid ELSE gen1_sponsor_netsurf_id END
            WHERE gen1_sponsor_mobile = v_new;
        END IF;
        UPDATE public.surveys SET name = COALESCE(NULLIF(v_name, ''), name) WHERE mobile = v_new;
    END IF;

    -- Rebuild all upline_chain, gen_chain & cycle rollups across entire tree
    PERFORM public.fn_admin_rebuild_all_chains(p_cycle_key);

    RETURN jsonb_build_object(
        'ok', true,
        'status', 'identity_updated',
        'old_mobile', v_old,
        'new_mobile', v_new,
        'new_name', v_name,
        'new_company_id', v_cid,
        'new_share_id', v_sid,
        'mobile_changed', v_mob_changed,
        'direct_children_updated', v_children_updated
    );
END;
$$;
