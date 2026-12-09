import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createExpenseCsv } from './expenseCsv.mjs';

test('exports expense columns with CSV escaping and decimal currency', () => {
  const csv = createExpenseCsv([{
    date: '2026-12-08',
    description: 'Market, "fresh"',
    category: 'Food',
    amountCents: 12345,
  }]);

  assert.equal(
    csv,
    '\uFEFFDate,Description,Category,Amount (USD)\r\n2026-12-08,"Market, ""fresh""",Food,123.45',
  );
});

test('neutralizes spreadsheet formulas in user-entered expense descriptions', () => {
  const csv = createExpenseCsv([{
    date: '2026-12-08',
    description: '=HYPERLINK("https://example.com")',
    category: 'Food',
    amountCents: 100,
  }]);

  assert.ok(csv.includes(`,"'=HYPERLINK(""https://example.com"")",Food,1.00`));
});
