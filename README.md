# Stablecoin card reconciliation

**If a card payment is approved in reais and settled in USDC, how do you know the right amount was paid, once?**

A card payment passes through three systems, and each keeps its own record:

1. **Authorisation:** the customer pays and the amount is approved.
2. **Clearing:** the merchant claims the final amount, which can differ.
3. **Settlement:** the issuer pays what it owes, here in USDC.

This project matches the three records with SQL and lists every payment that doesn't add up.

## Run it

Needs Python 3.9+. Nothing to install.

```bash
python3 reconcile.py
```

```
Problems found
  problem               payments  usdc_at_risk
  not_settled           12        4108.22     
  duplicate_claim       12        1846.4      
  over_approved_amount  12        1039.09     
  wrong_usdc_amount     12        189.08      
  never_cleared         12                    

By vertical
  vertical   payments  clean_pct  usdc_at_risk  avg_days_to_settle
  travel     991       98.4       3937.65       0.5               
  corporate  1016      97.5       2325.97       0.5               
  fuel       993       98.1       919.17        0.5               

Planted 60 mistakes: found 60, missed 0, false alarms 0
```

It makes 3,000 **synthetic** payments in BRL, MXN and COP, plants 60 known mistakes and checks that the SQL finds exactly those.

## What it looks for

| Problem | Example | Who would act |
|---|---|---|
| Not settled | The merchant claimed, but no USDC was sent | Treasury |
| Duplicate claim | The same payment was claimed twice | Disputes |
| Over the approved amount | Approved 100, claimed 150 | Risk |
| Wrong USDC amount | The exchange rate was applied incorrectly | Finance |
| Never cleared | Approved, but never claimed | Operations: release the hold |

## Product decisions

- **Each vertical has its own tolerance.** A fuel payment can fairly end above its approved amount; an office purchase shouldn't. One rule for all would flood the team with false alarms.
- **Ranked by money at risk**, not by number of errors, so the costliest problems come first.
- **The same checks serve every vertical.** Only the tolerance changes, so adding one is a new row rather than a new system.

## Limits

This is a learning prototype, not a model of any real issuer. The data, exchange rates and tolerances are invented. It leaves out refunds, chargebacks, partial claims, fees, batch settlement and weekends.

I defined the problem with Claude, which wrote the code. The SQL is in [`sql/`](sql), in the order it runs.

## What I'd build next

**Weekend settlement.** USDC can move on a Saturday, but most bank transfers can't. If the issuer pays in USDC before the customer's local currency arrives, someone has to fund the gap and carry the exchange-rate risk. I'd add bank working days to the data and measure how much cash is tied up each weekend, by country.

## Related: payment rail calculator

[`rail-calculator/`](rail-calculator) asks the question that comes before settlement: should a cross-border payment use bank FX or a stablecoin at all? It checks the rules first, then compares the full cost.

## Tests

```bash
python3 -m unittest -v
```
