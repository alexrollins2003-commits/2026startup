import React, { useEffect, useState } from 'react';
import { SavingsChart } from './SavingsChart';
import { GoalItem } from './GoalItem';
import './goals.css';
import { loadUserData, saveUserData } from '../data/userData';
import { USER_DATA_UPDATED_EVENT } from '../data/liveUpdates';

function amountToCents(amount) {
  return Math.round(Number(amount || 0) * 100);
}

function centsToAmount(cents) {
  return (Number(cents || 0) / 100).toFixed(2);
}

function formatCurrency(cents) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(cents || 0) / 100);
}

function createGoalId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function createGoalDraft() {
  return { name: '', targetAmount: '', savedAmount: '0.00', targetDate: '' };
}

function todayAsInputValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function Goals({ userId }) {
  const [userData, setUserData] = useState(null);
  const [goalDraft, setGoalDraft] = useState(createGoalDraft);
  const [editingGoalId, setEditingGoalId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [usdAmount, setUsdAmount] = useState('1200.00');
  const [exchangeRate, setExchangeRate] = useState(null);
  const [exchangeDate, setExchangeDate] = useState('');
  const [exchangeError, setExchangeError] = useState('');
  const [isLoadingExchangeRate, setIsLoadingExchangeRate] = useState(true);
  const totalSavedCents = userData?.goals.reduce((total, goal) => total + Number(goal.savedCents || 0), 0) ?? 0;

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

  useEffect(() => {
    let cancelled = false;

    async function loadExchangeRate() {
      try {
        const response = await fetch('https://api.frankfurter.dev/v2/rate/usd/eur');
        if (!response.ok) {
          const body = await response.json();
          throw new Error(body.message || `Frankfurter request failed (${response.status}).`);
        }

        const result = await response.json();
        if (
          result.base !== 'USD'
          || result.quote !== 'EUR'
          || !Number.isFinite(result.rate)
          || result.rate <= 0
          || typeof result.date !== 'string'
        ) {
          throw new Error('Frankfurter returned an invalid USD/EUR rate.');
        }

        if (!cancelled) {
          setExchangeRate(result.rate);
          setExchangeDate(result.date);
        }
      } catch (error) {
        if (!cancelled) setExchangeError(error.message);
      } finally {
        if (!cancelled) setIsLoadingExchangeRate(false);
      }
    }

    loadExchangeRate();
    return () => {
      cancelled = true;
    };
  }, []);

  async function persistData(nextData, successMessage) {
    try {
      const saved = await saveUserData(nextData);
      setUserData(saved);
      setSaveError('');
      setStatusMessage(successMessage);
      return true;
    } catch (error) {
      setStatusMessage('');
      setSaveError(error.message);
      return false;
    }
  }

  async function saveGoal(event) {
    event.preventDefault();
    const targetCents = amountToCents(goalDraft.targetAmount);
    const savedCents = amountToCents(goalDraft.savedAmount);
    if (!Number.isSafeInteger(targetCents) || targetCents <= 0) {
      setStatusMessage('Target amount must be at least $0.01.');
      return;
    }
    if (!Number.isSafeInteger(savedCents) || savedCents < 0) {
      setStatusMessage('Saved amount must be zero or more.');
      return;
    }

    const existingGoal = userData.goals.find((goal) => goal.id === editingGoalId);
    const goal = {
      id: editingGoalId ?? createGoalId(),
      name: goalDraft.name.trim(),
      targetCents,
      savedCents,
      contributions: existingGoal?.contributions ?? [],
      ...(goalDraft.targetDate ? { targetDate: goalDraft.targetDate } : {}),
    };
    const goals = editingGoalId
      ? userData.goals.map((item) => item.id === editingGoalId ? goal : item)
      : [...userData.goals, goal];

    const saved = await persistData(
      { ...userData, goals },
      editingGoalId ? 'Goal updated.' : 'Goal created.',
    );
    if (saved) {
      setGoalDraft(createGoalDraft());
      setEditingGoalId(null);
    }
  }

  function beginGoalEdit(goal) {
    setEditingGoalId(goal.id);
    setGoalDraft({
      name: goal.name,
      targetAmount: centsToAmount(goal.targetCents),
      savedAmount: centsToAmount(goal.savedCents),
      targetDate: goal.targetDate || '',
    });
    setStatusMessage('');
  }

  function cancelGoalEdit() {
    setEditingGoalId(null);
    setGoalDraft(createGoalDraft());
    setStatusMessage('Edit canceled.');
  }

  async function addContribution(event, goal) {
    event.preventDefault();
    const form = event.currentTarget;
    const amount = new FormData(event.currentTarget).get('contribution');
    const amountCents = amountToCents(amount);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) return;

    const contribution = {
      id: createGoalId(),
      amountCents,
      date: todayAsInputValue(),
    };
    const goals = userData.goals.map((item) => item.id === goal.id
      ? {
        ...item,
        savedCents: Number(item.savedCents || 0) + amountCents,
        contributions: [...(Array.isArray(item.contributions) ? item.contributions : []), contribution],
      }
      : item);

    const saved = await persistData({ ...userData, goals }, `${goal.name} contribution saved.`);
    if (saved) form.reset();
  }

  async function deleteGoal(goal) {
    if (!window.confirm(`Delete the ${goal.name} goal?`)) return;

    const goals = userData.goals.filter((item) => item.id !== goal.id);
    if (await persistData({ ...userData, goals }, 'Goal deleted.') && editingGoalId === goal.id) {
      setEditingGoalId(null);
      setGoalDraft(createGoalDraft());
    }
  }

  if (isLoading) {
    return <main className="page-shell goals-page"><p>Loading your goals...</p></main>;
  }
  if (loadError) {
    return <main className="page-shell goals-page"><p role="alert">Unable to load your goals: {loadError}</p></main>;
  }

  const amount = Number(usdAmount);
  const convertedAmount = exchangeRate !== null && usdAmount.trim() && Number.isFinite(amount) && amount >= 0
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' }).format(amount * exchangeRate)
    : null;

  return (
    <main className="page-shell goals-page d-grid gap-3">
      <h2>Make future plans feel closer.</h2>
      <p>Track what you are saving for.</p>

      <section>
        <h2>Total saved</h2>
        <p className="goal-total">{formatCurrency(totalSavedCents)}</p>
        <p>Across {userData.goals.length} {userData.goals.length === 1 ? 'goal' : 'goals'}.</p>
      </section>

      <section>
        <h2>Active goals</h2>
        <div className="goal-list">
          {userData.goals.length ? userData.goals.map((goal) => (
            <GoalItem
              key={goal.id}
              goal={goal}
              onEdit={beginGoalEdit}
              onDelete={deleteGoal}
              onAddContribution={addContribution}
            />
          )) : <p>No savings goals yet.</p>}
        </div>
      </section>

      <section>
        <h2>{editingGoalId ? 'Edit goal' : 'New goal'}</h2>
        <form className="goal-editor" onSubmit={saveGoal}>
          <label htmlFor="goal-name">Goal name</label>
          <input
            id="goal-name"
            name="goal-name"
            type="text"
            placeholder="Summer trip"
            value={goalDraft.name}
            onChange={(event) => setGoalDraft({ ...goalDraft, name: event.target.value })}
            required
          />
          <label htmlFor="goal-target">Target amount</label>
          <input
            id="goal-target"
            name="goal-target"
            type="number"
            min="0.01"
            step="0.01"
            value={goalDraft.targetAmount}
            onChange={(event) => setGoalDraft({ ...goalDraft, targetAmount: event.target.value })}
            required
          />
          <label htmlFor="goal-saved">Saved so far</label>
          <input
            id="goal-saved"
            name="goal-saved"
            type="number"
            min="0"
            step="0.01"
            value={goalDraft.savedAmount}
            onChange={(event) => setGoalDraft({ ...goalDraft, savedAmount: event.target.value })}
            required
          />
          <label htmlFor="goal-target-date">Target date (optional)</label>
          <input
            id="goal-target-date"
            name="goal-target-date"
            type="date"
            value={goalDraft.targetDate}
            onChange={(event) => setGoalDraft({ ...goalDraft, targetDate: event.target.value })}
          />
          <div className="goal-editor-actions">
            <button type="submit">{editingGoalId ? 'Save changes' : 'Create goal'}</button>
            {editingGoalId && <button type="button" className="goal-cancel" onClick={cancelGoalEdit}>Cancel</button>}
          </div>
        </form>
      </section>

      <section>
        <h2>Monthly savings history</h2>
        <SavingsChart goals={userData.goals} />
      </section>

      {saveError && <p className="goal-status" role="alert">Unable to save your changes: {saveError}</p>}
      {statusMessage && <p className="goal-status" role="status" aria-live="polite">{statusMessage}</p>}

      <section>
        <h2>Currency conversion</h2>
        <p>Estimate a savings goal amount in euros using Frankfurter reference rates.</p>
        <label htmlFor="currency-usd-amount">Amount in USD</label>
        <input
          id="currency-usd-amount"
          type="number"
          min="0"
          step="0.01"
          value={usdAmount}
          onChange={(event) => setUsdAmount(event.target.value)}
        />
        {isLoadingExchangeRate && <p role="status">Loading the latest exchange rate...</p>}
        {exchangeError && <p role="alert">Unable to load the exchange rate: {exchangeError}</p>}
        {!isLoadingExchangeRate && !exchangeError && exchangeRate !== null && (
          <>
            <p>1 USD = {exchangeRate.toFixed(4)} EUR (rate date: {exchangeDate})</p>
            <p aria-live="polite">
              {usdAmount.trim() && Number.isFinite(amount) && amount >= 0
                ? `${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)} = ${convertedAmount}`
                : 'Enter a valid amount to convert.'}
            </p>
          </>
        )}
      </section>
    </main>
  );
}