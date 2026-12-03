-- ============================================================================
-- AAROGYAM INDIA: MY TEAM VAULT RLS FIX + 15-DAY CYCLE & FY QUARTER REPORTS
-- Safe, idempotent migration (does NOT modify existing surveys schema)
-- ============================================================================

-- 1. retail_distributor_vault + myteam_state_json + anon/authenticated RLS
CREATE TABLE IF NOT EXISTS public.retail_distributor_vault (
    user_mobile TEXT PRIMARY KEY,
    distributor_name TEXT DEFAULT '',
    share_id TEXT DEFAULT '',
    current_cycle_id TEXT DEFAULT '',
    friday_retail_total NUMERIC DEFAULT 0,
    fortnight_turnover NUMERIC DEFAULT 0,
    khata_ledger_json JSONB DEFAULT '[]'::jsonb,
    dsr_counters_json JSONB DEFAULT '{}'::jsonb,
    myteam_state_json JSONB DEFAULT '{}'::jsonb,
    active_cycle_key TEXT DEFAULT '',
    closing_status TEXT DEFAULT 'open',
    last_synced_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.retail_distributor_vault
    ADD COLUMN IF NOT EXISTS myteam_state_json JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS active_cycle_key TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS closing_status TEXT DEFAULT 'open';

ALTER TABLE public.retail_distributor_vault ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin only read retail_distributor_vault" ON public.retail_distributor_vault;
DROP POLICY IF EXISTS "retail_vault_all_access" ON public.retail_distributor_vault;
CREATE POLICY "retail_vault_all_access"
    ON public.retail_distributor_vault
    FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 2. smart_diary_vault (Contacts, Call Remarks, Member Targets) + RLS
CREATE TABLE IF NOT EXISTS public.smart_diary_vault (
    mobile TEXT PRIMARY KEY,
    entries TEXT DEFAULT '[]',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.smart_diary_vault ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "smart_diary_vault_all_access" ON public.smart_diary_vault;
CREATE POLICY "smart_diary_vault_all_access"
    ON public.smart_diary_vault
    FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 3. myteam_cycle_closings: 15-Day Closing History + FY Quarter (Q1-Q4) + MLM Upline Tree
CREATE TABLE IF NOT EXISTS public.myteam_cycle_closings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_mobile TEXT NOT NULL,
    distributor_name TEXT DEFAULT '',
    profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    share_id TEXT DEFAULT '',
    sponsor_profile_id UUID,
    sponsor_share_id TEXT DEFAULT '',
    upline_chain JSONB DEFAULT '[]'::jsonb,
    cycle_key TEXT NOT NULL,
    cycle_month TEXT NOT NULL,
    cycle_half SMALLINT DEFAULT 1,
    fy_label TEXT NOT NULL,
    fy_quarter TEXT NOT NULL,
    target_start_date DATE,
    target_end_date DATE,
    closing_date TIMESTAMPTZ DEFAULT NOW(),
    universal_target NUMERIC DEFAULT 0,
    team_allocated_target NUMERIC DEFAULT 0,
    final_achieved_amount NUMERIC DEFAULT 0,
    consumer_target NUMERIC DEFAULT 0,
    autoship_count INTEGER DEFAULT 0,
    khata_due_total NUMERIC DEFAULT 0,
    khata_collected NUMERIC DEFAULT 0,
    total_calls INTEGER DEFAULT 0,
    total_whatsapp INTEGER DEFAULT 0,
    total_sms INTEGER DEFAULT 0,
    total_contacts INTEGER DEFAULT 0,
    member_targets_json JSONB DEFAULT '[]'::jsonb,
    closed_by TEXT DEFAULT 'user',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_myteam_cycle_user UNIQUE (user_mobile, cycle_key)
);

CREATE INDEX IF NOT EXISTS idx_cycle_closings_mobile ON public.myteam_cycle_closings(user_mobile);
CREATE INDEX IF NOT EXISTS idx_cycle_closings_fy_q ON public.myteam_cycle_closings(fy_label, fy_quarter);
CREATE INDEX IF NOT EXISTS idx_cycle_closings_sponsor ON public.myteam_cycle_closings(sponsor_share_id);
CREATE INDEX IF NOT EXISTS idx_cycle_closings_upline ON public.myteam_cycle_closings USING GIN (upline_chain);

ALTER TABLE public.myteam_cycle_closings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "cycle_closings_all_access" ON public.myteam_cycle_closings;
CREATE POLICY "cycle_closings_all_access"
    ON public.myteam_cycle_closings
    FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

-- 4. site_configs (Global Admin Cycle Dates & Reset Signal)
CREATE TABLE IF NOT EXISTS public.site_configs (
    key TEXT PRIMARY KEY,
    value JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.site_configs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "site_configs_all_access" ON public.site_configs;
CREATE POLICY "site_configs_all_access"
    ON public.site_configs
    FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);
