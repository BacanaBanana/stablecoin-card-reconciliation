-- One row for every problem somebody needs to look at.
CREATE VIEW exceptions AS
WITH ranked AS (
  -- Number the claims against each approval: the 2nd onwards is a duplicate.
  SELECT c.*, ROW_NUMBER() OVER (PARTITION BY auth_id ORDER BY cleared_date, clearing_id) AS claim_no
  FROM clearings c
),
expected AS (
  SELECT r.*, CAST(ROUND(r.cleared_cents / r.local_per_usd) AS INTEGER) AS expected_usdc
  FROM ranked r
)
SELECT 'never_cleared' AS problem, a.auth_id, a.vertical, NULL AS usdc_at_risk
FROM authorizations a LEFT JOIN clearings c USING (auth_id)
WHERE c.clearing_id IS NULL

UNION ALL
SELECT 'duplicate_claim', a.auth_id, a.vertical, e.expected_usdc
FROM expected e JOIN authorizations a USING (auth_id)
WHERE e.claim_no > 1

UNION ALL
SELECT 'over_approved_amount', a.auth_id, a.vertical,
       CAST(ROUND((e.cleared_cents - a.auth_cents) / e.local_per_usd) AS INTEGER)
FROM expected e JOIN authorizations a USING (auth_id) JOIN tolerances t USING (vertical)
WHERE e.claim_no = 1 AND e.cleared_cents > a.auth_cents * (1 + t.max_over_pct / 100.0)

UNION ALL
SELECT 'not_settled', a.auth_id, a.vertical, e.expected_usdc
FROM expected e JOIN authorizations a USING (auth_id) LEFT JOIN settlements s USING (clearing_id)
WHERE e.claim_no = 1 AND s.settlement_id IS NULL

UNION ALL
SELECT 'wrong_usdc_amount', a.auth_id, a.vertical, ABS(s.usdc_cents - e.expected_usdc)
FROM expected e JOIN authorizations a USING (auth_id) JOIN settlements s USING (clearing_id)
WHERE e.claim_no = 1 AND ABS(s.usdc_cents - e.expected_usdc) > 1;   -- allow 1 cent of rounding
