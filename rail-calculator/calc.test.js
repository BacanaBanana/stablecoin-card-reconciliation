const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULTS, compare } = require('./calc.js');

const make = (changes = {}) => ({ ...structuredClone(DEFAULTS), ...changes });
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 0.01, `${actual} is not close to ${expected}`);

test('the default example matches the sum worked by hand', () => {
  const r = compare(make());
  // fiat: 500 spread + 30 fee + 4.17 staff + 41.10 cash in transit
  near(r.fiat.total, 575.26);
  // stablecoin: 250 on-ramp + 125 off-ramp + 41 fees + 12.50 staff + 1.71 cash in transit
  near(r.stable.total, 430.21);
  near(r.saving, 145.05);
});

test('both rails cost the same at the break-even size', () => {
  const size = compare(make()).breakEven;
  near(compare(make({ amount: size })).saving, 0);
});

test('small payments favour fiat because of the fixed costs', () => {
  const r = compare(make({ amount: 1000, route: 'vasp' }));
  assert.ok(r.saving < 0);
  assert.deepEqual(r.decision, { rail: 'fiat', reason: 'fiat-cheaper' });
});

test('a supplier who keeps USDC removes the off-ramp cost', () => {
  near(compare(make({ supplierTakesUsdc: true })).stable.parts.offRamp, 0);
});

test('an eFX route stays on fiat however cheap stablecoin is', () => {
  const s = make({ route: 'efx' });
  s.fiat.spread = 10;
  assert.equal(compare(s).decision.reason, 'not-permitted');
});

test('stablecoin is only chosen once the licence route is confirmed', () => {
  assert.equal(compare(make()).decision.reason, 'route-unconfirmed');
  assert.equal(compare(make({ route: 'vasp' })).decision.rail, 'stable');
});

test('a saving below the threshold does not justify switching', () => {
  assert.equal(compare(make({ route: 'vasp', minSaving: 0.5 })).decision.reason, 'saving-too-small');
});

test('there is no break-even when stablecoin costs more per dollar', () => {
  const s = make();
  s.stable.spread = 3;
  assert.equal(compare(s).breakEven, null);
});

test('a payment of zero is rejected', () => {
  assert.throws(() => compare(make({ amount: 0 })));
});
