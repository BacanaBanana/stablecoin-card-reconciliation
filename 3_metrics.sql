-- The numbers a product lead would watch each week, by vertical.
SELECT
  a.vertical,
  COUNT(*)                                                             AS payments,
  ROUND(100.0 * SUM(x.auth_id IS NULL) / COUNT(*), 1)                  AS clean_pct,
  ROUND(COALESCE(SUM(x.at_risk), 0) / 100.0, 2)                        AS usdc_at_risk,
  ROUND(AVG(d.days), 1)                                                AS avg_days_to_settle
FROM authorizations a
LEFT JOIN (SELECT auth_id, SUM(usdc_at_risk) AS at_risk FROM exceptions GROUP BY auth_id) x USING (auth_id)
LEFT JOIN (
  SELECT c.auth_id, MIN(julianday(s.settled_date) - julianday(c.cleared_date)) AS days
  FROM clearings c JOIN settlements s USING (clearing_id) GROUP BY c.auth_id
) d USING (auth_id)
GROUP BY a.vertical
ORDER BY usdc_at_risk DESC;
