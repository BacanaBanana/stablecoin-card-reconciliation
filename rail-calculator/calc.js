// Cost model for one cross-border supplier payment: fiat rail vs stablecoin rail.
// No page code in here, so the maths can be read and tested on its own.
// Percentages are entered as people say them: 1 means 1%.
(function (root) {
  const HOURS_PER_YEAR = 365 * 24;

  // Example values only. They are not quotes from any provider.
  const DEFAULTS = {
    amount: 50000,          // USD the supplier should receive
    paymentsPerMonth: 1,
    hourlyCost: 25,         // USD per hour of finance team time
    capitalRate: 15,        // % per year, the cost of cash stuck in transit
    minSaving: 0.25,        // % of the payment needed to justify switching
    route: 'unconfirmed',   // 'unconfirmed' | 'efx' | 'vasp'
    supplierTakesUsdc: false,
    fiat: { spread: 1, tax: 0, fixed: 30, minutes: 10, hours: 48 },
    stable: { spread: 0.5, offRamp: 0.25, tax: 0, fixed: 41, minutes: 30, hours: 2 },
  };

  // Every cost is either a share of the payment or a fixed amount.
  function railCost(rail, s, offRampPct) {
    const share = (pct) => s.amount * pct / 100;
    const parts = {
      conversion: share(rail.spread),
      offRamp: share(offRampPct),
      tax: share(rail.tax),
      fees: rail.fixed,
      staff: rail.minutes / 60 * s.hourlyCost,
      cashInTransit: share(s.capitalRate) * rail.hours / HOURS_PER_YEAR,
    };
    const total = Object.values(parts).reduce((a, b) => a + b, 0);
    const fixed = parts.fees + parts.staff;
    return { parts, total, fixed, variableRate: (total - fixed) / s.amount };
  }

  // The payment size above which stablecoin is cheaper.
  // 0 = cheaper at any size, null = there is no such size.
  function breakEven(fiat, stable) {
    const extraFixed = stable.fixed - fiat.fixed;
    const rateSaving = fiat.variableRate - stable.variableRate;
    if (rateSaving <= 0) return null;
    return Math.max(0, extraFixed / rateSaving);
  }

  // Rules first, then cost. A cheap rail we are not allowed to use is not an option.
  function decide(s, savingPct) {
    if (s.route === 'efx') return { rail: 'fiat', reason: 'not-permitted' };
    if (savingPct <= 0) return { rail: 'fiat', reason: 'fiat-cheaper' };
    if (savingPct < s.minSaving) return { rail: 'fiat', reason: 'saving-too-small' };
    if (s.route !== 'vasp') return { rail: 'fiat', reason: 'route-unconfirmed' };
    return { rail: 'stable', reason: 'pilot' };
  }

  function compare(s) {
    if (!(s.amount > 0)) throw new Error('Payment amount must be above zero');
    const fiat = railCost(s.fiat, s, 0);
    // A supplier who keeps the USDC does not need it converted to bank dollars.
    const stable = railCost(s.stable, s, s.supplierTakesUsdc ? 0 : s.stable.offRamp);
    const saving = fiat.total - stable.total;
    const savingPct = saving / s.amount * 100;
    return {
      fiat, stable, saving, savingPct,
      monthlySaving: saving * s.paymentsPerMonth,
      breakEven: breakEven(fiat, stable),
      decision: decide(s, savingPct),
    };
  }

  const api = { DEFAULTS, compare };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RailCalc = api;
})(typeof window === 'undefined' ? globalThis : window);
