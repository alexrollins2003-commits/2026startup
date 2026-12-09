const assert = require('node:assert/strict');
const { test } = require('node:test');
const isValidIsoDate = require('./isValidIsoDate');

test('accepts real calendar dates in ISO format', () => {
  assert.equal(isValidIsoDate('2024-02-29'), true);
  assert.equal(isValidIsoDate('2025-12-31'), true);
});

test('rejects impossible dates and non-ISO values', () => {
  assert.equal(isValidIsoDate('2025-02-29'), false);
  assert.equal(isValidIsoDate('2025-13-01'), false);
  assert.equal(isValidIsoDate('tomorrow'), false);
  assert.equal(isValidIsoDate(null), false);
});
