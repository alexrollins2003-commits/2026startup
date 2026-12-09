import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import './dashboard.css';
import { budgetCategories, createDefaultUserData, loadUserData } from '../data/userData';
import { USER_DATA_UPDATED_EVENT } from '../data/liveUpdates';
import { SpendingChart } from './SpendingChart';

function formatCurrency(cents) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

function currentMonthKey(today) {
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}

function nextBillDueDate(dueDay, today) {
  function dateInMonth(year, month) {
    const lastDay = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, Math.min(dueDay, lastDay));
  }

  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisMonthDueDate = dateInMonth(today.getFullYear(), today.getMonth());
  return thisMonthDueDate < todayStart
    ? dateInMonth(today.getFullYear(), today.getMonth() + 1)
    : thisMonthDueDate;
}

function daysUntilDate(date, today) {
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const dateUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((dateUtc - todayUtc) / 86400000);
}

function formatBillDate(date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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

  useEffect(() => {
    let cancelled = false;
    async function refreshUserData() {
      try {
        const data = await loadUserData(userId);
        if (!cancelled) {
          setUserData(data);
          setLoadError('');
        }
      } catch (error) {
        if (!cancelled) setLoadError(error.message);
      }
    }

    window.addEventListener(USER_DATA_UPDATED_EVENT, refreshUserData);
    return () => {
      cancelled = true;
      window.removeEventListener(USER_DATA_UPDATED_EVENT, refreshUserData);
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
  const highestSpendCategory = budgetCategories.reduce((highest, category) => (
    spentByCategory[category] > (highest?.amountCents || 0)
      ? { category, amountCents: spentByCategory[category] }
      : highest
  ), null);
  const budgetedCategories = budgetCategories.filter(
    (category) => Number(data.categoryBudgetsCents[category] || 0) > 0,
  );
  const budgetedCents = budgetCategories.reduce(
    (total, category) => total + Number(data.categoryBudgetsCents[category] || 0),
    0,
  );
  const upcomingBills = data.recurringBills
    .map((bill) => {
      const dueDate = nextBillDueDate(Number(bill.dueDay), today);
      return { ...bill, dueDate, daysUntilDue: daysUntilDate(dueDate, today) };
    })
    .sort((first, second) => first.daysUntilDue - second.daysUntilDue);
  const spentCents = currentExpenses.reduce((total, expense) => total + Number(expense.amountCents || 0), 0);
  const incomeCents = Object.values(data.monthlyIncomeCents)
    .reduce((total, amount) => total + Number(amount || 0), 0);
  const unassignedCents = incomeCents - budgetedCents;
  const allocationStatus = unassignedCents < 0
    ? 'overplanned'
    : unassignedCents === 0 ? 'balanced' : 'unassigned';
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

      <section className="dashboard-allocation" data-status={allocationStatus}>
        <h2>Monthly income plan</h2>
        {incomeCents === 0 && budgetedCents === 0 ? (
          <p>
            Add your monthly income and category limits on the{' '}
            <NavLink to="/budget">Budget page</NavLink> to review your plan.
          </p>
        ) : (
          <>
            <div className="dashboard-allocation-totals">
              <span>Income: {formatCurrency(incomeCents)}</span>
              <span>Category limits: {formatCurrency(budgetedCents)}</span>
            </div>
            {incomeCents > 0 && (
              <>
                <progress
                  aria-label="Monthly income allocated to category limits"
                  max={incomeCents}
                  value={Math.min(budgetedCents, incomeCents)}
                />
                <p>{Math.round((budgetedCents / incomeCents) * 100)}% of income planned</p>
              </>
            )}
            <strong className="dashboard-allocation-status">
              {unassignedCents < 0
                ? `Category plans exceed income by ${formatCurrency(-unassignedCents)}`
                : unassignedCents === 0
                  ? 'Every dollar is assigned to a category'
                  : `${formatCurrency(unassignedCents)} left to assign`}
            </strong>
          </>
        )}
      </section>

      <section className="dashboard-bills">
        <h2>Upcoming bills</h2>
        {upcomingBills.length > 0 ? (
          <ul className="dashboard-bill-list">
            {upcomingBills.map((bill) => {
              const dueLabel = bill.daysUntilDue === 0
                ? 'Due today'
                : `Due in ${bill.daysUntilDue} ${bill.daysUntilDue === 1 ? 'day' : 'days'}`;
              return (
                <li
                  className="dashboard-bill-item"
                  data-due-soon={bill.daysUntilDue <= 7}
                  key={bill.id}
                >
                  <div>
                    <strong>{bill.name}</strong>
                    <span>{bill.category} · {formatCurrency(bill.amountCents)}</span>
                  </div>
                  <div className="dashboard-bill-due">
                    <strong>{dueLabel}</strong>
                    <span>{formatBillDate(bill.dueDate)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p>
            Add monthly bills on the <NavLink to="/budget">Budget page</NavLink> to see upcoming
            due dates here.
          </p>
        )}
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

      <section className="dashboard-trends">
        <h2>Spending trends</h2>
        <SpendingChart expenses={data.expenses} today={today} />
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

      <section className="dashboard-insight">
        <h2>Personalized insight</h2>
        {highestSpendCategory ? (
          <>
            <p>
              {highestSpendCategory.category} is your highest-spend category this month at{' '}
              {formatCurrency(highestSpendCategory.amountCents)}.
            </p>
            <NavLink className="dashboard-action-link" to="/budget">Review expenses</NavLink>
          </>
        ) : (
          <p>
            No expenses are recorded for this month yet. Add one on the{' '}
            <NavLink to="/budget">Budget page</NavLink> to start tracking your spending.
          </p>
        )}
      </section>
    </main>
  );
}