-- =========================================================================
-- AAROGYAM INDIA — USER BEHAVIOR, PAGE TIME & AI INTEREST ANALYTICS SCHEMA
-- Version: 1.0 (Zero-Egress Additive Schema — No Existing Tables Altered)
-- =========================================================================

-- 1. ADDITIVE RPC: Increment page_visit_stats duration WITHOUT double-counting visits
CREATE OR REPLACE FUNCTION public.increment_page_duration(
    p_key TEXT,
    dur_secs BIGINT DEFAULT 0
)
RETURNS VOID AS $$
BEGIN
    UPDATE public.page_visit_stats
    SET
        total_duration_seconds = COALESCE(total_duration_seconds, 0) + GREATEST(0, LEAST(dur_secs, 3600)),
        last_visit_at = NOW()
    WHERE page_key = p_key;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.increment_page_duration(TEXT, BIGINT) TO anon, authenticated;

-- 2. COMPACT USER BEHAVIOR EVENTS TABLE (Who watched/liked which video & page time)
CREATE TABLE IF NOT EXISTS public.user_behavior_events (
    id BIGSERIAL PRIMARY KEY,
    visitor_id TEXT,
    profile_id TEXT,
    user_mobile TEXT,
    user_name TEXT,
    share_id TEXT,
    event_type TEXT NOT NULL, -- 'video_view' | 'video_like' | 'video_watch' | 'page_time'
    target_id TEXT NOT NULL,
    target_title TEXT,
    category TEXT DEFAULT 'General',
    duration_seconds INTEGER DEFAULT 0,
    page_path TEXT,
    referrer_code TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ube_created_at ON public.user_behavior_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ube_mobile ON public.user_behavior_events(user_mobile, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ube_target_event ON public.user_behavior_events(target_id, event_type);

ALTER TABLE public.user_behavior_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert user_behavior_events" ON public.user_behavior_events;
CREATE POLICY "Allow public insert user_behavior_events"
ON public.user_behavior_events FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read user_behavior_events" ON public.user_behavior_events;
CREATE POLICY "Allow public read user_behavior_events"
ON public.user_behavior_events FOR SELECT TO anon, authenticated USING (true);

-- 3. ZERO-EGRESS ATOMIC WRITE RPC (Returns 204 No Content, 0 bytes response egress)
CREATE OR REPLACE FUNCTION public.log_user_behavior(
    p_visitor_id TEXT DEFAULT NULL,
    p_profile_id TEXT DEFAULT NULL,
    p_user_mobile TEXT DEFAULT NULL,
    p_user_name TEXT DEFAULT NULL,
    p_share_id TEXT DEFAULT NULL,
    p_event_type TEXT DEFAULT 'page_time',
    p_target_id TEXT DEFAULT '',
    p_target_title TEXT DEFAULT '',
    p_category TEXT DEFAULT 'General',
    p_duration_seconds INTEGER DEFAULT 0,
    p_page_path TEXT DEFAULT '',
    p_referrer_code TEXT DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
    IF COALESCE(NULLIF(TRIM(p_target_id), ''), '') = '' THEN
        RETURN;
    END IF;

    INSERT INTO public.user_behavior_events (
        visitor_id,
        profile_id,
        user_mobile,
        user_name,
        share_id,
        event_type,
        target_id,
        target_title,
        category,
        duration_seconds,
        page_path,
        referrer_code
    ) VALUES (
        NULLIF(TRIM(COALESCE(p_visitor_id, '')), ''),
        NULLIF(TRIM(COALESCE(p_profile_id, '')), ''),
        NULLIF(TRIM(COALESCE(p_user_mobile, '')), ''),
        NULLIF(TRIM(COALESCE(p_user_name, '')), ''),
        NULLIF(TRIM(COALESCE(p_share_id, '')), ''),
        COALESCE(NULLIF(TRIM(p_event_type), ''), 'page_time'),
        TRIM(p_target_id),
        LEFT(COALESCE(p_target_title, ''), 200),
        COALESCE(NULLIF(TRIM(p_category), ''), 'General'),
        GREATEST(0, LEAST(COALESCE(p_duration_seconds, 0), 3600)),
        LEFT(COALESCE(p_page_path, ''), 240),
        NULLIF(TRIM(COALESCE(p_referrer_code, '')), '')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.log_user_behavior(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT) TO anon, authenticated;

-- 4. ZERO-EGRESS USER INTEREST SUMMARY RPC (Server-side AI Brain Aggregation ~10 KB)
CREATE OR REPLACE FUNCTION public.get_user_interest_summary(p_limit INT DEFAULT 150)
RETURNS TABLE (
    user_key TEXT,
    user_mobile TEXT,
    user_name TEXT,
    top_category TEXT,
    total_events BIGINT,
    videos_viewed BIGINT,
    videos_liked BIGINT,
    total_seconds BIGINT,
    last_target TEXT,
    last_active TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    WITH identified AS (
        SELECT
            COALESCE(NULLIF(user_mobile, ''), NULLIF(profile_id, ''), NULLIF(visitor_id, ''), 'anonymous') AS u_key,
            MAX(NULLIF(user_mobile, '')) AS mob,
            MAX(NULLIF(user_name, '')) AS uname,
            category,
            COUNT(*) AS ev_cnt,
            COUNT(*) FILTER (WHERE event_type = 'video_view') AS v_views,
            COUNT(*) FILTER (WHERE event_type = 'video_like') AS v_likes,
            COALESCE(SUM(duration_seconds), 0) AS dur_secs,
            MAX(created_at) AS max_at,
            (ARRAY_AGG(COALESCE(NULLIF(target_title, ''), target_id) ORDER BY created_at DESC))[1] AS latest_target
        FROM public.user_behavior_events
        WHERE COALESCE(NULLIF(user_mobile, ''), NULLIF(profile_id, ''), NULLIF(visitor_id, '')) IS NOT NULL
        GROUP BY 1, category
    ),
    ranked AS (
        SELECT
            u_key,
            MAX(mob) OVER (PARTITION BY u_key) AS best_mob,
            MAX(uname) OVER (PARTITION BY u_key) AS best_name,
            category AS cat,
            SUM(ev_cnt) OVER (PARTITION BY u_key) AS all_ev,
            SUM(v_views) OVER (PARTITION BY u_key) AS all_views,
            SUM(v_likes) OVER (PARTITION BY u_key) AS all_likes,
            SUM(dur_secs) OVER (PARTITION BY u_key) AS all_secs,
            FIRST_VALUE(latest_target) OVER (PARTITION BY u_key ORDER BY max_at DESC) AS l_target,
            MAX(max_at) OVER (PARTITION BY u_key) AS l_active,
            ROW_NUMBER() OVER (PARTITION BY u_key ORDER BY (ev_cnt * 10 + dur_secs) DESC) AS rn
        FROM identified
    )
    SELECT
        r.u_key,
        r.best_mob,
        r.best_name,
        r.cat,
        r.all_ev,
        r.all_views,
        r.all_likes,
        r.all_secs,
        r.l_target,
        r.l_active
    FROM ranked r
    WHERE r.rn = 1
    ORDER BY r.l_active DESC NULLS LAST
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 150), 500));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_user_interest_summary(INT) TO anon, authenticated;
