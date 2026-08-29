/*
# Gold Pay — Core Tables: Profiles, Wallets, Transactions, Referrals, Notifications, Audit Logs, Webhook Events

## Overview
This migration creates the foundational database schema for Gold Pay, a task/advertising/referral/investment/wallet/gaming platform using NGN (₦) as currency.

## New Tables

### 1. profiles
- `id` (uuid, PK, references auth.users) — one row per user
- `full_name` (text) — user's display name
- `phone` (text) — phone number
- `email` (text) — email (synced from auth)
- `referral_code` (text, unique, not null) — auto-generated unique code (e.g. GP-AB12CD)
- `referred_by` (uuid, nullable) — references profiles.id of the referrer
- `is_activated` (boolean, default false) — true after ₦500 activation payment verified
- `is_admin` (boolean, default false) — admin flag (server-controlled, NOT user-editable)
- `account_status` (text, default 'active') — 'active' | 'suspended' | 'banned'
- `created_at` (timestamptz, default now)
- `updated_at` (timestamptz, default now)

### 2. wallets
- `id` (uuid, PK)
- `user_id` (uuid, unique, references profiles.id) — one wallet per user
- `available_balance` (bigint, default 0) — in kobo (1₦ = 100 kobo) to avoid float errors
- `pending_balance` (bigint, default 0) — pending/unavailable funds
- `task_earnings` (bigint, default 0) — lifetime task earnings
- `ad_earnings` (bigint, default 0) — lifetime advertisement earnings
- `referral_earnings` (bigint, default 0) — lifetime referral earnings
- `created_at` (timestamptz, default now)
- `updated_at` (timestamptz, default now)

### 3. transactions
- `id` (uuid, PK)
- `user_id` (uuid, references profiles.id) — the wallet owner
- `type` (text) — 'deposit' | 'withdrawal' | 'task_reward' | 'ad_reward' | 'referral_reward' | 'activation' | 'investment' | 'investment_return' | 'game_stake' | 'game_winning' | 'ad_campaign_payment' | 'platform_fee'
- `direction` (text) — 'credit' | 'debit'
- `amount` (bigint) — in kobo
- `status` (text) — 'pending' | 'completed' | 'failed' | 'reversed'
- `reference` (text, unique) — internal unique reference
- `description` (text)
- `metadata` (jsonb) — additional context
- `created_at` (timestamptz, default now)
- `updated_at` (timestamptz, default now)

### 4. referrals
- `id` (uuid, PK)
- `referrer_id` (uuid, references profiles.id) — the person who shared the code
- `referred_id` (uuid, references profiles.id) — the person who signed up
- `referral_code` (text) — the code used
- `status` (text) — 'pending' | 'qualified' | 'rewarded' | 'rejected'
- `reward_amount` (bigint, default 20000) — ₦200 in kobo
- `qualified_at` (timestamptz, nullable)
- `rewarded_at` (timestamptz, nullable)
- `created_at` (timestamptz, default now)

### 5. notifications
- `id` (uuid, PK)
- `user_id` (uuid, references profiles.id)
- `title` (text)
- `body` (text)
- `type` (text) — 'registration' | 'activation' | 'deposit' | 'withdrawal' | 'task_approval' | 'task_rejection' | 'ad_approval' | 'ad_rejection' | 'ad_submission' | 'referral_reward' | 'investment' | 'game' | 'security'
- `is_read` (boolean, default false)
- `created_at` (timestamptz, default now)

### 6. audit_logs
- `id` (uuid, PK)
- `actor_id` (uuid, nullable) — admin or user who performed the action
- `action` (text) — description of the action
- `entity_type` (text) — table/resource affected
- `entity_id` (uuid, nullable)
- `metadata` (jsonb)
- `created_at` (timestamptz, default now)

### 7. webhook_events
- `id` (uuid, PK)
- `provider` (text) — 'flutterwave'
- `event_type` (text)
- `reference` (text) — the Flutterwave transaction reference
- `payload` (jsonb) — full webhook payload
- `processed` (boolean, default false)
- `processed_at` (timestamptz, nullable)
- `created_at` (timestamptz, default now)

## Security (RLS)
- profiles: SELECT own row, UPDATE own row (but NOT is_admin, is_activated — those are server-only via column privileges)
- wallets: SELECT only (no user INSERT/UPDATE/DELETE — all wallet mutations go through server-side service role)
- transactions: SELECT own rows only (no user INSERT/UPDATE/DELETE)
- referrals: SELECT own rows (as referrer or referred)
- notifications: SELECT/UPDATE(is_read) own, INSERT via service role only
- audit_logs: no user access (service role only)
- webhook_events: no user access (service role only)

## Important Notes
1. All monetary amounts stored in kobo (1₦ = 100 kobo) as bigint to prevent floating-point rounding errors.
2. Wallet balances can ONLY be modified by the service role (server-side API routes), never by the client.
3. A trigger auto-creates a profile + wallet when a new auth.users row is created (on signup).
4. Referral codes are auto-generated as GP-XXXXXX format (6 random alphanumeric chars).
5. Self-referrals are prevented by a CHECK constraint.
6. The is_admin and is_activated columns on profiles are protected — users can only update full_name and phone.
*/

-- ============================================================================
-- PROFILES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text DEFAULT '',
  phone text DEFAULT '',
  email text DEFAULT '',
  referral_code text UNIQUE NOT NULL,
  referred_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  is_activated boolean NOT NULL DEFAULT false,
  is_admin boolean NOT NULL DEFAULT false,
  account_status text NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'banned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile
DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile"
  ON profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

-- Users can update their own profile (only safe columns — is_admin/is_activated protected by column privileges)
DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile"
  ON profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ============================================================================
-- WALLETS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  available_balance bigint NOT NULL DEFAULT 0,
  pending_balance bigint NOT NULL DEFAULT 0,
  task_earnings bigint NOT NULL DEFAULT 0,
  ad_earnings bigint NOT NULL DEFAULT 0,
  referral_earnings bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;

-- Users can only READ their own wallet — no user INSERT/UPDATE/DELETE
DROP POLICY IF EXISTS "select_own_wallet" ON wallets;
CREATE POLICY "select_own_wallet"
  ON wallets FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- TRANSACTIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN (
    'deposit', 'withdrawal', 'task_reward', 'ad_reward', 'referral_reward',
    'activation', 'investment', 'investment_return', 'game_stake', 'game_winning',
    'ad_campaign_payment', 'platform_fee'
  )),
  direction text NOT NULL CHECK (direction IN ('credit', 'debit')),
  amount bigint NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'reversed')),
  reference text UNIQUE NOT NULL,
  description text DEFAULT '',
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_reference ON transactions(reference);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);

ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- Users can only READ their own transactions — no user INSERT/UPDATE/DELETE
DROP POLICY IF EXISTS "select_own_transactions" ON transactions;
CREATE POLICY "select_own_transactions"
  ON transactions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- REFERRALS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  referred_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  referral_code text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'qualified', 'rewarded', 'rejected')),
  reward_amount bigint NOT NULL DEFAULT 20000,
  qualified_at timestamptz,
  rewarded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT no_self_referral CHECK (referrer_id != referred_id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred ON referrals(referred_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_referrals_referred_unique ON referrals(referred_id);

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

-- Users can read referrals where they are the referrer or the referred
DROP POLICY IF EXISTS "select_own_referrals" ON referrals;
CREATE POLICY "select_own_referrals"
  ON referrals FOR SELECT TO authenticated
  USING (auth.uid() = referrer_id OR auth.uid() = referred_id);

-- ============================================================================
-- NOTIFICATIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  type text NOT NULL CHECK (type IN (
    'registration', 'activation', 'deposit', 'withdrawal', 'task_approval',
    'task_rejection', 'ad_approval', 'ad_rejection', 'ad_submission',
    'referral_reward', 'investment', 'game', 'security'
  )),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Users can read and update (mark as read) their own notifications
DROP POLICY IF EXISTS "select_own_notifications" ON notifications;
CREATE POLICY "select_own_notifications"
  ON notifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_notifications" ON notifications;
CREATE POLICY "update_own_notifications"
  ON notifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- AUDIT LOGS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text DEFAULT '',
  entity_id uuid,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- No user policies — audit logs are service-role only

-- ============================================================================
-- WEBHOOK EVENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL DEFAULT 'flutterwave',
  event_type text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed boolean NOT NULL DEFAULT false,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_reference ON webhook_events(reference);
CREATE UNIQUE INDEX IF NOT EXISTS idx_webhook_events_reference_unique ON webhook_events(reference);

ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

-- No user policies — webhook events are service-role only

-- ============================================================================
-- TRIGGER: Auto-generate referral code and create profile + wallet on signup
-- ============================================================================

-- Function to generate a unique referral code
CREATE OR REPLACE FUNCTION generate_referral_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_code text;
  attempts int := 0;
BEGIN
  LOOP
    new_code := 'GP-' || upper(substr(md5(random()::text), 1, 6));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM profiles WHERE referral_code = new_code);
    attempts := attempts + 1;
    IF attempts > 100 THEN
      -- Fallback with longer code
      new_code := 'GP-' || upper(substr(md5(random()::text), 1, 10));
      EXIT;
    END IF;
  END LOOP;
  RETURN new_code;
END;
$$;

-- Function to handle new user creation
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_referral_code text;
  referrer_id uuid;
  ref_code_from_meta text;
BEGIN
  -- Generate unique referral code
  new_referral_code := generate_referral_code();

  -- Check if a referral code was provided in user metadata
  ref_code_from_meta := NEW.raw_user_meta_data->>'referral_code';

  -- Find referrer if a code was provided
  IF ref_code_from_meta IS NOT NULL AND ref_code_from_meta != '' THEN
    SELECT id INTO referrer_id FROM profiles WHERE referral_code = ref_code_from_meta;
    -- Prevent self-referral
    IF referrer_id = NEW.id THEN
      referrer_id := NULL;
    END IF;
  END IF;

  -- Create profile
  INSERT INTO profiles (id, email, referral_code, referred_by)
  VALUES (NEW.id, NEW.email, new_referral_code, referrer_id);

  -- Create wallet with zero balances
  INSERT INTO wallets (user_id, available_balance, pending_balance, task_earnings, ad_earnings, referral_earnings)
  VALUES (NEW.id, 0, 0, 0, 0, 0);

  -- Create referral record if there's a referrer
  IF referrer_id IS NOT NULL THEN
    INSERT INTO referrals (referrer_id, referred_id, referral_code, status)
    VALUES (referrer_id, NEW.id, ref_code_from_meta, 'pending');
  END IF;

  -- Create welcome notification
  INSERT INTO notifications (user_id, title, body, type)
  VALUES (NEW.id, 'Welcome to Gold Pay', 'Your account has been created. Activate your account with ₦500 to start earning.', 'registration');

  RETURN NEW;
END;
$$;

-- Trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================================
-- TRIGGER: Auto-update updated_at on profiles
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_updated_at ON profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS wallets_updated_at ON wallets;
CREATE TRIGGER wallets_updated_at
  BEFORE UPDATE ON wallets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS transactions_updated_at ON transactions;
CREATE TRIGGER transactions_updated_at
  BEFORE UPDATE ON transactions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- REVOKE column update privileges from users on profiles
-- Users should NOT be able to update is_admin, is_activated, account_status, referral_code, referred_by
-- ============================================================================
REVOKE UPDATE (is_admin, is_activated, account_status, referral_code, referred_by, email) ON profiles FROM authenticated;
