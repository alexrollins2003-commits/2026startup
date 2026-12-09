import React from 'react';

function lastSixMonths(today) {
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - 5 + index, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return {
      date,
      key,
      label: date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
    };
  });
}

function formatCurrency(cents) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function SpendingChart({ expenses, today }) {
  const months = lastSixMonths(today);
  const totalsByMonth = new Map(months.map((month) => [month.key, 0]));

  expenses.forEach((expense) => {
    const monthKey = expense.date?.slice(0, 7);
    if (totalsByMonth.has(monthKey)) {
      totalsByMonth.set(
        monthKey,
        totalsByMonth.get(monthKey) + Number(expense.amountCents || 0),
      );
    }
  });

  const totals = months.map((month) => totalsByMonth.get(month.key));
  if (totals.every((total) => total === 0)) {
    return <p>No spending recorded in the last six months.</p>;
  }

  const maximum = Math.max(...totals);
  const baseline = 175;
  const chartHeight = 125;

  return (
    <figure className="dashboard-spending-chart">
      <svg viewBox="0 0 600 220" role="img" aria-labelledby="spending-chart-title spending-chart-description">
        <title id="spending-chart-title">Monthly spending totals</title>
        <desc id="spending-chart-description">
          Spending over the last six months: {months.map((month, index) => (
            `${month.date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} ${formatCurrency(totals[index])}`
          )).join(', ')}.
        </desc>
        <line x1="30" y1={baseline} x2="570" y2={baseline} className="spending-chart-axis" />
        {months.map((month, index) => {
          const center = 56 + index * 96;
          const height = totals[index] > 0 ? Math.max(2, (totals[index] / maximum) * chartHeight) : 0;
          const top = baseline - height;

          return (
            <g key={month.key}>
              {height > 0 && (
                <>
                  <rect
                    x={center - 22}
                    y={top}
                    width="44"
                    height={height}
                    rx="5"
                    className="spending-chart-bar"
                  />
                  <text x={center} y={Math.max(14, top - 7)} textAnchor="middle">
                    {formatCurrency(totals[index])}
                  </text>
                </>
              )}
              <text x={center} y="202" textAnchor="middle" className="spending-chart-month">
                {month.label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>Recorded expenses, grouped by calendar month.</figcaption>
    </figure>
  );
}
