-- =========================================================================
-- AAROGYAM INDIA — GUESTS BY SHARE ID SUMMARY RPCs (ULTRA-LOW EGRESS)
-- Version: 1.0 (No new tables required; aggregates existing telemetry)
-- =========================================================================

-- Helpful partial/composite indexes for fast guest lookups by referrer_code
CREATE INDEX IF NOT EXISTS idx_ube_referrer_guest
ON public.user_behavior_events (referrer_code, event_type)
WHERE referrer_code IS NOT NULL AND referrer_code <> '';

CREATE INDEX IF NOT EXISTS idx_profiles_share_id
ON public.profiles (share_id);

CREATE INDEX IF NOT EXISTS idx_profiles_referral_code
ON public.profiles (referral_code);

-- 1. ADMIN DESKTOP RPC: Returns aggregated guest Page + Video counts per Share ID
-- Returns only 1 compact row per Share ID (near-zero egress instead of fetching raw logs)
CREATE OR REPLACE FUNCTION public.get_admin_guest_summary_by_share_id()
RETURNS TABLE (
    share_id TEXT,
    partner_name TEXT,
    partner_mobile TEXT,
    partner_active BOOLEAN,
    unique_guests BIGINT,
    guest_page_views BIGINT,
    guest_video_views BIGINT,
    total_guest_views BIGINT,
    link_clicks BIGINT,
    registered_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    WITH guest_evs AS (
        SELECT
            UPPER(TRIM(e.referrer_code)) AS sid,
            COUNT(DISTINCT COALESCE(NULLIF(TRIM(e.visitor_id), ''), e.id::TEXT)) AS u_guests,
            COUNT(*) FILTER (WHERE e.event_type <> 'video_view') AS p_views,
            COUNT(*) FILTER (WHERE e.event_type = 'video_view') AS v_views
        FROM public.user_behavior_events e
        WHERE e.referrer_code IS NOT NULL
          AND TRIM(e.referrer_code) <> ''
          AND (e.user_mobile IS NULL OR LENGTH(REGEXP_REPLACE(e.user_mobile, '\D', '', 'g')) < 10)
        GROUP BY UPPER(TRIM(e.referrer_code))
    ),
    click_evs AS (
        SELECT
            UPPER(TRIM(COALESCE(NULLIF(s.share_token, ''), s.referral_code))) AS sid,
            COUNT(*) AS clicks,
            COUNT(*) FILTER (
                WHERE s.asset_type = 'video'
                   OR LOWER(COALESCE(s.asset_id, '') || ' ' || COALESCE(s.landing_url, '')) LIKE '%tube%'
            ) AS v_clicks,
            COUNT(*) FILTER (
                WHERE NOT (
                    s.asset_type = 'video'
                    OR LOWER(COALESCE(s.asset_id, '') || ' ' || COALESCE(s.landing_url, '')) LIKE '%tube%'
                )
            ) AS p_clicks
        FROM public.share_logs s
        WHERE s.event_type = 'click'
          AND COALESCE(NULLIF(TRIM(s.share_token), ''), NULLIF(TRIM(s.referral_code), '')) IS NOT NULL
        GROUP BY UPPER(TRIM(COALESCE(NULLIF(s.share_token, ''), s.referral_code)))
    ),
    reg_evs AS (
        SELECT
            UPPER(TRIM(p.referral_code)) AS sid,
            COUNT(*) AS regs
        FROM public.profiles p
        WHERE p.referral_code IS NOT NULL
          AND TRIM(p.referral_code) <> ''
        GROUP BY UPPER(TRIM(p.referral_code))
    ),
    all_sids AS (
        SELECT sid FROM guest_evs
        UNION
        SELECT sid FROM click_evs
        UNION
        SELECT sid FROM reg_evs WHERE sid <> 'AI000004'
    )
    SELECT
        a.sid AS share_id,
        COALESCE(pr.full_name, 'आरोग्यम पार्टनर') AS partner_name,
        COALESCE(pr.mobile, '') AS partner_mobile,
        COALESCE(pr.is_active, FALSE) AS partner_active,
        (CASE WHEN COALESCE(g.u_guests, 0) > 0 THEN g.u_guests ELSE COALESCE(c.clicks, 0) END)::BIGINT AS unique_guests,
        GREATEST(COALESCE(g.p_views, 0), COALESCE(c.p_clicks, 0))::BIGINT AS guest_page_views,
        GREATEST(COALESCE(g.v_views, 0), COALESCE(c.v_clicks, 0))::BIGINT AS guest_video_views,
        (GREATEST(COALESCE(g.p_views, 0), COALESCE(c.p_clicks, 0)) + GREATEST(COALESCE(g.v_views, 0), COALESCE(c.v_clicks, 0)))::BIGINT AS total_guest_views,
        COALESCE(c.clicks, 0)::BIGINT AS link_clicks,
        COALESCE(r.regs, 0)::BIGINT AS registered_count
    FROM all_sids a
    LEFT JOIN LATERAL (
        SELECT p.full_name, p.mobile, p.is_active
        FROM public.profiles p
        WHERE UPPER(TRIM(p.share_id)) = a.sid
        ORDER BY p.is_active DESC, p.created_at ASC
        LIMIT 1
    ) pr ON TRUE
    LEFT JOIN guest_evs g ON g.sid = a.sid
    LEFT JOIN click_evs c ON c.sid = a.sid
    LEFT JOIN reg_evs r ON r.sid = a.sid
    WHERE (COALESCE(g.p_views, 0) + COALESCE(g.v_views, 0) + COALESCE(c.clicks, 0)) > 0
       OR COALESCE(r.regs, 0) > 0
    ORDER BY (COALESCE(g.p_views, 0) + COALESCE(g.v_views, 0) + COALESCE(c.clicks, 0)) DESC
    LIMIT 300;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_admin_guest_summary_by_share_id() TO anon, authenticated;

-- 2. USER UCAS PROFILE RPC: Returns ONLY aggregate counts (~120 bytes) for 1 user's Share ID
CREATE OR REPLACE FUNCTION public.get_user_guest_counts(p_share_id TEXT)
RETURNS JSONB AS $$
DECLARE
    v_sid TEXT;
    v_unique_guests BIGINT := 0;
    v_page_views BIGINT := 0;
    v_video_views BIGINT := 0;
    v_link_clicks BIGINT := 0;
    v_p_clicks BIGINT := 0;
    v_v_clicks BIGINT := 0;
    v_final_page BIGINT := 0;
    v_final_video BIGINT := 0;
BEGIN
    v_sid := UPPER(TRIM(COALESCE(p_share_id, '')));
    IF v_sid = '' THEN
        RETURN jsonb_build_object(
            'unique_guests', 0,
            'guest_page_views', 0,
            'guest_video_views', 0,
            'total_guest_views', 0,
            'link_clicks', 0
        );
    END IF;

    SELECT
        COUNT(DISTINCT COALESCE(NULLIF(TRIM(e.visitor_id), ''), e.id::TEXT)),
        COUNT(*) FILTER (WHERE e.event_type <> 'video_view'),
        COUNT(*) FILTER (WHERE e.event_type = 'video_view')
    INTO v_unique_guests, v_page_views, v_video_views
    FROM public.user_behavior_events e
    WHERE UPPER(TRIM(COALESCE(e.referrer_code, ''))) = v_sid
      AND (e.user_mobile IS NULL OR LENGTH(REGEXP_REPLACE(e.user_mobile, '\D', '', 'g')) < 10);

    SELECT
        COUNT(*),
        COUNT(*) FILTER (
            WHERE s.asset_type = 'video'
               OR LOWER(COALESCE(s.asset_id, '') || ' ' || COALESCE(s.landing_url, '')) LIKE '%tube%'
        ),
        COUNT(*) FILTER (
            WHERE NOT (
                s.asset_type = 'video'
                OR LOWER(COALESCE(s.asset_id, '') || ' ' || COALESCE(s.landing_url, '')) LIKE '%tube%'
            )
        )
    INTO v_link_clicks, v_v_clicks, v_p_clicks
    FROM public.share_logs s
    WHERE s.event_type = 'click'
      AND (UPPER(TRIM(COALESCE(s.share_token, ''))) = v_sid OR UPPER(TRIM(COALESCE(s.referral_code, ''))) = v_sid);

    v_final_page := GREATEST(COALESCE(v_page_views, 0), COALESCE(v_p_clicks, 0));
    v_final_video := GREATEST(COALESCE(v_video_views, 0), COALESCE(v_v_clicks, 0));

    RETURN jsonb_build_object(
        'unique_guests', CASE WHEN COALESCE(v_unique_guests, 0) > 0 THEN v_unique_guests ELSE COALESCE(v_link_clicks, 0) END,
        'guest_page_views', v_final_page,
        'guest_video_views', v_final_video,
        'total_guest_views', v_final_page + v_final_video,
        'link_clicks', COALESCE(v_link_clicks, 0)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_user_guest_counts(TEXT) TO anon, authenticated;
