import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import './dashboard.css';
import { budgetCategories, createDefaultUserData, loadUserData } from '../data/userData';

const mockLiveUpdates = [
  'Example User reached 60% of the weekend trip goal.',
];

function formatCurrency(cents) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

function currentMonthKey(today) {
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}

export function Dashboard({ displayName, userId }) {
  const [userData, setUserData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadUserData(userId)
      .then((data) => {
        if (!cancelled) setUserData(data);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const today = new Date();
  const data = userData ?? createDefaultUserData();
  const currentMonth = currentMonthKey(today);
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const elapsedMonthFraction = today.getDate() / daysInMonth;
  const currentExpenses = data.expenses.filter((expense) => expense.date?.startsWith(currentMonth));
  const spentByCategory = Object.fromEntries(budgetCategories.map((category) => [
    category,
    currentExpenses
      .filter((expense) => expense.category === category)
      .reduce((total, expense) => total + Number(expense.amountCents || 0), 0),
  ]));
  const budgetedCategories = budgetCategories.filter(
    (category) => Number(data.categoryBudgetsCents[category] || 0) > 0,
  );
  const spentCents = currentExpenses.reduce((total, expense) => total + Number(expense.amountCents || 0), 0);
  const incomeCents = Object.values(data.monthlyIncomeCents)
    .reduce((total, amount) => total + Number(amount || 0), 0);
  const availableCents = incomeCents - spentCents;
  const totalSavedCents = data.goals
    .reduce((total, goal) => total + Number(goal.savedCents || 0), 0);

  if (isLoading) {
    return <main className="page-shell"><p>Loading your dashboard...</p></main>;
  }
  if (loadError) {
    return <main className="page-shell"><p role="alert">Unable to load your dashboard: {loadError}</p></main>;
  }

  return (
    <main className="page-shell d-grid gap-3">
      <h2 className="dashboard-heading">Your money, in view.</h2>
      <p>Welcome back, {displayName}.</p>

      <section className="dashboard-overview">
        <h2>Monthly summary</h2>
        <div className="dashboard-summary-grid">
          <div className="dashboard-summary-item">
            <span>Monthly income</span>
            <strong>{formatCurrency(incomeCents)}</strong>
          </div>
          <div className="dashboard-summary-item">
            <span>Income left after spending</span>
            <strong>{formatCurrency(availableCents)}</strong>
          </div>
          <div className="dashboard-summary-item">
            <span>Spent so far</span>
            <strong>{formatCurrency(spentCents)}</strong>
          </div>
          <div className="dashboard-summary-item">
            <span>Total saved toward goals</span>
            <strong>{formatCurrency(totalSavedCents)}</strong>
          </div>
        </div>
      </section>

      <section className="dashboard-pacing">
        <h2>Budget pace</h2>
        <p>
          The month is {Math.round(elapsedMonthFraction * 100)}% complete
          {' '}(day {today.getDate()} of {daysInMonth}). Spending above that share of a category
          limit is ahead of pace; this is a guide, not a forecast.
        </p>
        {budgetedCategories.length > 0 ? (
          <div className="dashboard-pacing-grid">
            {budgetedCategories.map((category) => {
              const spent = spentByCategory[category];
              const limit = Number(data.categoryBudgetsCents[category]);
              const percentSpent = Math.round((spent / limit) * 100);
              const remaining = limit - spent;
              const status = spent > limit
                ? 'over'
                : spent / limit > elapsedMonthFraction ? 'ahead' : 'on-pace';
              const statusText = {
                over: 'Over budget',
                ahead: 'Spending ahead of pace',
                'on-pace': 'On pace',
              }[status];

              return (
                <article className="dashboard-pacing-card" data-status={status} key={category}>
                  <h3>{category}</h3>
                  <p>{percentSpent}% of budget used</p>
                  <progress
                    aria-label={`${category} budget used`}
                    max={limit}
                    value={Math.min(spent, limit)}
                  />
                  <div className="dashboard-pacing-details">
                    <span>{formatCurrency(spent)} spent</span>
                    <span>
                      {remaining >= 0
                        ? `${formatCurrency(remaining)} left`
                        : `${formatCurrency(-remaining)} over`}
                    </span>
                  </div>
                  <strong className="dashboard-pacing-status">{statusText}</strong>
                </article>
              );
            })}
          </div>
        ) : (
          <p>
            Set category limits on the <NavLink to="/budget">Budget page</NavLink> to see your
            spending pace.
          </p>
        )}
      </section>

      <section>
        <h2>Spending by category</h2>
        <NavLink className="dashboard-action-link" to="/budget">Add expense</NavLink>
        <table>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Spent</th>
              <th scope="col">Limit</th>
              <th scope="col">Remaining</th>
            </tr>
          </thead>
          <tbody>
            {budgetCategories.map((category) => {
              const spent = spentByCategory[category];
              const limit = Number(data.categoryBudgetsCents[category] || 0);
              const remaining = limit - spent;
              return (
                <tr key={category}>
                  <td>{category}</td>
                  <td>{formatCurrency(spent)}</td>
                  <td>{limit > 0 ? formatCurrency(limit) : 'No limit'}</td>
                  <td className={limit > 0 && remaining < 0 ? 'over-budget' : undefined}>
                    {limit > 0 ? formatCurrency(remaining) : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Live updates</h2>
        <ul>
          {mockLiveUpdates.map((update) => <li key={update}>{update}</li>)}
        </ul>
      </section>
    </main>
  );
}