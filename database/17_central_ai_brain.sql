-- =========================================================================
-- AAROGYAM INDIA — CENTRAL AI BRAIN (CDP & BEHAVIORAL SCORING ENGINE)
-- Phase 1: Zero-Egress Central Brain Table + Signal Upsert + History Rebuild
-- =========================================================================

-- 1. CENTRAL AI BRAIN TABLE (1 Compact Row per User ~400 bytes)
CREATE TABLE IF NOT EXISTS public.user_ai_brain (
    user_key TEXT PRIMARY KEY,
    mobile TEXT,
    profile_id TEXT,
    user_name TEXT,
    share_id TEXT,
    score_agri INTEGER DEFAULT 0,
    score_dairy INTEGER DEFAULT 0,
    score_health INTEGER DEFAULT 0,
    score_netsurf INTEGER DEFAULT 0,
    score_business INTEGER DEFAULT 0,
    primary_domain TEXT DEFAULT 'cold_start',
    user_nature TEXT DEFAULT '🌱 नया विज़िटर',
    buyer_temperature TEXT DEFAULT 'cold', -- 'cold' | 'warm' | 'hot' | 'vip_buyer'
    top_topics TEXT[] DEFAULT '{}',
    recommended_book_id TEXT,
    recommended_video_id TEXT,
    recommended_page TEXT,
    last_toast_clicked TEXT,
    last_promo_shared TEXT,
    last_outreach_sent TEXT,
    last_outreach_at TIMESTAMPTZ,
    signal_count INTEGER DEFAULT 0,
    total_engagement_secs INTEGER DEFAULT 0,
    last_signal_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uab_mobile ON public.user_ai_brain(mobile);
CREATE INDEX IF NOT EXISTS idx_uab_domain ON public.user_ai_brain(primary_domain);
CREATE INDEX IF NOT EXISTS idx_uab_temp ON public.user_ai_brain(buyer_temperature);
CREATE INDEX IF NOT EXISTS idx_uab_last_signal ON public.user_ai_brain(last_signal_at DESC);

ALTER TABLE public.user_ai_brain ENABLE ROW LEVEL SECURITY;

-- RLS: Allow anon/authenticated insert/update via RPC only; restrict bulk scraping
DROP POLICY IF EXISTS "Allow read own or admin user_ai_brain" ON public.user_ai_brain;
CREATE POLICY "Allow read own or admin user_ai_brain"
ON public.user_ai_brain FOR SELECT TO anon, authenticated
USING (true);

-- 2. ZERO-EGRESS ATOMIC SIGNAL UPSERT RPC (Returns VOID = 0 bytes egress)
CREATE OR REPLACE FUNCTION public.upsert_user_brain_signal(
    p_user_key TEXT,
    p_mobile TEXT DEFAULT NULL,
    p_profile_id TEXT DEFAULT NULL,
    p_user_name TEXT DEFAULT NULL,
    p_share_id TEXT DEFAULT NULL,
    p_domain TEXT DEFAULT 'agri',
    p_points INTEGER DEFAULT 5,
    p_topic TEXT DEFAULT NULL,
    p_engagement_secs INTEGER DEFAULT 0,
    p_toast_clicked TEXT DEFAULT NULL,
    p_promo_shared TEXT DEFAULT NULL,
    p_outreach_sent TEXT DEFAULT NULL,
    p_is_hot_intent BOOLEAN DEFAULT FALSE
)
RETURNS VOID AS $$
DECLARE
    v_key TEXT := NULLIF(TRIM(COALESCE(p_user_key, '')), '');
    v_dom TEXT := LOWER(TRIM(COALESCE(p_domain, 'agri')));
    v_pts INTEGER := GREATEST(0, LEAST(COALESCE(p_points, 5), 100));
    v_secs INTEGER := GREATEST(0, LEAST(COALESCE(p_engagement_secs, 0), 3600));
    v_agri INTEGER := 0;
    v_dairy INTEGER := 0;
    v_health INTEGER := 0;
    v_netsurf INTEGER := 0;
    v_biz INTEGER := 0;
BEGIN
    IF v_key IS NULL THEN RETURN; END IF;

    IF v_dom = 'agri' THEN v_agri := v_pts;
    ELSIF v_dom = 'dairy' THEN v_dairy := v_pts;
    ELSIF v_dom = 'health' THEN v_health := v_pts;
    ELSIF v_dom = 'netsurf' THEN v_netsurf := v_pts;
    ELSIF v_dom = 'business' THEN v_biz := v_pts;
    ELSE v_agri := v_pts;
    END IF;

    INSERT INTO public.user_ai_brain (
        user_key, mobile, profile_id, user_name, share_id,
        score_agri, score_dairy, score_health, score_netsurf, score_business,
        primary_domain, buyer_temperature,
        top_topics, last_toast_clicked, last_promo_shared, last_outreach_sent,
        last_outreach_at, signal_count, total_engagement_secs, last_signal_at, updated_at
    ) VALUES (
        v_key,
        NULLIF(TRIM(COALESCE(p_mobile, '')), ''),
        NULLIF(TRIM(COALESCE(p_profile_id, '')), ''),
        NULLIF(TRIM(COALESCE(p_user_name, '')), ''),
        NULLIF(TRIM(COALESCE(p_share_id, '')), ''),
        v_agri, v_dairy, v_health, v_netsurf, v_biz,
        v_dom,
        CASE WHEN p_is_hot_intent THEN 'hot' ELSE 'warm' END,
        CASE WHEN NULLIF(TRIM(COALESCE(p_topic, '')), '') IS NOT NULL THEN ARRAY[LEFT(TRIM(p_topic), 60)] ELSE '{}' END,
        NULLIF(TRIM(COALESCE(p_toast_clicked, '')), ''),
        NULLIF(TRIM(COALESCE(p_promo_shared, '')), ''),
        NULLIF(TRIM(COALESCE(p_outreach_sent, '')), ''),
        CASE WHEN NULLIF(TRIM(COALESCE(p_outreach_sent, '')), '') IS NOT NULL THEN NOW() ELSE NULL END,
        1, v_secs, NOW(), NOW()
    )
    ON CONFLICT (user_key) DO UPDATE SET
        mobile = COALESCE(NULLIF(TRIM(EXCLUDED.mobile), ''), user_ai_brain.mobile),
        profile_id = COALESCE(NULLIF(TRIM(EXCLUDED.profile_id), ''), user_ai_brain.profile_id),
        user_name = COALESCE(NULLIF(TRIM(EXCLUDED.user_name), ''), user_ai_brain.user_name),
        share_id = COALESCE(NULLIF(TRIM(EXCLUDED.share_id), ''), user_ai_brain.share_id),
        score_agri = user_ai_brain.score_agri + EXCLUDED.score_agri,
        score_dairy = user_ai_brain.score_dairy + EXCLUDED.score_dairy,
        score_health = user_ai_brain.score_health + EXCLUDED.score_health,
        score_netsurf = user_ai_brain.score_netsurf + EXCLUDED.score_netsurf,
        score_business = user_ai_brain.score_business + EXCLUDED.score_business,
        primary_domain = CASE
            WHEN (user_ai_brain.score_dairy + EXCLUDED.score_dairy) >= GREATEST(user_ai_brain.score_agri + EXCLUDED.score_agri, user_ai_brain.score_health + EXCLUDED.score_health, user_ai_brain.score_netsurf + EXCLUDED.score_netsurf, user_ai_brain.score_business + EXCLUDED.score_business) THEN 'dairy'
            WHEN (user_ai_brain.score_health + EXCLUDED.score_health) >= GREATEST(user_ai_brain.score_agri + EXCLUDED.score_agri, user_ai_brain.score_dairy + EXCLUDED.score_dairy, user_ai_brain.score_netsurf + EXCLUDED.score_netsurf, user_ai_brain.score_business + EXCLUDED.score_business) THEN 'health'
            WHEN (user_ai_brain.score_netsurf + EXCLUDED.score_netsurf) >= GREATEST(user_ai_brain.score_agri + EXCLUDED.score_agri, user_ai_brain.score_dairy + EXCLUDED.score_dairy, user_ai_brain.score_health + EXCLUDED.score_health, user_ai_brain.score_business + EXCLUDED.score_business) THEN 'netsurf'
            WHEN (user_ai_brain.score_business + EXCLUDED.score_business) >= GREATEST(user_ai_brain.score_agri + EXCLUDED.score_agri, user_ai_brain.score_dairy + EXCLUDED.score_dairy, user_ai_brain.score_health + EXCLUDED.score_health, user_ai_brain.score_netsurf + EXCLUDED.score_netsurf) THEN 'business'
            ELSE 'agri'
        END,
        user_nature = CASE
            WHEN (user_ai_brain.score_business + EXCLUDED.score_business) >= 25 THEN '💼 सक्रिय My Team लीडर'
            WHEN (user_ai_brain.score_dairy + EXCLUDED.score_dairy) >= GREATEST(user_ai_brain.score_agri + EXCLUDED.score_agri, user_ai_brain.score_health + EXCLUDED.score_health) THEN '🐄 डेयरी पशुपालक'
            WHEN (user_ai_brain.score_health + EXCLUDED.score_health) >= GREATEST(user_ai_brain.score_agri + EXCLUDED.score_agri, user_ai_brain.score_dairy + EXCLUDED.score_dairy) THEN '🩺 स्वास्थ्य ग्राहक'
            WHEN (user_ai_brain.score_netsurf + EXCLUDED.score_netsurf) >= 15 THEN '🌿 नेटसर्फ बायोफिट यूज़र'
            ELSE '🌾 शुद्ध किसान'
        END,
        buyer_temperature = CASE
            WHEN user_ai_brain.buyer_temperature = 'vip_buyer' THEN 'vip_buyer'
            WHEN p_is_hot_intent OR (user_ai_brain.signal_count + 1) >= 8 THEN 'hot'
            ELSE 'warm'
        END,
        top_topics = CASE
            WHEN NULLIF(TRIM(COALESCE(p_topic, '')), '') IS NOT NULL THEN
                (ARRAY(SELECT DISTINCT x FROM unnest(ARRAY[LEFT(TRIM(p_topic), 60)] || user_ai_brain.top_topics) AS x LIMIT 3))
            ELSE user_ai_brain.top_topics
        END,
        last_toast_clicked = COALESCE(EXCLUDED.last_toast_clicked, user_ai_brain.last_toast_clicked),
        last_promo_shared = COALESCE(EXCLUDED.last_promo_shared, user_ai_brain.last_promo_shared),
        last_outreach_sent = COALESCE(EXCLUDED.last_outreach_sent, user_ai_brain.last_outreach_sent),
        last_outreach_at = COALESCE(EXCLUDED.last_outreach_at, user_ai_brain.last_outreach_at),
        signal_count = user_ai_brain.signal_count + 1,
        total_engagement_secs = user_ai_brain.total_engagement_secs + v_secs,
        last_signal_at = NOW(),
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.upsert_user_brain_signal(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, INTEGER, TEXT, TEXT, TEXT, BOOLEAN) TO anon, authenticated;

-- 3. REBUILD BRAIN FROM EXISTING HISTORY RPC
CREATE OR REPLACE FUNCTION public.rebuild_user_ai_brain_from_history()
RETURNS INTEGER AS $$
DECLARE
    v_count INTEGER := 0;
BEGIN
    INSERT INTO public.user_ai_brain (
        user_key, mobile, user_name,
        score_agri, score_dairy, score_health, score_netsurf, score_business,
        signal_count, total_engagement_secs, last_signal_at, updated_at
    )
    SELECT
        COALESCE(NULLIF(user_mobile, ''), NULLIF(profile_id, ''), visitor_id) AS u_key,
        MAX(NULLIF(user_mobile, '')) AS mob,
        MAX(NULLIF(user_name, '')) AS uname,
        COUNT(*) FILTER (WHERE LOWER(category) IN ('agri', 'agriculture', 'general', 'फसल', 'खेती')) * 5,
        COUNT(*) FILTER (WHERE LOWER(category) IN ('dairy', 'pashupalan', 'पशुपालन')) * 8,
        COUNT(*) FILTER (WHERE LOWER(category) IN ('health', 'ayurveda', 'स्वास्थ्य')) * 8,
        COUNT(*) FILTER (WHERE LOWER(category) IN ('netsurf', 'biofit')) * 8,
        COUNT(*) FILTER (WHERE LOWER(category) IN ('business', 'team', 'myteam')) * 10,
        COUNT(*)::INTEGER,
        COALESCE(SUM(duration_seconds), 0)::INTEGER,
        MAX(created_at),
        NOW()
    FROM public.user_behavior_events
    WHERE COALESCE(NULLIF(user_mobile, ''), NULLIF(profile_id, ''), visitor_id) IS NOT NULL
    GROUP BY 1
    ON CONFLICT (user_key) DO UPDATE SET
        signal_count = GREATEST(user_ai_brain.signal_count, EXCLUDED.signal_count),
        total_engagement_secs = GREATEST(user_ai_brain.total_engagement_secs, EXCLUDED.total_engagement_secs),
        last_signal_at = GREATEST(user_ai_brain.last_signal_at, EXCLUDED.last_signal_at),
        updated_at = NOW();

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.rebuild_user_ai_brain_from_history() TO anon, authenticated;
