-- =========================================================================
-- AAROGYAM ADMIN: FIX fn_admin_update_member_identity (retail_distributor_vault uses last_synced_at, NOT updated_at)
-- Run once in Supabase SQL Editor (safe & idempotent)
-- =========================================================================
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
