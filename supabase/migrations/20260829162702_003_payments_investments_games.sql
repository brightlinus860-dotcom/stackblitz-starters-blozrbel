/*
# Gold Pay — Payments, Investments, Games, Deposits, Withdrawals, Activation Schema

## Overview
This migration creates tables for Flutterwave payments (deposits, withdrawals, activation),
investment products and records, and the Ludo-style game hub.

## New Tables

### 1. deposits
- `id` (uuid, PK)
- `user_id` (uuid)
- `amount` (bigint) — in kobo
- `currency` (text, default 'NGN')
- `status` (text) — 'pending' | 'completed' | 'failed'
- `internal_reference` (text, unique) — Gold Pay's own reference
- `flutterwave_reference` (text, nullable) — Flutterwave's tx ref
- `provider` (text, default 'flutterwave')
- `created_at`, `updated_at`

### 2. withdrawals
- `id` (uuid, PK)
- `user_id` (uuid)
- `amount` (bigint) — in kobo
- `currency` (text, default 'NGN')
- `status` (text) — 'pending' | 'processing' | 'completed' | 'failed' | 'reversed'
- `internal_reference` (text, unique)
- `flutterwave_reference` (text, nullable)
- `bank_code` (text)
- `account_number` (text)
- `account_name` (text)
- `provider` (text, default 'flutterwave')
- `failure_reason` (text, nullable)
- `created_at`, `updated_at`

### 3. activation_payments
- `id` (uuid, PK)
- `user_id` (uuid)
- `amount` (bigint, default 50000) — ₦500 in kobo
- `status` (text) — 'pending' | 'completed' | 'failed'
- `internal_reference` (text, unique)
- `flutterwave_reference` (text, nullable)
- `created_at`, `updated_at`

### 4. investment_products
- `id` (uuid, PK)
- `name` (text)
- `description` (text)
- `min_investment` (bigint) — minimum in kobo
- `return_rate` (numeric, 5,2) — percentage return (e.g. 15.00 = 15%)
- `duration_days` (int) — investment period
- `status` (text) — 'active' | 'inactive'
- `created_by` (uuid) — admin
- `created_at`, `updated_at`

### 5. investments
- `id` (uuid, PK)
- `user_id` (uuid)
- `product_id` (uuid) — references investment_products
- `amount` (bigint) — invested amount in kobo
- `expected_return` (bigint) — calculated return in kobo
- `status` (text) — 'active' | 'matured' | 'cancelled'
- `invested_at` (timestamptz)
- `matures_at` (timestamptz)
- `created_at`, `updated_at`

### 6. game_rooms
- `id` (uuid, PK)
- `creator_id` (uuid)
- `name` (text)
- `stake_amount` (bigint) — entry fee in kobo
- `max_players` (int, default 4)
- `status` (text) — 'waiting' | 'in_progress' | 'completed' | 'cancelled'
- `winner_id` (uuid, nullable)
- `created_at`, `updated_at`

### 7. game_participants
- `id` (uuid, PK)
- `room_id` (uuid) — references game_rooms
- `user_id` (uuid)
- `status` (text) — 'joined' | 'playing' | 'won' | 'lost'
- `joined_at` (timestamptz)
- `created_at`

### 8. game_transactions
- `id` (uuid, PK)
- `room_id` (uuid) — references game_rooms
- `user_id` (uuid)
- `type` (text) — 'stake' | 'winnings'
- `amount` (bigint) — in kobo
- `status` (text) — 'pending' | 'completed' | 'failed'
- `created_at`

## Security (RLS)
- deposits: SELECT own; INSERT via service role only (after Flutterwave verification)
- withdrawals: SELECT own; INSERT by user (create request); UPDATE via service role only
- activation_payments: SELECT own; INSERT via service role only
- investment_products: SELECT for authenticated (active products visible to all)
- investments: SELECT own; INSERT via service role only (after payment verification)
- game_rooms: SELECT for authenticated; INSERT by user (create room); UPDATE via service role
- game_participants: SELECT for authenticated; INSERT by user (join room); UPDATE via service role
- game_transactions: SELECT own; INSERT via service role only

## Important Notes
1. All monetary amounts in kobo (bigint).
2. Activation fee is ₦500 (50000 kobo).
3. Minimum withdrawal is ₦100 (10000 kobo).
4. Game winners are determined server-side only.
5. Investment returns are calculated server-side and only recorded after verification.
6. No client-side balance modifications for any financial table.
*/

-- ============================================================================
-- DEPOSITS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS deposits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount bigint NOT NULL,
  currency text NOT NULL DEFAULT 'NGN',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  internal_reference text UNIQUE NOT NULL,
  flutterwave_reference text,
  provider text NOT NULL DEFAULT 'flutterwave',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deposits_user ON deposits(user_id);
CREATE INDEX IF NOT EXISTS idx_deposits_status ON deposits(status);

ALTER TABLE deposits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_deposits" ON deposits;
CREATE POLICY "select_own_deposits"
  ON deposits FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- WITHDRAWALS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  amount bigint NOT NULL,
  currency text NOT NULL DEFAULT 'NGN',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'reversed')),
  internal_reference text UNIQUE NOT NULL,
  flutterwave_reference text,
  bank_code text NOT NULL DEFAULT '',
  account_number text NOT NULL DEFAULT '',
  account_name text NOT NULL DEFAULT '',
  provider text NOT NULL DEFAULT 'flutterwave',
  failure_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user ON withdrawals(user_id);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON withdrawals(status);

ALTER TABLE withdrawals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_withdrawals" ON withdrawals;
CREATE POLICY "select_own_withdrawals"
  ON withdrawals FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Users can create withdrawal requests
DROP POLICY IF EXISTS "insert_own_withdrawals" ON withdrawals;
CREATE POLICY "insert_own_withdrawals"
  ON withdrawals FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- No user UPDATE — status changes go through service role

-- ============================================================================
-- ACTIVATION PAYMENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS activation_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount bigint NOT NULL DEFAULT 50000,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  internal_reference text UNIQUE NOT NULL,
  flutterwave_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activation_user ON activation_payments(user_id);

ALTER TABLE activation_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_activation_payments" ON activation_payments;
CREATE POLICY "select_own_activation_payments"
  ON activation_payments FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- INVESTMENT PRODUCTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS investment_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT '',
  min_investment bigint NOT NULL DEFAULT 100000,
  return_rate numeric(5,2) NOT NULL DEFAULT 10.00,
  duration_days int NOT NULL DEFAULT 30,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_investment_products_status ON investment_products(status);

ALTER TABLE investment_products ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read investment products
DROP POLICY IF EXISTS "select_investment_products" ON investment_products;
CREATE POLICY "select_investment_products"
  ON investment_products FOR SELECT TO authenticated
  USING (true);

-- ============================================================================
-- INVESTMENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES investment_products(id) ON DELETE CASCADE,
  amount bigint NOT NULL,
  expected_return bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'matured', 'cancelled')),
  invested_at timestamptz NOT NULL DEFAULT now(),
  matures_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_investments_user ON investments(user_id);
CREATE INDEX IF NOT EXISTS idx_investments_status ON investments(status);

ALTER TABLE investments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_investments" ON investments;
CREATE POLICY "select_own_investments"
  ON investments FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- GAME ROOMS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS game_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Ludo Room',
  stake_amount bigint NOT NULL DEFAULT 0,
  max_players int NOT NULL DEFAULT 4 CHECK (max_players BETWEEN 2 AND 4),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'in_progress', 'completed', 'cancelled')),
  winner_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_game_rooms_status ON game_rooms(status);

ALTER TABLE game_rooms ENABLE ROW LEVEL SECURITY;

-- All authenticated users can see game rooms (to join)
DROP POLICY IF EXISTS "select_game_rooms" ON game_rooms;
CREATE POLICY "select_game_rooms"
  ON game_rooms FOR SELECT TO authenticated
  USING (true);

-- Users can create rooms
DROP POLICY IF EXISTS "insert_game_rooms" ON game_rooms;
CREATE POLICY "insert_game_rooms"
  ON game_rooms FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = creator_id);

-- ============================================================================
-- GAME PARTICIPANTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS game_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'joined' CHECK (status IN ('joined', 'playing', 'won', 'lost')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_game_participants_room ON game_participants(room_id);
CREATE INDEX IF NOT EXISTS idx_game_participants_user ON game_participants(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_game_participants_unique ON game_participants(room_id, user_id);

ALTER TABLE game_participants ENABLE ROW LEVEL SECURITY;

-- All authenticated users can see participants (to see who's in a room)
DROP POLICY IF EXISTS "select_game_participants" ON game_participants;
CREATE POLICY "select_game_participants"
  ON game_participants FOR SELECT TO authenticated
  USING (true);

-- Users can join a room
DROP POLICY IF EXISTS "insert_game_participants" ON game_participants;
CREATE POLICY "insert_game_participants"
  ON game_participants FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- GAME TRANSACTIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS game_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('stake', 'winnings')),
  amount bigint NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_game_transactions_room ON game_transactions(room_id);
CREATE INDEX IF NOT EXISTS idx_game_transactions_user ON game_transactions(user_id);

ALTER TABLE game_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_game_transactions" ON game_transactions;
CREATE POLICY "select_own_game_transactions"
  ON game_transactions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- TRIGGERS: updated_at for all new tables
-- ============================================================================
DROP TRIGGER IF EXISTS deposits_updated_at ON deposits;
CREATE TRIGGER deposits_updated_at
  BEFORE UPDATE ON deposits
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS withdrawals_updated_at ON withdrawals;
CREATE TRIGGER withdrawals_updated_at
  BEFORE UPDATE ON withdrawals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS activation_payments_updated_at ON activation_payments;
CREATE TRIGGER activation_payments_updated_at
  BEFORE UPDATE ON activation_payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS investment_products_updated_at ON investment_products;
CREATE TRIGGER investment_products_updated_at
  BEFORE UPDATE ON investment_products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS investments_updated_at ON investments;
CREATE TRIGGER investments_updated_at
  BEFORE UPDATE ON investments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS game_rooms_updated_at ON game_rooms;
CREATE TRIGGER game_rooms_updated_at
  BEFORE UPDATE ON game_rooms
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
