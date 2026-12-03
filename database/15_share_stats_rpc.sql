-- =========================================================================
-- AAROGYAM INDIA — ZERO-EGRESS SHARE STATS AGGREGATION RPC
-- Aggregates share_logs by token server-side so Admin Panel fetches ~5 KB
-- instead of downloading thousands of raw rows.
-- =========================================================================

CREATE OR REPLACE FUNCTION public.get_share_stats_summary()
RETURNS TABLE (
    token TEXT,
    shares_count BIGINT,
    clicks_count BIGINT,
    visits_count BIGINT,
    registrations_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        UPPER(TRIM(COALESCE(NULLIF(sl.share_token, ''), NULLIF(sl.referral_code, '')))) AS token,
        COUNT(*) FILTER (WHERE sl.event_type = 'share') AS shares_count,
        COUNT(*) FILTER (WHERE sl.event_type = 'click') AS clicks_count,
        COUNT(*) FILTER (WHERE sl.event_type = 'visit') AS visits_count,
        COUNT(*) FILTER (WHERE sl.event_type = 'registration') AS registrations_count
    FROM public.share_logs sl
    WHERE COALESCE(NULLIF(sl.share_token, ''), NULLIF(sl.referral_code, '')) IS NOT NULL
    GROUP BY 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_share_stats_summary() TO anon, authenticated;
