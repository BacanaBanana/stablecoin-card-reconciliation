-- Money is stored as whole cents, never as decimals, to avoid rounding errors.

-- 1. The cardholder pays: the amount is approved and held.
CREATE TABLE authorizations (
  auth_id     TEXT PRIMARY KEY,
  vertical    TEXT NOT NULL,      -- travel, fuel or corporate
  currency    TEXT NOT NULL,      -- BRL, MXN or COP
  auth_cents  INTEGER NOT NULL,
  auth_date   TEXT NOT NULL
);

-- 2. The merchant claims the final amount through the card network.
CREATE TABLE clearings (
  clearing_id    TEXT PRIMARY KEY,
  auth_id        TEXT NOT NULL,
  cleared_cents  INTEGER NOT NULL,
  local_per_usd  REAL NOT NULL,   -- exchange rate agreed for this payment
  cleared_date   TEXT NOT NULL
);

-- 3. The issuer pays what it owes in USDC.
CREATE TABLE settlements (
  settlement_id  TEXT PRIMARY KEY,
  clearing_id    TEXT NOT NULL,
  usdc_cents     INTEGER NOT NULL,
  settled_date   TEXT NOT NULL
);

-- How far the final amount may go above the approved amount.
-- Illustrative numbers, not real network rules.
CREATE TABLE tolerances (vertical TEXT PRIMARY KEY, max_over_pct REAL NOT NULL);
INSERT INTO tolerances VALUES ('corporate', 0), ('travel', 15), ('fuel', 20);
