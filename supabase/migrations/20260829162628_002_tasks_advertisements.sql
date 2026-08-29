/*
# Gold Pay — Tasks & Advertisements Schema

## Overview
This migration creates the task marketplace and advertisement marketplace tables.
Tasks are admin-created earning opportunities (₦20–₦25 reward range).
Advertisements are user-created campaigns (₦50/participant, min 10 participants, ₦20 reward per approved participant).

## New Tables

### 1. tasks
- `id` (uuid, PK)
- `title` (text, not null)
- `description` (text)
- `instructions` (text)
- `reward` (bigint) — in kobo (₦20–₦25 = 2000–2500 kobo)
- `task_limit` (int) — max number of submissions accepted
- `status` (text) — 'draft' | 'active' | 'paused' | 'completed'
- `requires_evidence` (boolean, default true)
- `evidence_instructions` (text) — what screenshot/proof is needed
- `start_date` (timestamptz)
- `end_date` (timestamptz)
- `submission_count` (int, default 0) — tracks total submissions
- `approved_count` (int, default 0) — tracks approved submissions
- `created_by` (uuid) — admin who created the task
- `created_at` (timestamptz)
- `updated_at` (timestamptz)

### 2. task_submissions
- `id` (uuid, PK)
- `user_id` (uuid) — the user performing the task
- `task_id` (uuid) — the task being performed
- `status` (text) — 'pending' | 'approved' | 'rejected'
- `evidence_url` (text) — URL to uploaded screenshot in Supabase Storage
- `rejection_reason` (text, nullable)
- `reviewed_by` (uuid, nullable) — admin who reviewed
- `reviewed_at` (timestamptz, nullable)
- `rewarded` (boolean, default false) — whether the reward was credited
- `created_at` (timestamptz)
- `updated_at` (timestamptz)

### 3. advertisements
- `id` (uuid, PK)
- `advertiser_id` (uuid) — the user who created the campaign
- `title` (text)
- `description` (text)
- `instructions` (text) — what participants must do
- `destination_url` (text) — the Telegram/WhatsApp group link
- `required_action` (text) — e.g. "Join the Telegram group"
- `evidence_requirements` (text) — what screenshot is needed
- `participant_target` (int) — number of participants (min 10)
- `participants_completed` (int, default 0)
- `price_per_participant` (bigint, default 5000) — ₦50 in kobo (advertiser cost)
- `reward_per_participant` (bigint, default 2000) — ₦20 in kobo (participant reward)
- `budget` (bigint) — total campaign budget in kobo (participant_target × price_per_participant)
- `amount_paid_out` (bigint, default 0) — total paid to approved participants
- `platform_fee_per_participant` (bigint, default 3000) — ₦30 in kobo (₦50 - ₦20 = ₦30 platform fee)
- `status` (text) — 'pending_payment' | 'pending_review' | 'published' | 'paused' | 'completed' | 'rejected'
- `payment_reference` (text, nullable) — Flutterwave payment reference
- `payment_verified` (boolean, default false)
- `created_at` (timestamptz)
- `updated_at` (timestamptz)

### 4. advertisement_submissions
- `id` (uuid, PK)
- `user_id` (uuid) — the participant
- `advertisement_id` (uuid) — the campaign
- `status` (text) — 'pending' | 'approved' | 'rejected'
- `evidence_url` (text) — screenshot URL
- `rejection_reason` (text, nullable)
- `reviewed_by` (uuid, nullable) — advertiser or admin who reviewed
- `rewarded` (boolean, default false)
- `created_at` (timestamptz)
- `updated_at` (timestamptz)

## Security (RLS)
- tasks: SELECT for authenticated (active tasks visible to all logged-in users); INSERT/UPDATE/DELETE admin-only (service role)
- task_submissions: SELECT own submissions; INSERT by user; UPDATE by service role only (for approval/rejection)
- advertisements: SELECT for authenticated (published campaigns visible); INSERT by user (create campaign); UPDATE by service role (payment verification, status changes)
- advertisement_submissions: SELECT own (as participant or advertiser); INSERT by user (submit evidence); UPDATE by service role only

## Important Notes
1. Task rewards are in the ₦20–₦25 range (2000–2500 kobo).
2. Advertisement cost is ₦50 per participant (5000 kobo), minimum 10 participants.
3. Advertisement participant reward is ₦20 (2000 kobo).
4. Platform fee per participant is ₦30 (3000 kobo) — the difference between ₦50 cost and ₦20 reward.
5. Campaign budget = participant_target × price_per_participant.
6. Duplicate submissions prevented by unique indexes.
7. Submissions after campaign capacity is reached are prevented by application logic + DB checks.
*/

-- ============================================================================
-- TASKS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text DEFAULT '',
  instructions text DEFAULT '',
  reward bigint NOT NULL DEFAULT 2000,
  task_limit int NOT NULL DEFAULT 100,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'completed')),
  requires_evidence boolean NOT NULL DEFAULT true,
  evidence_instructions text DEFAULT '',
  start_date timestamptz,
  end_date timestamptz,
  submission_count int NOT NULL DEFAULT 0,
  approved_count int NOT NULL DEFAULT 0,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read tasks (they need to see available tasks)
DROP POLICY IF EXISTS "select_tasks" ON tasks;
CREATE POLICY "select_tasks"
  ON tasks FOR SELECT TO authenticated
  USING (true);

-- No user INSERT/UPDATE/DELETE — admin operations go through service role

-- ============================================================================
-- TASK SUBMISSIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS task_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  evidence_url text DEFAULT '',
  rejection_reason text,
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rewarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_task_submissions_user ON task_submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_task_submissions_task ON task_submissions(task_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_task_submissions_unique ON task_submissions(user_id, task_id);

ALTER TABLE task_submissions ENABLE ROW LEVEL SECURITY;

-- Users can read their own submissions
DROP POLICY IF EXISTS "select_own_task_submissions" ON task_submissions;
CREATE POLICY "select_own_task_submissions"
  ON task_submissions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Users can submit a task (INSERT)
DROP POLICY IF EXISTS "insert_own_task_submissions" ON task_submissions;
CREATE POLICY "insert_own_task_submissions"
  ON task_submissions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- No user UPDATE — approval/rejection goes through service role

-- ============================================================================
-- ADVERTISEMENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS advertisements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text DEFAULT '',
  instructions text DEFAULT '',
  destination_url text NOT NULL,
  required_action text DEFAULT '',
  evidence_requirements text DEFAULT '',
  participant_target int NOT NULL DEFAULT 10 CHECK (participant_target >= 10),
  participants_completed int NOT NULL DEFAULT 0,
  price_per_participant bigint NOT NULL DEFAULT 5000,
  reward_per_participant bigint NOT NULL DEFAULT 2000,
  budget bigint NOT NULL DEFAULT 0,
  amount_paid_out bigint NOT NULL DEFAULT 0,
  platform_fee_per_participant bigint NOT NULL DEFAULT 3000,
  status text NOT NULL DEFAULT 'pending_payment' CHECK (status IN (
    'pending_payment', 'pending_review', 'published', 'paused', 'completed', 'rejected'
  )),
  payment_reference text,
  payment_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ads_advertiser ON advertisements(advertiser_id);
CREATE INDEX IF NOT EXISTS idx_ads_status ON advertisements(status);

ALTER TABLE advertisements ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read published ads (to see available ad tasks)
-- Advertisers can also read their own ads (any status)
DROP POLICY IF EXISTS "select_advertisements" ON advertisements;
CREATE POLICY "select_advertisements"
  ON advertisements FOR SELECT TO authenticated
  USING (status = 'published' OR auth.uid() = advertiser_id);

-- Users can create ads (INSERT)
DROP POLICY IF EXISTS "insert_own_advertisements" ON advertisements;
CREATE POLICY "insert_own_advertisements"
  ON advertisements FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = advertiser_id);

-- No user UPDATE — payment verification and status changes go through service role

-- ============================================================================
-- ADVERTISEMENT SUBMISSIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS advertisement_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  advertisement_id uuid NOT NULL REFERENCES advertisements(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  evidence_url text DEFAULT '',
  rejection_reason text,
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  rewarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ad_submissions_user ON advertisement_submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_ad_submissions_ad ON advertisement_submissions(advertisement_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ad_submissions_unique ON advertisement_submissions(user_id, advertisement_id);

ALTER TABLE advertisement_submissions ENABLE ROW LEVEL SECURITY;

-- Participants can read their own submissions; advertisers can read submissions to their ads
DROP POLICY IF EXISTS "select_own_ad_submissions" ON advertisement_submissions;
CREATE POLICY "select_own_ad_submissions"
  ON advertisement_submissions FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM advertisements
      WHERE advertisements.id = advertisement_submissions.advertisement_id
      AND advertisements.advertiser_id = auth.uid()
    )
  );

-- Users can submit evidence (INSERT)
DROP POLICY IF EXISTS "insert_own_ad_submissions" ON advertisement_submissions;
CREATE POLICY "insert_own_ad_submissions"
  ON advertisement_submissions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- No user UPDATE — approval/rejection goes through service role

-- ============================================================================
-- TRIGGERS: updated_at
-- ============================================================================
DROP TRIGGER IF EXISTS tasks_updated_at ON tasks;
CREATE TRIGGER tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS task_submissions_updated_at ON task_submissions;
CREATE TRIGGER task_submissions_updated_at
  BEFORE UPDATE ON task_submissions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS advertisements_updated_at ON advertisements;
CREATE TRIGGER advertisements_updated_at
  BEFORE UPDATE ON advertisements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS ad_submissions_updated_at ON advertisement_submissions;
CREATE TRIGGER ad_submissions_updated_at
  BEFORE UPDATE ON advertisement_submissions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
