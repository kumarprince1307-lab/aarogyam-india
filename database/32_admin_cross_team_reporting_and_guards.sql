-- =========================================================================
-- MIGRATION 32: Cross-Team Isolation Guards, Empty-Arg Safety,
--   Generation Depth Rollup Fix & Reporting Parity
-- Safe & Idempotent — run once in Supabase SQL Editor.
-- =========================================================================

-- 0. Clean any accidental blank-mobile row from earlier empty RPC calls
DELETE FROM public.team_cycle_targets
WHERE COALESCE(TRIM(member_mobile), '') = ''
   OR COALESCE(TRIM(cycle_key), '') = '';

-- 1. Guard fn_upsert_cycle_target_and_rollup against empty cycle_key / member_mobile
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
    v_clean_ck TEXT := TRIM(COALESCE(p_cycle_key, ''));
    v_clean_mob TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_member_mobile, ''), '\D', '', 'g'), 10);
    v_clean_actor TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_actor_mobile, ''), '\D', '', 'g'), 10);
    v_is_master_admin BOOLEAN := (
        p_actor_role = 'admin'
        AND v_clean_actor IN ('7974422572', '7049294111')
    );
    v_is_authorized BOOLEAN := FALSE;
BEGIN
    IF v_clean_ck = '' OR LENGTH(v_clean_mob) <> 10 THEN
        RETURN jsonb_build_object(
            'ok', false,
            'status', 'invalid_input',
            'message', 'मान्य साइकिल कोड और 10-अंकीय मोबाइल नंबर आवश्यक हैं।'
        );
    END IF;

    SELECT id, member_name, upline_mobile, upline_chain, gen1_sponsor_mobile, gen_chain, network_origin
    INTO v_node
    FROM public.team_network_nodes
    WHERE member_mobile = v_clean_mob
    LIMIT 1;

    -- Cross-Line & Cross-Team Guard: only Self, Ancestor Upline in same team, or Master Admin
    IF v_node.id IS NOT NULL THEN
        IF v_is_master_admin OR COALESCE(v_clean_actor, '') = v_clean_mob THEN
            v_is_authorized := TRUE;
        ELSIF COALESCE(v_node.upline_mobile, '') = COALESCE(v_clean_actor, '')
           OR COALESCE(v_node.gen1_sponsor_mobile, '') = COALESCE(v_clean_actor, '') THEN
            v_is_authorized := TRUE;
        ELSIF EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(v_node.upline_chain, '[]'::jsonb)) elem
            WHERE elem->>'mobile' = v_clean_actor
        ) OR EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(COALESCE(v_node.gen_chain, '[]'::jsonb)) gm
            WHERE gm = v_clean_actor
        ) THEN
            v_is_authorized := TRUE;
        END IF;

        IF NOT v_is_authorized THEN
            RETURN jsonb_build_object(
                'ok', false,
                'status', 'cross_line_blocked',
                'message', 'यह साथी दूसरी टीम या क्रॉस-लाइन अपलाइन में जुड़ा है — यहाँ से इनका टारगेट/अचीवमेंट/फ़्रीज़ नहीं बदला जा सकता।'
            );
        END IF;
    END IF;

    INSERT INTO public.team_cycle_targets (cycle_key, member_mobile)
    VALUES (v_clean_ck, v_clean_mob)
    ON CONFLICT (cycle_key, member_mobile) DO NOTHING;

    SELECT * INTO v_cur
    FROM public.team_cycle_targets
    WHERE cycle_key = v_clean_ck AND member_mobile = v_clean_mob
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
            'by', v_clean_actor,
            'role', p_actor_role,
            'at', NOW(),
            'self_t', COALESCE(p_self_target, v_cur.self_target),
            'cons_t', COALESCE(p_consumer_target, v_cur.consumer_target),
            'up_t', COALESCE(p_assigned_by_upline_target, v_cur.assigned_by_upline_target),
            'self_a', COALESCE(p_self_achieved, v_cur.self_achieved),
            'cons_a', COALESCE(p_consumer_achieved, v_cur.consumer_achieved),
            'pwr_cf', COALESCE(p_power_carry_forward, v_cur.power_carry_forward, 0),
            'freeze', (p_confirm_freeze OR v_cur.is_frozen)
        )
    );

    UPDATE public.team_cycle_targets
    SET
        self_target = COALESCE(p_self_target, self_target),
        consumer_target = COALESCE(p_consumer_target, consumer_target),
        assigned_by_upline_target = COALESCE(p_assigned_by_upline_target, assigned_by_upline_target),
        assigned_by_mobile = CASE WHEN p_assigned_by_upline_target IS NOT NULL THEN v_clean_actor ELSE assigned_by_mobile END,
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
        confirmed_by_mobile = CASE WHEN p_confirm_freeze AND NOT is_frozen THEN v_clean_actor ELSE confirmed_by_mobile END,
        confirmed_at = CASE WHEN p_confirm_freeze AND NOT is_frozen THEN NOW() ELSE confirmed_at END,
        updated_by_mobile = v_clean_actor,
        audit_log_json = v_new_audit,
        updated_at = NOW()
    WHERE cycle_key = v_clean_ck AND member_mobile = v_clean_mob;

    PERFORM public.fn_recalc_member_and_ancestors(v_clean_ck, v_clean_mob);

    RETURN jsonb_build_object('ok', true, 'status', 'saved_and_rolled_up');
END;
$$;

-- 2. Keep fn_admin_update_member_identity using retail_distributor_vault.last_synced_at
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

    IF v_mob_changed AND EXISTS (
        SELECT 1 FROM public.team_network_nodes WHERE member_mobile = v_new
    ) THEN
        RETURN jsonb_build_object('ok', false, 'message', 'नया मोबाइल ' || v_new || ' पहले से किसी अन्य टीम सदस्य के पास जुड़ा है।');
    END IF;

    IF v_cid <> '' AND EXISTS (
        SELECT 1 FROM public.team_network_nodes
        WHERE UPPER(company_distributor_id) = v_cid
          AND member_mobile <> v_old
    ) THEN
        RETURN jsonb_build_object('ok', false, 'message', 'Netsurf ID ' || v_cid || ' पहले से किसी अन्य सदस्य के पास है।');
    END IF;

    v_target_prof_id := v_node.member_profile_id;
    IF v_mob_changed THEN
        SELECT id INTO v_dup_prof_id FROM public.profiles WHERE mobile = v_new LIMIT 1;
        IF v_dup_prof_id IS NOT NULL THEN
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
        UPDATE public.profiles SET referral_mobile = v_new WHERE referral_mobile = v_old;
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

    UPDATE public.team_network_nodes
    SET
        member_mobile = v_new,
        member_name = v_name,
        member_profile_id = v_target_prof_id,
        company_distributor_id = v_cid,
        member_share_id = v_sid,
        updated_at = NOW()
    WHERE member_mobile = v_old;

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

-- 3. Upgrade fn_admin_insert_between_node to preserve parent's network_origin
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

    SELECT * INTO v_mid_rec FROM public.team_network_nodes WHERE member_mobile = v_mid_mob LIMIT 1;
    IF FOUND THEN
        v_mid_exists := TRUE;
        IF COALESCE(v_mid_rec.network_origin, 'aarogyam') <> v_parent_origin AND (
            COALESCE(v_mid_rec.network_origin, 'aarogyam') = 'other_independent' OR v_parent_origin = 'other_independent'
        ) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'अन्य स्वतंत्र (Independent) टीम व मुख्य Aarogyam टीम के सदस्यों को बीच में मिक्स नहीं किया जा सकता। पहले Origin री-असाइन करें।');
        END IF;

        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(v_parent_rec.upline_chain, '[]'::jsonb)) el
            WHERE el->>'mobile' = v_mid_mob
        ) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'Middle ID वर्तमान Parent से ऊपर (Upline) में है — सर्कुलर ट्री अनुमत नहीं है।');
        END IF;

        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(v_mid_rec.upline_chain, '[]'::jsonb)) el
            WHERE el->>'mobile' = v_child_mob
        ) THEN
            RETURN jsonb_build_object('ok', false, 'message', 'Middle ID अभी इस Child के नीचे जुड़ी है — पहले उसे अलग हटाएँ या री-असाइन करें।');
        END IF;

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

        UPDATE public.team_network_nodes
        SET
            upline_mobile = v_parent,
            team_side = v_parent_side,
            network_origin = v_parent_origin,
            company_distributor_id = COALESCE(NULLIF(v_mid_cid, ''), company_distributor_id),
            updated_at = NOW()
        WHERE member_mobile = v_mid_mob;
    ELSE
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
        'child_under_middle_side', v_child_side,
        'network_origin', v_parent_origin
    );
END;
$$;

-- 4. Upgrade fn_admin_rebuild_all_chains: Run Generation Tree rollups in gen_chain depth order
--    so deep generation targets/achievements ALWAYS propagate cleanly upward!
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
    v_gen_node RECORD;
    v_updated_count INT := 0;
BEGIN
    FOR v_node IN
        SELECT member_mobile, upline_mobile, team_side, gen1_sponsor_mobile
        FROM public.team_network_nodes
    LOOP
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
            IF NOT FOUND THEN EXIT; END IF;
            IF v_hops = 1 THEN
                v_up_cid := COALESCE(NULLIF(TRIM(v_parent.company_distributor_id), ''), 'ROOT');
            END IF;
            v_cur := v_parent.upline_mobile;
            v_cur_side := v_parent.team_side;
        END LOOP;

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
            IF NOT FOUND THEN EXIT; END IF;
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

        -- Pass 1: Binary Team 1 / Team 2 rollups in bottom-up upline_chain order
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

                IF v_leaf.has_row OR v_sub_t > 0 OR v_sub_w > 0 OR v_sub_a > 0 THEN
                    INSERT INTO public.team_cycle_targets (
                        cycle_key, member_mobile,
                        downline_target_sum, team1_target, team2_target, team2_watch_target,
                        watch_total_target, effective_total_target,
                        team_achieved_sum, team1_achieved, team2_achieved
                    ) VALUES (
                        v_ck, v_leaf.member_mobile,
                        v_t2_t, v_t1_t, v_t2_t, v_t2_w,
                        GREATEST(v_leaf.st + v_leaf.ct + v_t2_w, v_leaf.atgt),
                        v_leaf.st + v_leaf.ct + v_t2_t,
                        v_t2_a, v_t1_a, v_t2_a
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
                        updated_at = NOW();
                END IF;
            END;
        END LOOP;

        -- Pass 2: Generation rollups in exact bottom-up gen_chain depth order
        FOR v_gen_node IN
            SELECT
                n.member_mobile,
                (t.member_mobile IS NOT NULL) AS has_row
            FROM public.team_network_nodes n
            LEFT JOIN public.team_cycle_targets t
                ON t.member_mobile = n.member_mobile AND t.cycle_key = v_ck
            ORDER BY jsonb_array_length(COALESCE(n.gen_chain, '[]'::jsonb)) DESC
        LOOP
            DECLARE
                v_g1_t NUMERIC := 0; v_g1_a NUMERIC := 0;
                v_gt_t NUMERIC := 0; v_gt_a NUMERIC := 0;
            BEGIN
                SELECT
                    COALESCE(SUM(COALESCE(gt.consumer_target, 0)), 0),
                    COALESCE(SUM(COALESCE(gt.consumer_achieved, 0)), 0),
                    COALESCE(SUM(CASE WHEN gn.is_generation THEN (COALESCE(gt.consumer_target, 0) + COALESCE(gt.gen_team_target, 0)) ELSE 0 END), 0),
                    COALESCE(SUM(CASE WHEN gn.is_generation THEN (COALESCE(gt.consumer_achieved, 0) + COALESCE(gt.gen_team_achieved, 0)) ELSE 0 END), 0)
                INTO v_g1_t, v_g1_a, v_gt_t, v_gt_a
                FROM public.team_network_nodes gn
                LEFT JOIN public.team_cycle_targets gt
                    ON gt.member_mobile = gn.member_mobile AND gt.cycle_key = v_ck
                WHERE gn.gen1_sponsor_mobile = v_gen_node.member_mobile;

                IF v_gen_node.has_row OR v_g1_t > 0 OR v_g1_a > 0 OR v_gt_t > 0 OR v_gt_a > 0 THEN
                    INSERT INTO public.team_cycle_targets (
                        cycle_key, member_mobile,
                        gen1_business_target, gen1_business_achieved, gen_team_target, gen_team_achieved
                    ) VALUES (
                        v_ck, v_gen_node.member_mobile,
                        v_g1_t, v_g1_a, v_gt_t, v_gt_a
                    )
                    ON CONFLICT (cycle_key, member_mobile) DO UPDATE SET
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
        'message', 'Unlimited-depth upline_chain, gen_chain & O(N) rollups rebuilt cleanly.'
    );
END;
$$;
