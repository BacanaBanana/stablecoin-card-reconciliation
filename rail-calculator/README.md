# Payment rail calculator

Should a company in Brazil pay a US supplier by bank FX or by stablecoin?

This small tool compares the full cost of both rails for one payment, then checks whether the stablecoin route is usable before recommending it.

## Run it

Open `index.html` in a browser. There is nothing to install.

To run the tests (Node 18 or later):

```
node --test
```

## How it decides

1. **Is it allowed?** If the sender is an eFX provider, the answer is fiat. Resolution BCB 561 bars eFX providers from settling with overseas counterparties in stablecoins from 1 October 2026.
2. **Is it cheaper?** It adds up conversion, off-ramp, tax, fixed fees, staff time and the cost of cash in transit.
3. **Is the saving big enough?** A very small saving does not justify a new process.
4. **Is the licence route confirmed?** If not, stay on fiat until compliance confirms it.

Only then does it suggest a stablecoin pilot, with fiat as the fallback.

## The sum

```
cost = amount x (conversion % + off-ramp % + tax %)
     + fixed fees
     + staff minutes / 60 x hourly cost
     + amount x cost of capital % x hours in transit / 8,760

break-even size = (stablecoin fixed costs - fiat fixed costs)
                / (fiat variable rate - stablecoin variable rate)
```

Percentages apply to the amount the supplier should receive. Costs are added together, not compounded.

## Limits

- The starting values are examples, not provider quotes.
- Both tax fields start at zero. Enter the rate that applies to the payment.
- It leaves out depegging, custody and failed-payment risk, and one-off integration costs.
- It simplifies the rules and is not legal or tax advice.

## Files

- `calc.js`: the cost model and decision rules
- `calc.test.js`: tests, including a sum worked by hand
- `index.html`: the page

## How it was built

A personal project, built with AI assistance (Claude).
