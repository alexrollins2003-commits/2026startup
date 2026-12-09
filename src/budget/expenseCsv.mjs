function escapeCsvCell(value) {
  const text = String(value ?? '');
  const safeText = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safeText)
    ? `"${safeText.replaceAll('"', '""')}"`
    : safeText;
}

export function createExpenseCsv(expenses) {
  const rows = [
    ['Date', 'Description', 'Category', 'Amount (USD)'],
    ...expenses.map((expense) => [
      expense.date,
      expense.description,
      expense.category,
      (Number(expense.amountCents) / 100).toFixed(2),
    ]),
  ];

  return `\uFEFF${rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')}`;
}

export function downloadExpensesCsv(expenses) {
  const blob = new Blob([createExpenseCsv(expenses)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'spend-horizon-expenses.csv';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
