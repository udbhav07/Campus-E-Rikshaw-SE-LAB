const { test } = require('node:test');
const assert = require('node:assert');
const { calculateFare, isValidPosition } = require('../utils/geoUtils');

test('fare is 10 rupees plus 8 per km, rounded', () => {
  assert.strictEqual(calculateFare(0), 10);
  assert.strictEqual(calculateFare(2.5), 30);
  assert.strictEqual(calculateFare(1.06), 18);
});

test('positions outside the map or not made of numbers are invalid', () => {
  assert.strictEqual(isValidPosition(90, 180), true);
  assert.strictEqual(isValidPosition(90.1, 0), false);
  assert.strictEqual(isValidPosition(0, -180.1), false);
  assert.strictEqual(isValidPosition('1', 1), false);
  assert.strictEqual(isValidPosition(NaN, 1), false);
  assert.strictEqual(isValidPosition(undefined, undefined), false);
});
