import React from 'react';

function formatCurrency(cents) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(cents || 0) / 100);
}

function getDaysUntilTarget(targetDate) {
  const [year, month, day] = targetDate.split('-').map(Number);
  const targetUtc = Date.UTC(year, month - 1, day);
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.ceil((targetUtc - todayUtc) / 86400000);
}

export function GoalItem({ goal, onEdit, onDelete, onAddContribution }) {
  const targetCents = Number(goal.targetCents || 0);
  const savedCents = Number(goal.savedCents || 0);
  const progress = targetCents > 0 ? Math.min(100, (savedCents / targetCents) * 100) : 0;
  const remainingCents = Math.max(0, targetCents - savedCents);
  const daysUntilTarget = goal.targetDate ? getDaysUntilTarget(goal.targetDate) : null;
  const monthlyTargetCents = daysUntilTarget > 0
    ? Math.ceil((remainingCents * 365.2425) / (12 * daysUntilTarget))
    : null;

  return (
    <article className="goal-item">
      <div className="goal-item-heading">
        <div>
          <h3>{goal.name}</h3>
          <p>{formatCurrency(savedCents)} saved of {formatCurrency(targetCents)}</p>
        </div>
        <div className="goal-actions">
          <button type="button" onClick={() => onEdit(goal)}>Edit</button>
          <button type="button" className="goal-delete" onClick={() => onDelete(goal)}>Delete</button>
        </div>
      </div>
      <div
        className="progress-bar"
        role="progressbar"
        aria-label={`${goal.name} savings progress`}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={Math.round(progress)}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
      <p className="goal-progress-label">{Math.round(progress)}% complete</p>
      {goal.targetDate && (
        <p className="goal-target-plan">
          {remainingCents === 0
            ? `Target reached by ${goal.targetDate}.`
            : daysUntilTarget < 0
              ? `Target date passed; ${formatCurrency(remainingCents)} remains.`
              : daysUntilTarget === 0
                ? `Target is today; ${formatCurrency(remainingCents)} remains.`
                : `Save about ${formatCurrency(monthlyTargetCents)} per month to reach this goal by ${goal.targetDate}.`}
        </p>
      )}
      <form className="goal-contribution-form" onSubmit={(event) => onAddContribution(event, goal)}>
        <label htmlFor={`contribution-${goal.id}`}>Add contribution</label>
        <div>
          <input
            id={`contribution-${goal.id}`}
            name="contribution"
            type="number"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            required
          />
          <button type="submit">Add</button>
        </div>
      </form>
    </article>
  );
}